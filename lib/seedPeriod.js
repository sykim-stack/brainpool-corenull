// lib/seedPeriod.js
// 씨드 구간 + 배포 페이지 모델
//
// 방 = 계속 사는 공간 (열매 나와도 유지)
// 씨드 = 시작 게시글 + 종료일 + 그 사이(이후) 글
// 배포 페이지 = 씨드 시작 시 생성 → /s/[slug]
// 열매 = 종료 시 status=fruit → 마당·거실·서재
// 해제 = 중도 종료 (released, 열매 없음)

export function isSeedEndPassed(bloomDate) {
  if (!bloomDate) return false
  const day = String(bloomDate).slice(0, 10)
  const end = new Date(`${day}T23:59:59.999Z`)
  return Date.now() > end.getTime()
}

export function newRunId() {
  return crypto.randomUUID()
}

export function newSlug() {
  const raw =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  return raw.slice(0, 12)
}

export function buildSeedMeta({ role, endDate, runId, startedAt }) {
  return {
    role: role || 'member',
    run_id: runId,
    end_date: endDate || null,
    phase: 'growing',
    started_at: startedAt || new Date().toISOString(),
  }
}

export async function getOpenSeedPage(supabase, roomId) {
  const { data } = await supabase
    .from('corenull_seed_pages')
    .select('*')
    .eq('room_id', roomId)
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data || null
}

export async function createSeedPage(supabase, {
  roomId,
  houseId,
  ownerKey,
  runId,
  endDate,
  title,
  memo,
  startPostId,
  startAt,
}) {
  const slug = newSlug()
  const row = {
    slug,
    run_id: runId,
    room_id: roomId,
    house_id: houseId || null,
    owner_key: ownerKey,
    title: title || null,
    memo: memo || '',
    end_date: endDate || null,
    status: 'open',
  }
  if (startPostId) row.start_post_id = startPostId
  if (startAt) row.start_at = startAt

  const { data, error } = await supabase
    .from('corenull_seed_pages')
    .insert(row)
    .select('*')
    .single()
  if (error) return { error, page: null }
  return { error: null, page: data }
}

/** 시작글 이후(포함) 글에 meta.seed 태깅. 이미 다른 run이면 건너뜀. */
export async function tagPostsFromStart(supabase, {
  roomId,
  runId,
  startPostId,
  startAt,
  endDate,
}) {
  const { data: posts } = await supabase
    .from('messages')
    .select('id, meta, created_at, type')
    .eq('room_id', roomId)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')
    .gte('created_at', startAt)
    .order('created_at', { ascending: true })

  const now = new Date().toISOString()
  let tagged = 0
  for (const p of posts || []) {
    const existing = p.meta?.seed
    if (existing?.run_id && existing.run_id !== runId) continue
    if (existing?.phase === 'fruit' || existing?.phase === 'released') continue
    const role = p.id === startPostId ? 'start' : 'member'
    const seed = buildSeedMeta({ role, endDate, runId, startedAt: existing?.started_at || now })
    await supabase
      .from('messages')
      .update({
        meta: {
          ...(p.meta || {}),
          seed,
        },
      })
      .eq('id', p.id)
    tagged += 1
  }
  return { tagged }
}

export async function startSeedRun(supabase, {
  roomId,
  houseId,
  ownerKey,
  startPostId,
  endDate,
  title,
  memo,
}) {
  if (!roomId || !ownerKey || !startPostId || !endDate) {
    return { error: { message: 'room_id_owner_key_start_post_id_end_date_required' }, page: null }
  }

  const existing = await getOpenSeedPage(supabase, roomId)
  if (existing) {
    return { error: null, page: existing, alreadyOpen: true }
  }

  const { data: startPost, error: postErr } = await supabase
    .from('messages')
    .select('id, room_id, created_at, meta')
    .eq('id', startPostId)
    .maybeSingle()
  if (postErr || !startPost) {
    return { error: { message: 'start_post_not_found' }, page: null }
  }
  if (startPost.room_id !== roomId) {
    return { error: { message: 'start_post_room_mismatch' }, page: null }
  }

  const runId = newRunId()
  const startAt = startPost.created_at
  const endDateStr = String(endDate).slice(0, 10)

  const { error: pageErr, page } = await createSeedPage(supabase, {
    roomId,
    houseId,
    ownerKey,
    runId,
    endDate: endDateStr,
    title,
    memo: memo || '',
    startPostId,
    startAt,
  })
  if (pageErr) return { error: pageErr, page: null }

  await supabase
    .from('corenull_rooms')
    .update({
      seed_mode: true,
      bloom_date: endDateStr,
    })
    .eq('id', roomId)

  await tagPostsFromStart(supabase, {
    roomId,
    runId,
    startPostId,
    startAt,
    endDate: endDateStr,
  })

  // CoreHub: 직행 전송 대신 outbox (실패 시 재시도)
  try {
    const { enqueueFact } = await import('@/lib/corehubOutbox')
    await enqueueFact(supabase, {
      fact_type: 'space.seed.created',
      owner_key: ownerKey,
      message_id: startPostId,
      idempotency_key: `corenull:space.seed.created:run:${runId}:v1`,
      payload: {
        room_id: roomId,
        house_id: houseId || null,
        run_id: runId,
        start_post_id: startPostId,
        bloom_date: endDateStr,
        seed_page_id: page?.id || null,
        seed_page_slug: page?.slug || null,
      },
    })
  } catch (e) {
    console.error('[seedPeriod] enqueue seed fact failed', e?.message || e)
  }

  return { error: null, page, alreadyOpen: false }
}

