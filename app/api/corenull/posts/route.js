export const dynamic = 'force-dynamic'

/**
 * Durable outbox enqueue (existing corenull_message_outbox schema).
 * Message write 성공 후 호출. 실패해도 message 응답은 유지 (fail-soft).
 * Worker가 pending → CoreHub facts 로 전송.
 */
const enqueueMessageOutbox = async (supabase, {
  messageId,
  ownerKey,
  factType,
  roomId,
  houseId,
  messageType,
  content,
  meta,
  relations,
  language,
  traceId,
}) => {
  const idempotency_key = `corenull:messages:${messageId}:v1`
  const payload = {
    message_id: messageId,
    house_id: houseId || null,
    room_id: roomId || null,
    type: messageType,
    content,
    meta: meta || {},
    relations: relations || {},
    language: language || null,
    owner_key: ownerKey,
  }
  const { error } = await supabase.from('corenull_message_outbox').insert({
    message_id: messageId,
    owner_key: ownerKey,
    fact_type: factType,
    payload,
    idempotency_key,
    status: 'pending',
    attempts: 0,
    next_attempt_at: new Date().toISOString(),
  })
  if (error) {
    console.error('[outbox] enqueue failed', error.message, { idempotency_key, traceId })
  }
}

const handler = async (req) => {
  const traceId = crypto.randomUUID()
  if (req.method === 'GET') return handleGet(req, traceId)
  if (req.method === 'POST') return handlePost(req, traceId)
  if (req.method === 'PATCH') return handlePatch(req, traceId)
  return Response.json({ _error: 'method_not_allowed', traceId }, { status: 500 })
}

