// app/api/corenull/seed-pages/route.js
// 씨드 배포 페이지 (초대장)
// GET  ?slug=   → 공개 조회
// GET  ?room_id= → 방의 페이지 목록
// POST body: { room_id, owner_key, start_post_id, end_date, memo?, title? } → run 시작 + 초대장
// PATCH body: { slug|id, memo, title, owner_key }

export const dynamic = 'force-dynamic'

const handler = async (req) => {
  const traceId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}`
  if (req.method === 'GET') return handleGet(req, traceId)
  if (req.method === 'POST') return handlePost(req, traceId)
  if (req.method === 'PATCH') return handlePatch(req, traceId)
  return Response.json({ _error: 'method_not_allowed', traceId }, { status: 405 })
}

const handleGet = async (req, traceId) => {
  const { searchParams } = new URL(req.url)
  const slug = searchParams.get('slug')
  const room_id = searchParams.get('room_id')

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  if (slug) {
    const { data: page, error } = await supabase
      .from('corenull_seed_pages')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    if (!page) return Response.json({ _error: 'not_found', traceId }, { status: 404 })

    // 기간이 지나도 여기서 자동으로 닫지 않는다. 열린 열매의 자리는 주인이 정한다.

    const { listSeedPosts, tagPostsFromStart } = await import('@/lib/seedPeriod')
    let posts = await listSeedPosts(supabase, page.room_id, page.run_id, {
      startAt: page.start_at || null,
      startPostId: page.start_post_id || null,
    })
    // open 인데 태그된 글이 0이면 start 기준으로 재태깅 후 재조회
    if (
      page.status === 'open' &&
      posts.length === 0 &&
      page.start_post_id &&
      page.run_id
    ) {
      let startAt = page.start_at || null
      if (!startAt) {
        const { data: sp } = await supabase
          .from('messages')
          .select('created_at')
          .eq('id', page.start_post_id)
          .maybeSingle()
        startAt = sp?.created_at || null
      }
      if (startAt) {
        await tagPostsFromStart(supabase, {
          roomId: page.room_id,
          runId: page.run_id,
          startPostId: page.start_post_id,
          startAt,
          endDate: page.end_date || null,
        })
        posts = await listSeedPosts(supabase, page.room_id, page.run_id, {
          startAt,
          startPostId: page.start_post_id,
        })
      }
    }

    let room_name = null
    let house_title = null
    let cover_image_url = null
    let cover_image_position = null
    const { data: room } = await supabase
      .from('corenull_rooms')
      .select('room_name, house_id, cover_image_url, cover_image_position')
      .eq('id', page.room_id)
      .maybeSingle()
    if (room) {
      room_name = room.room_name
      cover_image_url = room.cover_image_url || null
      cover_image_position = room.cover_image_position || null
      if (room.house_id) {
        const { data: house } = await supabase
          .from('corenull_houses')
          .select('title')
          .eq('id', room.house_id)
          .maybeSingle()
        house_title = house?.title || null
      }
    }

    return Response.json({
      data: {
        page,
        posts,
        room_name,
        house_title,
        cover_image_url,
        cover_image_position,
        share_path: `/s/${page.slug}`,
      },
      traceId,
    })
  }

  if (room_id) {
    const { data: pages, error } = await supabase
      .from('corenull_seed_pages')
      .select('*')
      .eq('room_id', room_id)
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) return Response.json({ _error: error.message, traceId }, { status: 500 })
    return Response.json({ data: pages || [], traceId })
  }

  return Response.json({ _error: 'slug_or_room_id_required', traceId }, { status: 400 })
}

const handlePost = async (req, traceId) => {
  const body = JSON.parse(await req.text())
  const { room_id, owner_key, memo, title, end_date, start_post_id } = body
  if (!room_id || !owner_key) {
    return Response.json({ _error: 'room_id_owner_key_required', traceId }, { status: 400 })
  }
  if (!start_post_id) {
    return Response.json({ _error: 'start_post_id_required', traceId }, { status: 400 })
  }
  if (!end_date) {
    return Response.json({ _error: 'end_date_required', traceId }, { status: 400 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  // 방·집 소유 확인
  const { data: room, error: roomErr } = await supabase
    .from('corenull_rooms')
    .select('id, room_name, house_id')
    .eq('id', room_id)
    .maybeSingle()
  if (roomErr || !room) return Response.json({ _error: 'room_not_found', traceId }, { status: 404 })

  const { data: house, error: houseErr } = await supabase
    .from('corenull_houses')
    .select('id, owner_key')
    .eq('id', room.house_id)
    .maybeSingle()
  if (houseErr || !house || house.owner_key !== owner_key) {
    return Response.json({ _error: 'not_house_owner', traceId }, { status: 403 })
  }

  // 수확한 열매를 다시 심는 경우: 새 씨앗방 뷰를 만들고 이전 열매와 연결한다.
  const { data: startPost } = await supabase
    .from('messages').select('*').eq('id', start_post_id).maybeSingle()
  if (startPost?.type === 'fruit') {
    const { reseedFruit } = await import('@/lib/seedPeriod')
    const reseeded = await reseedFruit(supabase, {
      fruit: startPost, ownerKey: owner_key, endDate: end_date, title,
    })
    if (reseeded.error && !reseeded.alreadyOpen) {
      return Response.json({ _error: reseeded.error.message || 'reseed_failed', traceId }, { status: 400 })
    }
    return Response.json({
      data: reseeded.page,
      alreadyOpen: !!reseeded.alreadyOpen,
      reseeded: true,
      traceId,
    })
  }

  const { startSeedRun } = await import('@/lib/seedPeriod')
  const started = await startSeedRun(supabase, {
    roomId: room_id,
    houseId: room.house_id,
    ownerKey: owner_key,
    startPostId: start_post_id,
    endDate: end_date,
    title: title || room.room_name || null,
    memo: memo || '',
  })
  if (started.error) {
    const msg = started.error.message || started.error || 'start_failed'
    return Response.json({ _error: msg, traceId }, { status: 400 })
  }
  return Response.json({
    data: started.page,
    alreadyOpen: !!started.alreadyOpen,
    traceId,
  })
}

const handlePatch = async (req, traceId) => {
  const body = JSON.parse(await req.text())
  const { slug, id, memo, title, owner_key, action, room_id, place } = body
  if (!owner_key) return Response.json({ _error: 'owner_key_required', traceId }, { status: 400 })

  // 열린 열매 자리 선택: { action:'place', room_id, place:'yard'|'study', owner_key }
  if (action === 'place') {
    if (!room_id || !['yard', 'study'].includes(place)) {
      return Response.json({ _error: 'room_id_place_required', traceId }, { status: 400 })
    }
    const { getSupabase } = await import('@/lib/supabase')
    const supabase = getSupabase()
    if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })
    const { data: room } = await supabase
      .from('corenull_rooms').select('*').eq('id', room_id).maybeSingle()
    if (!room) return Response.json({ _error: 'room_not_found', traceId }, { status: 404 })
    const { data: house } = await supabase
      .from('corenull_houses').select('owner_key').eq('id', room.house_id).maybeSingle()
    if (!house || house.owner_key !== owner_key) {
      return Response.json({ _error: 'not_house_owner', traceId }, { status: 403 })
    }
    const { placeSeedFruit } = await import('@/lib/seedPeriod')
    const result = await placeSeedFruit(supabase, { room, ownerKey: owner_key, place })
    if (result.error) {
      return Response.json({ _error: result.error.message || 'place_failed', traceId }, { status: 400 })
    }
    return Response.json({ data: { fruit: result.fruit, room: result.room, place }, traceId })
  }
  if (!slug && !id) return Response.json({ _error: 'slug_or_id_required', traceId }, { status: 400 })

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  let q = supabase.from('corenull_seed_pages').select('*')
  if (slug) q = q.eq('slug', slug)
  else q = q.eq('id', id)
  const { data: page, error } = await q.maybeSingle()
  if (error || !page) return Response.json({ _error: 'not_found', traceId }, { status: 404 })

  const { data: room } = await supabase
    .from('corenull_rooms')
    .select('house_id')
    .eq('id', page.room_id)
    .maybeSingle()
  if (!room) return Response.json({ _error: 'room_not_found', traceId }, { status: 404 })
  const { data: house } = await supabase
    .from('corenull_houses')
    .select('owner_key')
    .eq('id', room.house_id)
    .maybeSingle()
  if (!house || house.owner_key !== owner_key) {
    return Response.json({ _error: 'not_house_owner', traceId }, { status: 403 })
  }

  const update = {}
  if (memo !== undefined) update.memo = memo
  if (title !== undefined) update.title = title
  const { data, error: uErr } = await supabase
    .from('corenull_seed_pages')
    .update(update)
    .eq('id', page.id)
    .select()
    .single()
  if (uErr) return Response.json({ _error: uErr.message, traceId }, { status: 500 })
  return Response.json({ data, traceId })
}

export const GET = handler
export const POST = handler
export const PATCH = handler