export async function attachSeedMetaIfActive(supabase, room, postId, existingMeta) {
  if (!room?.seed_mode || !room.id || !postId) {
    return existingMeta || {}
  }
  const page = await getOpenSeedPage(supabase, room.id)
  if (!page?.run_id) return existingMeta || {}

  // 기간이 지났으면 열매가 열린 상태다. 자리 선택 전까지 자동으로 닫지 않는다.
  if (page.end_date && isSeedEndPassed(page.end_date)) {
    return existingMeta || {}
  }

  const seed = buildSeedMeta({
    role: 'member',
    endDate: page.end_date || room.bloom_date,
    runId: page.run_id,
  })
  return {
    ...(existingMeta || {}),
    seed,
  }
}

export async function finalizeSeedIfDue(supabase, room) {
  if (!room?.id || !room.seed_mode || !room.bloom_date) {
    return { room, finalized: false }
  }
  if (!isSeedEndPassed(room.bloom_date)) {
    return { room, finalized: false }
  }

  const page = await getOpenSeedPage(supabase, room.id)
  const now = new Date().toISOString()
  const runId = page?.run_id || null

  const { data: posts } = await supabase
    .from('messages')
    .select('id, meta')
    .eq('room_id', room.id)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')

  for (const post of posts || []) {
    const seed = post.meta?.seed
    if (!seed) continue
    if (runId && seed.run_id && seed.run_id !== runId) continue
    if (seed.phase === 'fruit' || seed.phase === 'released') continue
    await supabase
      .from('messages')
      .update({
        meta: {
          ...(post.meta || {}),
          seed: { ...seed, phase: 'fruit', fruited_at: now },
        },
      })
      .eq('id', post.id)
  }

  if (page) {
    await supabase
      .from('corenull_seed_pages')
      .update({ status: 'fruit', fruited_at: now })
      .eq('id', page.id)
  }

  const fruitContent =
    page?.title || room.room_name
      ? `🍎 ${(page?.title || room.room_name || '').trim()} 열매`
      : '🍎 열매'

  const houseId = room.house_id || page?.house_id || null
  const ownerKey = page?.owner_key || null

  const { data: fruitRow, error: fruitInsertErr } = await supabase
    .from('messages')
    .insert({
      room_id: room.id,
      house_id: houseId,
      owner_key: ownerKey,
      type: 'fruit',
      content: fruitContent,
      meta: {
        seed: {
          role: 'fruit',
          run_id: runId,
          phase: 'fruit',
          fruited_at: now,
          end_date: page?.end_date || room.bloom_date,
        },
        seed_page_slug: page?.slug || null,
        seed_page_id: page?.id,
      },
      relations: {},
    })
    .select('id')
    .maybeSingle()

  if (fruitInsertErr) {
    console.error('[seedPeriod] fruit message insert failed', fruitInsertErr.message)
  }

  // CoreHub: 열매 Fact도 outbox (직행 전송 제거)
  if (ownerKey) {
    try {
      const { enqueueFact } = await import('@/lib/corehubOutbox')
      await enqueueFact(supabase, {
        fact_type: 'space.fruit.created',
        owner_key: ownerKey,
        message_id: fruitRow?.id || null,
        idempotency_key: runId
          ? `corenull:space.fruit.created:run:${runId}:v1`
          : `corenull:space.fruit.created:room:${room.id}:${now}:v1`,
        payload: {
          room_id: room.id,
          house_id: houseId,
          run_id: runId,
          fruit_message_id: fruitRow?.id || null,
          seed_page_id: page?.id || null,
          seed_page_slug: page?.slug || null,
          bloom_date: page?.end_date || room.bloom_date,
          fruited_at: now,
        },
      })
    } catch (e) {
      console.error('[seedPeriod] enqueue fruit fact failed', e?.message || e)
    }
  }

  const { data: updated, error } = await supabase
    .from('corenull_rooms')
    .update({ seed_mode: false })
    .eq('id', room.id)
    .select('*')
    .single()

  if (error) return { room, finalized: false, page }
  return {
    room: updated || { ...room, seed_mode: false },
    finalized: true,
    page: page ? { ...page, status: 'fruit', fruited_at: now } : null,
  }
}