const handleGet = async (req, traceId) => {
  const { searchParams } = new URL(req.url)
  const room_id = searchParams.get('room_id')
  const post_id = searchParams.get('post_id')
  const parent_id = searchParams.get('parent_id')
  const owner_key = searchParams.get('owner_key')
  const scope = searchParams.get('scope')

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  // 광장 벽돌용: 공개(public) 방의 최근 게시물을 방 단위가 아니라 게시물 단위로.
  // invite/비공개 방 글은 여기서 절대 나가지 않는다. 내 집·이웃 집 제외는
  // exclude_house_ids로 서버에서 먼저 걸러 limit이 제외 뒤 기준으로 적용되게 한다.
  if (scope === 'plaza') {
    const rawLimit = parseInt(searchParams.get('limit') || '100', 10)
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 100
    const excludeHouseIds = (searchParams.get('exclude_house_ids') || '')
      .split(',')
      .map((v) => v.trim())
      .filter((v) => /^[0-9a-fA-F-]{36}$/.test(v))
      .slice(0, 100)

    let roomsQuery = supabase
      .from('corenull_rooms')
      .select('id, house_id, room_name, room_type, visibility, seed_mode, cover_image_url, corenull_houses(id, title)')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (excludeHouseIds.length > 0) {
      roomsQuery = roomsQuery.not('house_id', 'in', `(${excludeHouseIds.join(',')})`)
    }
    const { data: rooms, error: roomsError } = await roomsQuery
    if (roomsError) return Response.json({ _error: roomsError.message, traceId }, { status: 500 })
    if (!rooms || rooms.length === 0) return Response.json({ data: [], traceId })

    const roomById = new Map(rooms.map((rm) => [rm.id, rm]))
    const { data: posts, error: postsError } = await supabase
      .from('messages')
      .select('id, room_id, house_id, type, content, meta, created_at, harvested_at')
      .in('room_id', rooms.map((rm) => rm.id))
      .in('type', ['post', 'fruit'])
      .not('meta', 'cs', '{"deleted":true}')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (postsError) return Response.json({ _error: postsError.message, traceId }, { status: 500 })
    // 서재로 간 열매는 광장에 남지 않는다 (마당 열매글만 보인다)
    const postRows = (posts || []).filter(
      (p) => !(p.type === 'fruit' && (p.harvested_at || p.meta?.place === 'study' || p.meta?.archived))
    )
    if (postRows.length === 0) return Response.json({ data: [], traceId })

    // 댓글 수는 실제 댓글 행으로 센다 (meta.comment_count는 채워지지 않는다).
    // 반환된 게시물이 있는 방으로 좁혀 한 번만 조회한다.
    const postIds = new Set(postRows.map((p) => p.id))
    const postRoomIds = [...new Set(postRows.map((p) => p.room_id))]
    const { data: commentRows } = await supabase
      .from('messages')
      .select('relations')
      .in('room_id', postRoomIds)
      .eq('type', 'comment')
      .not('meta', 'cs', '{"deleted":true}')
      .order('created_at', { ascending: false })
      .limit(1000)
    const commentCountByPost = new Map()
    for (const c of commentRows || []) {
      const pid = c.relations?.parent_id
      if (pid && postIds.has(pid)) {
        commentCountByPost.set(pid, (commentCountByPost.get(pid) || 0) + 1)
      }
    }

    const data = postRows.map((p) => {
      const rm = roomById.get(p.room_id)
      return {
        id: p.id,
        room_id: p.room_id,
        house_id: p.house_id || rm?.house_id || null,
        type: p.type,
        content: p.content,
        meta: p.meta || {},
        created_at: p.created_at,
        comment_count: commentCountByPost.get(p.id) || 0,
        room: rm
          ? {
              id: rm.id,
              house_id: rm.house_id,
              room_name: rm.room_name,
              room_type: rm.room_type,
              visibility: rm.visibility,
              seed_mode: rm.seed_mode,
              cover_image_url: rm.cover_image_url,
            }
          : null,
        house: rm?.corenull_houses
          ? { id: rm.corenull_houses.id, title: rm.corenull_houses.title }
          : null,
      }
    })
    return Response.json({ data, traceId })
  }

  if (post_id) {
    const { data, error } = await supabase.from('messages').select('*').eq('id', post_id).single()
    if (error || !data) return Response.json({ _error: 'post_not_found', traceId }, { status: 500 })
    // 열매를 열면 사진 뭉치가 아니라 씨앗방 뷰(글 단위 시간순)가 보인다.
    // 원본 글은 복제하지 않고 참조로 끌어온다.
    if (data.type === 'fruit') {
      const { getFruitSeedRoomView } = await import('@/lib/seedPeriod')
      const seed_room = await getFruitSeedRoomView(supabase, data)
      const cover = Array.isArray(data.meta?.media) ? data.meta.media.slice(0, 1) : []
      return Response.json({
        data: { ...data, meta: { ...(data.meta || {}), media: cover }, seed_room },
        traceId,
      })
    }
    return Response.json({ data, traceId })
  }

  if (parent_id) {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .in('type', ['comment', 'fruit'])
      .contains('relations', { parent_id })
      .order('created_at', { ascending: true })
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (!room_id) {
    return Response.json({ _error: 'room_id_or_post_id_or_parent_id_required', traceId }, { status: 500 })
  }

  if (owner_key) {
    await supabase.from('corenull_footprints').insert({ owner_key, room_id })
  }

  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', room_id)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')
    .order('created_at', { ascending: false })
  if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })

  // 서재로 간 열매는 방 포스팅 목록에 남지 않는다. 자리 미정/마당 열매는 배너·열매글용으로 유지.
  const visible = (data || []).filter(
    (p) => !(p.type === 'fruit' && (p.harvested_at || p.meta?.place === 'study' || p.meta?.archived))
  )
  // 방 목록의 열매는 대표 사진 한 장만. 전체 기록은 열매방 뷰에서 글별로 본다.
  for (const fruitRow of visible.filter((p) => p.type === 'fruit')) {
    const cover = Array.isArray(fruitRow.meta?.media) ? fruitRow.meta.media.slice(0, 1) : []
    fruitRow.meta = { ...(fruitRow.meta || {}), media: cover }
  }
  const rows = visible.slice().sort((a, b) => {
    const pa = a.meta?.pinned ? 1 : 0
    const pb = b.meta?.pinned ? 1 : 0
    if (pa !== pb) return pb - pa
    const ta = a.meta?.pinned_at || a.created_at
    const tb = b.meta?.pinned_at || b.created_at
    if (pa && pb) return new Date(tb).getTime() - new Date(ta).getTime()
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })
  return Response.json({ data: rows, traceId })
}

const canWriteRoom = async (supabase, room_id, owner_key) => {
  const { data: room, error: roomError } = await supabase
    .from('corenull_rooms')
    .select('id, house_id, seed_mode, bloom_date, room_name')
    .eq('id', room_id)
    .single()
  if (roomError || !room) return { ok: false, error: 'room_not_found' }

  const { data: house } = await supabase
    .from('corenull_houses')
    .select('owner_key, primary_language')
    .eq('id', room.house_id)
    .single()

  const isOwner = house?.owner_key === owner_key
  let isMember = false
  if (!isOwner) {
    const { data: members } = await supabase
      .from('corenull_house_members')
      .select('device_id, room_id')
      .eq('house_id', room.house_id)
      .eq('device_id', owner_key)
    isMember = (members || []).some((m) => m.room_id === null || m.room_id === room_id)
  }

  if (!isOwner && !isMember) return { ok: false, error: 'not_authorized' }
  return {
    ok: true,
    house_id: room.house_id,
    primary_language: house?.primary_language || 'ko',
    room,
    isOwner,
  }
}