export async function releaseSeed(supabase, roomId) {
  const now = new Date().toISOString()
  const page = await getOpenSeedPage(supabase, roomId)
  const runId = page?.run_id || null

  const { data: posts } = await supabase
    .from('messages')
    .select('id, meta')
    .eq('room_id', roomId)
    .in('type', ['post', 'fruit'])

  for (const post of posts || []) {
    const seed = post.meta?.seed
    if (!seed) continue
    if (runId && seed.run_id && seed.run_id !== runId) continue
    if (seed.phase === 'fruit' || seed.phase === 'released') continue
    await supabase
      .from('messages')
      .update({
        meta: {
          ...(post.meta || {}),
          seed: { ...seed, phase: 'released', released_at: now },
        },
      })
      .eq('id', post.id)
  }

  if (page) {
    await supabase
      .from('corenull_seed_pages')
      .update({ status: 'released', released_at: now })
      .eq('id', page.id)
  }

  await supabase
    .from('corenull_rooms')
    .update({ seed_mode: false })
    .eq('id', roomId)

  return { page }
}

export async function listSeedPosts(supabase, roomId, runId, opts = {}) {
  // 초대장 = 씨드 생애 기록 (시작글 ~ 현재).
  // run은 실행 단위일 뿐 씨드 정체성이 아님. 재시작·해제 후에도 성장 역사는 하나.
  // 정렬: 공지 최상단 → 최근 위 → 시작(태어난 날) 아래
  const { data } = await supabase
    .from('messages')
    .select('id, content, meta, created_at, type, owner_key')
    .eq('room_id', roomId)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')
    .order('created_at', { ascending: true })

  const rows = data || []
  let startAt = opts.startAt || null
  const startPostId = opts.startPostId || null
  if (!startAt && startPostId) {
    const hit = rows.find((p) => p.id === startPostId)
    if (hit) startAt = hit.created_at
  }

  let filtered = []
  if (startAt) {
    const t0 = new Date(startAt).getTime()
    filtered = rows.filter((p) => {
      // 시작 시각 이후 성장 기록. 씨드 무관 fruit(다른 경로)만 제외
      if (p.type === 'fruit' && !p.meta?.seed) return false
      return new Date(p.created_at).getTime() >= t0
    })
  } else if (runId) {
    // start_at 없는 레거시 페이지: run 폴백
    filtered = rows.filter((p) => p.meta?.seed?.run_id === runId)
  } else if (startPostId) {
    filtered = rows.filter((p) => p.id === startPostId)
  } else {
    filtered = rows.filter((p) => p.meta?.seed)
  }

  const seen = new Set()
  filtered = filtered.filter((p) => {
    if (seen.has(p.id)) return false
    seen.add(p.id)
    return true
  })

  return filtered.slice().sort((a, b) => {
    const pa = a.meta?.pinned ? 1 : 0
    const pb = b.meta?.pinned ? 1 : 0
    if (pa !== pb) return pb - pa
    const ta = new Date(a.created_at).getTime()
    const tb = new Date(b.created_at).getTime()
    if (ta !== tb) return tb - ta
    const ra = a.meta?.seed?.role === 'start' ? 1 : 0
    const rb = b.meta?.seed?.role === 'start' ? 1 : 0
    return ra - rb
  })
}


/**
 * 열매에 붙일 성장 기록 글 고르기.
 * run은 실행 단위일 뿐 씨드 정체성이 아니다 (listSeedPosts와 같은 기준).
 * 씨앗을 뿌린 날부터 열매가 열린 때까지, 중간에 해제(released)된 구간이나
 * 다른 run으로 태깅된 글까지 전부 같은 씨앗의 성장 기록이다.
 * 열매가 열린 뒤 새로 뿌린 씨앗 글은 until로 잘라 섞이지 않게 한다.
 */