// 댓글 허용 판정 (B안: 볼 수 있는 방이면 댓글 가능)
// - house owner/member: canWriteRoom 통과
// - public 방: 누구나 (lib/accessPolicy.js canReadRoom과 동일)
// - invite 방: 수락된 이웃 관계(corenull_neighbors status='accepted')가 있을 때만
// - family/private 등 그 외: owner/member만
// accessPolicy의 invite/private 통과(Phase 2 미구현)를 댓글 쓰기에서는 그대로 쓰지 않는다.
const canCommentRoom = async (supabase, room_id, owner_key) => {
  const { data: room, error: roomError } = await supabase
    .from('corenull_rooms')
    .select('id, house_id, visibility')
    .eq('id', room_id)
    .single()
  if (roomError || !room) return { ok: false, error: 'room_not_found' }

  const write = await canWriteRoom(supabase, room_id, owner_key)
  if (write.ok) return { ok: true, house_id: room.house_id }

  if (room.visibility === 'public') {
    return { ok: true, house_id: room.house_id }
  }

  if (room.visibility === 'invite') {
    const { data: myHouses } = await supabase
      .from('corenull_houses')
      .select('id')
      .eq('owner_key', owner_key)
    const myHouseIds = (myHouses || []).map((h) => h.id)
    if (myHouseIds.length > 0) {
      const { data: neighbors } = await supabase
        .from('corenull_neighbors')
        .select('house_a_id, house_b_id')
        .eq('status', 'accepted')
        .or(
          `and(house_a_id.eq.${room.house_id},house_b_id.in.(${myHouseIds.join(',')})),` +
            `and(house_b_id.eq.${room.house_id},house_a_id.in.(${myHouseIds.join(',')}))`
        )
      if ((neighbors || []).length > 0) {
        return { ok: true, house_id: room.house_id }
      }
    }
  }

  return { ok: false, error: 'not_authorized' }
}

const handlePost = async (req, traceId) => {
  const body = JSON.parse(await req.text())
  const { room_id, owner_key, content, meta, type, relations, seed_start, seed_end_date, pin } = body

  if (!room_id || !owner_key || !content) {
    return Response.json({ _error: 'room_id_owner_key_content_required', traceId }, { status: 500 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  const messageType = type || 'post'
  let insertMeta = meta || {}

  if (messageType === 'comment') {
    // B안: 볼 수 있는 방이면 댓글 허용 (owner/member, public, invite+수락된 이웃)
    const commentAuth = await canCommentRoom(supabase, room_id, owner_key)
    if (!commentAuth.ok) {
      return Response.json({ _error: commentAuth.error, traceId }, { status: 403 })
    }
    const insertPayload = {
      room_id,
      owner_key,
      type: messageType,
      content,
      meta: insertMeta,
      relations: relations || {},
      house_id: commentAuth.house_id,
    }
    const { data, error } = await supabase.from('messages').insert(insertPayload).select().single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })

    // 댓글도 관계(parent_id) 보존을 위해 outbox에 적재한다.
    // 적재 실패가 댓글 응답을 막지 않는다(fail-soft).
    try {
      await enqueueMessageOutbox(supabase, {
        messageId: data.id,
        ownerKey: owner_key,
        factType: 'space.comment.created',
        roomId: room_id,
        houseId: commentAuth.house_id,
        messageType,
        content: data.content,
        meta: data.meta,
        relations: data.relations,
        language: data.language || null,
        traceId,
      })
    } catch (e) {
      console.error('[outbox] comment enqueue failed', e?.message || e, { traceId })
    }
    return Response.json({ data, traceId })
  }

  const auth = await canWriteRoom(supabase, room_id, owner_key)
  if (!auth.ok) return Response.json({ _error: auth.error, traceId }, { status: 500 })

  if (pin) {
    if (!auth.isOwner) {
      return Response.json({ _error: 'only_owner_can_pin', traceId }, { status: 403 })
    }
    insertMeta = {
      ...insertMeta,
      pinned: true,
      pinned_at: new Date().toISOString(),
    }
  }

  if (seed_start) {
    if (!auth.isOwner) {
      return Response.json({ _error: 'not_authorized', traceId }, { status: 403 })
    }
    if (!seed_end_date) {
      return Response.json({ _error: 'seed_end_date_required', traceId }, { status: 400 })
    }
  }

  if (!seed_start && auth.room?.seed_mode) {
    const {
      getOpenSeedPage,
      buildSeedMeta,
      isSeedEndPassed,
    } = await import('@/lib/seedPeriod')
    const page = await getOpenSeedPage(supabase, room_id)
    // 기간이 지났으면 열린 열매 상태. 글쓰기가 씨앗을 자동으로 닫지 않는다.
    if (page?.end_date && isSeedEndPassed(page.end_date)) {
      // 자리 선택 전까지 새 글은 씨앗 기록에 붙지 않는다
    } else if (page?.run_id) {
      insertMeta = {
        ...insertMeta,
        seed: buildSeedMeta({
          role: 'member',
          endDate: page.end_date || auth.room.bloom_date,
          runId: page.run_id,
        }),
      }
    }
  }

  const sourceLang = auth.primary_language || 'ko'
  const insertPayload = {
    room_id,
    owner_key,
    type: messageType,
    content,
    meta: insertMeta,
    relations: relations || {},
    house_id: auth.house_id,
    language: sourceLang,
    translated_ko: null,
    translation_status: sourceLang === 'ko' ? 'completed' : 'pending',
  }

  const { data, error } = await supabase.from('messages').insert(insertPayload).select().single()
  if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })

  // A-1: 비한국어 게시물 → CoreRing 번역 경로 (공간은 CoreNull, 번역은 CoreRing)
  if (sourceLang !== 'ko' && data.content) {
    try {
      const ringUrl = process.env.CORERING_URL || 'https://corering.vercel.app'
      const transRes = await fetch(`${ringUrl}/api/translate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(owner_key ? { 'x-owner-key': owner_key } : {}),
        },
        body: JSON.stringify({
          text: data.content,
          direction: 'vi-ko',
          source_lang: sourceLang,
          message_id: data.id,
          message_source: 'post',
        }),
      })
      if (transRes.ok) {
        const transData = await transRes.json()
        if (transData.translated) {
          await supabase
            .from('messages')
            .update({ translated_ko: transData.translated, translation_status: 'completed' })
            .eq('id', data.id)
        }
      }
    } catch (e) {
      console.error('[A-1] CoreRing translation failed:', e)
    }
  }
  // Stage A: 상위 글 outbox. 댓글은 위 comment 분기에서 별도 적재. CoreHub 전송은 worker.
  if (messageType === 'post' || messageType === 'fruit') {
    await enqueueMessageOutbox(supabase, {
      messageId: data.id,
      ownerKey: owner_key,
      factType: 'space.message.created',
      roomId: room_id,
      houseId: auth.house_id,
      messageType,
      content: data.content,
      meta: data.meta,
      relations: data.relations,
      language: data.language,
      traceId,
    })
  }

  let seedPage = null
  if (seed_start) {
    const { startSeedRun } = await import('@/lib/seedPeriod')
    const started = await startSeedRun(supabase, {
      roomId: room_id,
      houseId: auth.house_id,
      ownerKey: owner_key,
      startPostId: data.id,
      endDate: seed_end_date,
      title: auth.room?.room_name || null,
      memo: '',
    })
    if (started.error) {
      return Response.json(
        {
          data,
          seed_error: started.error.message || String(started.error),
          traceId,
        },
        { status: 200 }
      )
    }
    seedPage = started.page
    await supabase
      .from('messages')
      .update({
        meta: {
          ...(data.meta || {}),
          seed: {
            role: 'start',
            run_id: seedPage.run_id,
            end_date: seedPage.end_date,
            phase: 'growing',
            started_at: data.created_at,
          },
        },
      })
      .eq('id', data.id)
    // space.seed.created 는 startSeedRun 내부 enqueueFact 가 담당
  }

  if (messageType === 'fruit') {
    const { enqueueFact } = await import('@/lib/corehubOutbox')
    await enqueueFact(supabase, {
      fact_type: 'space.fruit.created',
      owner_key,
      message_id: data.id,
      idempotency_key: `corenull:space.fruit.created:message:${data.id}:v1`,
      payload: {
        post_id: data.id,
        room_id,
        house_id: auth.house_id || null,
        parent_id: relations?.parent_id || null,
      },
    })
  }

  return Response.json({
    data,
    seed_page: seedPage
      ? { slug: seedPage.slug, share_path: `/s/${seedPage.slug}`, end_date: seedPage.end_date }
      : null,
    traceId,
  })
}

const handlePatch = async (req, traceId) => {
  const body = JSON.parse(await req.text())
  const { post_id, owner_key, action, content, meta, room_id } = body

  if (!post_id || !owner_key || !action) {
    return Response.json({ _error: 'post_id_owner_key_action_required', traceId }, { status: 500 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  const { data: original, error: fetchError } = await supabase
    .from('messages')
    .select('*')
    .eq('id', post_id)
    .single()
  if (fetchError || !original) {
    return Response.json({ _error: 'post_not_found', traceId }, { status: 500 })
  }

  if (action === 'pin' || action === 'unpin') {
    const auth = await canWriteRoom(supabase, original.room_id, owner_key)
    if (!auth.ok || !auth.isOwner) {
      return Response.json({ _error: 'not_authorized', traceId }, { status: 403 })
    }
    if (original.type !== 'post') {
      return Response.json({ _error: 'only_post_can_pin', traceId }, { status: 400 })
    }
    const nextMeta = { ...(original.meta || {}) }
    if (action === 'pin') {
      nextMeta.pinned = true
      nextMeta.pinned_at = new Date().toISOString()
    } else {
      delete nextMeta.pinned
      delete nextMeta.pinned_at
    }
    const { data, error } = await supabase
      .from('messages')
      .update({ meta: nextMeta })
      .eq('id', post_id)
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (original.owner_key !== owner_key) {
    return Response.json({ _error: 'not_authorized', traceId }, { status: 500 })
  }

  if (action === 'edit') {
    if (!content) {
      return Response.json({ _error: 'content_required', traceId }, { status: 500 })
    }
    const updatePayload = {
      content,
      meta: meta ? { ...(original.meta || {}), ...meta } : original.meta,
    }
    if (room_id && room_id !== original.room_id) {
      const auth = await canWriteRoom(supabase, room_id, owner_key)
      if (!auth.ok) return Response.json({ _error: auth.error, traceId }, { status: 500 })
      updatePayload.room_id = room_id
      updatePayload.house_id = auth.house_id
    }
    const { data, error } = await supabase
      .from('messages')
      .update(updatePayload)
      .eq('id', post_id)
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (action === 'delete') {
    const { data, error } = await supabase
      .from('messages')
      .update({ meta: { ...(original.meta || {}), deleted: true } })
      .eq('id', post_id)
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (action === 'archive') {
    const { data, error } = await supabase
      .from('messages')
      .update({ meta: { ...(original.meta || {}), archived: true } })
      .eq('id', post_id)
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (action === 'rebirth') {
    const newContent = content || original.content
    const sourceLang = original.language || 'ko'
    const { data, error } = await supabase
      .from('messages')
      .insert({
        room_id: room_id || original.room_id,
        owner_key,
        type: 'post',
        content: newContent,
        meta: {
          ...(original.meta || {}),
          archived: false,
          reborn_from: post_id,
          reborn_at: new Date().toISOString(),
        },
        relations: {},
        language: sourceLang,
        translated_ko: null,
        translation_status: sourceLang === 'ko' ? 'completed' : 'pending',
      })
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data, traceId })
  }

  if (action === 'harvest') {
    if (original.type !== 'fruit') {
      return Response.json({ _error: 'only_fruit_can_be_harvested', traceId }, { status: 500 })
    }
    if (original.harvested_at) {
      return Response.json({ _error: 'already_harvested', traceId }, { status: 500 })
    }
    const { data, error } = await supabase
      .from('messages')
      .update({ harvested_at: new Date().toISOString() })
      .eq('id', post_id)
      .select()
      .single()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })

    const { enqueueFact } = await import('@/lib/corehubOutbox')
    await enqueueFact(supabase, {
      fact_type: 'space.fruit.harvested',
      owner_key,
      message_id: post_id,
      idempotency_key: `corenull:space.fruit.harvested:message:${post_id}:v1`,
      payload: {
        post_id,
        room_id: original.room_id,
        house_id: original.house_id || null,
        harvested_at: data.harvested_at,
      },
    })

    return Response.json({ data, traceId })
  }

  return Response.json({ _error: 'invalid_action', traceId }, { status: 500 })
}

export { handler as GET, handler as POST, handler as PATCH }