export function selectGrowthPosts(posts, { until } = {}) {
  const untilTime = until ? new Date(until).getTime() : null
  return (posts || []).filter((post) => {
    if (!post?.meta?.seed) return false
    if (untilTime && new Date(post.created_at).getTime() > untilTime) return false
    return true
  })
}

/** 성장 기록 글들의 사진을 전부 모은다 (시간순, url 중복 제거). */
export function collectGrowthMedia(posts) {
  const seen = new Set()
  const media = []
  for (const post of posts || []) {
    const items = Array.isArray(post?.meta?.media) ? post.meta.media : []
    for (const item of items) {
      if (!item?.url || seen.has(item.url)) continue
      seen.add(item.url)
      media.push(item)
    }
  }
  return media
}

/** 기존 열매 media와 성장 기록 사진을 합친다 (기존 순서 유지, 새 사진 뒤에). */
export function mergeFruitMedia(existing, growthMedia) {
  const seen = new Set()
  const merged = []
  for (const item of [...(Array.isArray(existing) ? existing : []), ...(growthMedia || [])]) {
    if (!item?.url || seen.has(item.url)) continue
    seen.add(item.url)
    merged.push(item)
  }
  return merged
}

/**
 * 이미 열린 열매의 사진 보정.
 * 예전에는 대표 사진 한 장만 복사돼서, 성장 기록의 나머지 사진이
 * 열매에 없었다. 열매를 열 때 성장 기록에서 전부 채워 넣는다.
 * 실패해도 원래 열매를 그대로 돌려준다 (fail-soft).
 */
export async function repairFruitMedia(supabase, fruit) {
  try {
    if (!fruit?.id || fruit.type !== 'fruit' || !fruit.room_id) return fruit
    const { data: seedPosts } = await supabase
      .from('messages')
      .select('id, meta, created_at')
      .eq('room_id', fruit.room_id)
      .eq('type', 'post')
      .not('meta', 'cs', '{"deleted":true}')
      .order('created_at', { ascending: true })
    const growth = selectGrowthPosts(seedPosts, {
      until: fruit.meta?.seed?.fruited_at || fruit.created_at,
    })
    const source = growth.length > 0 ? growth : []
    if (source.length === 0) return fruit
    const merged = mergeFruitMedia(fruit.meta?.media, collectGrowthMedia(source))
    const existingCount = Array.isArray(fruit.meta?.media) ? fruit.meta.media.length : 0
    if (merged.length <= existingCount) return fruit
    const meta = { ...(fruit.meta || {}), media: merged }
    const { data, error } = await supabase
      .from('messages')
      .update({ meta })
      .eq('id', fruit.id)
      .select('*')
      .single()
    if (error) return { ...fruit, meta }
    return data || { ...fruit, meta }
  } catch (e) {
    console.error('[seedPeriod] repairFruitMedia failed', e?.message || e)
    return fruit
  }
}

/**
 * 열린 열매의 자리 선택 = 씨앗 종료.
 * place 'yard'  : 열매글이 마당에 남는다 (seed_mode off)
 * place 'study' : harvested_at을 찍어 서재 열매 탭으로 보내고 마당에서 사라진다
 */
export async function placeSeedFruit(supabase, { room, ownerKey, place }) {
  if (!room?.id || !ownerKey || !['yard', 'study'].includes(place)) {
    return { error: { message: 'room_owner_key_place_required' } }
  }
  const page = await getOpenSeedPage(supabase, room.id)
  const endDate = page?.end_date || room.bloom_date
  const { data: fruits } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', room.id)
    .eq('type', 'fruit')
    .not('meta', 'cs', '{"deleted":true}')
    .order('created_at', { ascending: false })
  const unplaced = (fruits || []).find((fr) => !fr.meta?.place && !fr.harvested_at)
  if (!room.seed_mode && !unplaced) {
    return { error: { message: 'no_open_fruit' } }
  }
  if (room.seed_mode && endDate && !isSeedEndPassed(endDate) && !unplaced) {
    return { error: { message: 'fruit_not_open_yet' } }
  }
  const now = new Date().toISOString()
  const runId = page?.run_id || unplaced?.meta?.seed?.run_id || null

  // 성장 기록을 열매 단계로
  const { data: posts } = await supabase
    .from('messages')
    .select('id, meta')
    .eq('room_id', room.id)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')
  for (const post of posts || []) {
    const seed = post.meta?.seed
    if (!seed || seed.phase === 'fruit' || seed.phase === 'released') continue
    if (runId && seed.run_id && seed.run_id !== runId) continue
    await supabase.from('messages').update({
      meta: { ...(post.meta || {}), seed: { ...seed, phase: 'fruit', fruited_at: now } },
    }).eq('id', post.id)
  }
  if (page) {
    await supabase.from('corenull_seed_pages')
      .update({ status: 'fruit', fruited_at: now }).eq('id', page.id)
  }

  let fruit = unplaced || null
  if (!fruit) {
    const title = (page?.title || room.room_name || '').trim()
    const { data, error } = await supabase.from('messages').insert({
      room_id: room.id,
      house_id: room.house_id || page?.house_id || null,
      owner_key: ownerKey,
      type: 'fruit',
      content: title ? `🍎 ${title} 열매` : '🍎 열매',
      meta: {
        seed: { role: 'fruit', run_id: runId, phase: 'fruit', fruited_at: now, end_date: endDate },
        seed_page_slug: page?.slug || null,
        seed_page_id: page?.id || null,
      },
      relations: {},
    }).select('*').single()
    if (error) return { error }
    fruit = data
  }

  // 열매글/서재 카드가 비지 않게 성장 기록에서 요약과 사진을 전부 채운다.
  const { data: seedPosts } = await supabase
    .from('messages')
    .select('id, content, meta, created_at')
    .eq('room_id', room.id)
    .eq('type', 'post')
    .not('meta', 'cs', '{"deleted":true}')
    .order('created_at', { ascending: true })
  const growth = selectGrowthPosts(seedPosts)
  const summarySource = growth.length > 0 ? growth : (seedPosts || [])
  const summaryLines = summarySource
    .map((p) => String(p.content || '').trim().split('\n')[0].trim())
    .filter(Boolean)
    .slice(-3)
  // 열매는 씨앗방 뷰로 열린다. 사진 뭉치를 복사하지 않고 대표 한 장만 둔다.
  const growthMedia = collectGrowthMedia(summarySource)
  const fruitMedia = growthMedia.slice(0, 1)
  const title = (page?.title || room.room_name || '').trim()
  const fruitTitle = title ? `🍎 ${title} 열매` : '🍎 열매'
  const enrichedContent = summaryLines.length > 0
    ? `${fruitTitle}\n${summaryLines.join('\n')}`
    : (fruit.content || fruitTitle)
  const fruitMeta = {
    ...(fruit.meta || {}),
    place,
    placed_at: now,
    ...(place === 'study' ? { archived: true } : {}),
    summary: summaryLines.join(' · ') || fruit.meta?.summary || null,
    seed_post_count: summarySource.length,
    ...(fruitMedia.length > 0 ? { media: fruitMedia } : {}),
  }
  const { data: placed, error: placeErr } = await supabase.from('messages')
    .update({
      content: enrichedContent,
      meta: fruitMeta,
      ...(place === 'study' ? { harvested_at: now } : {}),
    })
    .eq('id', fruit.id)
    .select('*')
    .single()
  if (placeErr) return { error: placeErr }

  const { data: updatedRoom, error: roomErr } = await supabase.from('corenull_rooms')
    .update({ seed_mode: false }).eq('id', room.id).select('*').single()
  if (roomErr) return { error: roomErr }

  try {
    const { enqueueFact } = await import('@/lib/corehubOutbox')
    await enqueueFact(supabase, {
      fact_type: place === 'study' ? 'space.fruit.harvested' : 'space.fruit.created',
      owner_key: ownerKey,
      message_id: placed.id,
      idempotency_key: `corenull:space.fruit.placed:${placed.id}:${place}:v1`,
      payload: { room_id: room.id, house_id: room.house_id || null, place, placed_at: now },
    })
  } catch (e) {
    console.error('[seedPeriod] enqueue placed fruit fact failed', e?.message || e)
  }
  return { error: null, fruit: placed, room: updatedRoom }
}

/**
 * 열매방 뷰: 열매는 게시물 뭉치가 아니라 씨앗방이다.
 * 원본 글은 복제하지 않고 참조로 끌어와 글 단위 시간순으로 보여준다.
 * 하준방 같은 원본 방은 그대로 남는다.
 */
export async function getFruitSeedRoomView(supabase, fruit) {
  try {
    if (!fruit?.id || fruit.type !== 'fruit' || !fruit.room_id) return null
    const { data: seedPosts } = await supabase
      .from('messages')
      .select('id, content, meta, created_at, type')
      .eq('room_id', fruit.room_id)
      .eq('type', 'post')
      .not('meta', 'cs', '{"deleted":true}')
      .order('created_at', { ascending: true })
    const growth = selectGrowthPosts(seedPosts, {
      until: fruit.meta?.seed?.fruited_at || fruit.created_at,
    })
    const posts = growth.map((p) => ({
      id: p.id,
      content: p.content || '',
      created_at: p.created_at,
      media: Array.isArray(p.meta?.media) ? p.meta.media : [],
      role: p.meta?.seed?.role || 'member',
    }))
    const photoCount = posts.reduce(
      (n, p) => n + p.media.filter((m) => m?.url && m.type !== 'video').length,
      0,
    )
    let seedPageSlug = fruit.meta?.seed_page_slug || null
    if (!seedPageSlug) {
      const { data: page } = await supabase
        .from('corenull_seed_pages')
        .select('slug')
        .eq('room_id', fruit.room_id)
        .eq('status', 'fruit')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      seedPageSlug = page?.slug || null
    }
    return {
      posts,
      post_count: posts.length,
      photo_count: photoCount,
      seed_page_slug: seedPageSlug,
      place: fruit.meta?.place || null,
      harvested_at: fruit.harvested_at || null,
      reseed_slug: fruit.meta?.seed?.reseed_slug || null,
    }
  } catch (e) {
    console.error('[seedPeriod] getFruitSeedRoomView failed', e?.message || e)
    return null
  }
}

/**
 * 수확한 열매를 다시 씨앗으로 심기.
 * 새 씨앗방이 뷰로 생성되고, 이전 열매와 연결이 남는다.
 * 새 방의 축적은 심은 시각부터다. 옛 성장 기록을 다시 태깅하지 않는다.
 */
export async function reseedFruit(supabase, { fruit, ownerKey, endDate, title }) {
  if (!fruit?.id || fruit.type !== 'fruit' || !fruit.room_id || !ownerKey || !endDate) {
    return { error: { message: 'fruit_owner_key_end_date_required' }, page: null }
  }
  const existing = await getOpenSeedPage(supabase, fruit.room_id)
  if (existing) {
    return { error: { message: 'seed_already_open' }, page: existing, alreadyOpen: true }
  }
  const now = new Date().toISOString()
  const runId = newRunId()
  const endDateStr = String(endDate).slice(0, 10)
  const fruitTitle = String(title || fruit.content || '열매').split('\n')[0].trim()
  const { error: pageErr, page } = await createSeedPage(supabase, {
    roomId: fruit.room_id,
    houseId: fruit.house_id || null,
    ownerKey,
    runId,
    endDate: endDateStr,
    title: fruitTitle,
    memo: `이전 열매에서 다시 심은 씨앗 · /posts/${fruit.id}`,
    startPostId: fruit.id,
    startAt: now,
  })
  if (pageErr) return { error: pageErr, page: null }

  await supabase
    .from('corenull_rooms')
    .update({ seed_mode: true, bloom_date: endDateStr })
    .eq('id', fruit.room_id)

  // 이전 열매에 연결 표시 (원본은 그대로, 메타에 연결만)
  await supabase
    .from('messages')
    .update({
      meta: {
        ...(fruit.meta || {}),
        seed: {
          ...(fruit.meta?.seed || {}),
          reseed_slug: page.slug,
          reseeded_at: now,
        },
      },
    })
    .eq('id', fruit.id)

  try {
    const { enqueueFact } = await import('@/lib/corehubOutbox')
    await enqueueFact(supabase, {
      fact_type: 'space.seed.created',
      owner_key: ownerKey,
      message_id: fruit.id,
      idempotency_key: `corenull:space.seed.created:reseed:${fruit.id}:${runId}:v1`,
      payload: {
        room_id: fruit.room_id,
        house_id: fruit.house_id || null,
        run_id: runId,
        start_post_id: fruit.id,
        bloom_date: endDateStr,
        seed_page_id: page?.id || null,
        seed_page_slug: page?.slug || null,
        reseeded_from_fruit_id: fruit.id,
      },
    })
  } catch (e) {
    console.error('[seedPeriod] enqueue reseed fact failed', e?.message || e)
  }

  return { error: null, page, alreadyOpen: false }
}
