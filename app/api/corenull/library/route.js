// CoreNull - Library API
// 서재 = 열매·기억 아카이브
// 수확된 열매를 중심으로, 관심·내 글·발자취가 기억으로 이어지는 개인 공간

export const dynamic = 'force-dynamic'

const handler = async (req) => {
  const traceId = crypto.randomUUID()
  if (req.method === 'GET') return handleGet(req, traceId)
  return Response.json({ _error: 'method_not_allowed', traceId }, { status: 500 })
}

const handleGet = async (req, traceId) => {
  const { searchParams } = new URL(req.url)
  const owner_key = searchParams.get('owner_key')

  if (!owner_key) {
    return Response.json({ _error: 'owner_key_required', traceId }, { status: 500 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })

  // 로그인리스 owner_key가 기본이다. 로그인 세션이 있으면 매핑된
  // owner_key 집합까지 합쳐 마당·거실과 같은 기록 범위를 본다.
  let mappedOwnerKeys = []
  try {
    const { getServerUser, resolveOwnerKeysFromUser } = await import('@/lib/supabaseServer')
    const user = await getServerUser()
    if (user) mappedOwnerKeys = await resolveOwnerKeysFromUser(user)
  } catch (error) {
    console.error('[library] owner mapping lookup failed:', error?.message || error)
  }
  // 로그인리스 link로 이어진 alias owner의 기록도 함께 본다(읽기만 확장,
  // 쓰기는 primary 그대로). 조회 실패 시 입력 집합 그대로(fail-soft).
  const { expandOwnerAliases } = await import('@/lib/identity/ownerAliases.mjs')
  const ownerKeys = await expandOwnerAliases(
    supabase,
    [...new Set([owner_key, ...mappedOwnerKeys].filter(Boolean))],
  )

  const [footprintsRes, bookmarksRes, myPostsRes, harvestedFruitsRes] = await Promise.all([
    supabase
      .from('corenull_footprints')
      .select('*, corenull_rooms(id, room_name, house_id, corenull_houses(id, title))')
      .in('owner_key', ownerKeys)
      .order('visited_at', { ascending: false })
      .limit(50),

    // 관심 — 방이면 house 이름까지, 글이면 content
    supabase
      .from('corenull_bookmarks')
      .select(
        '*, corenull_rooms(id, room_name, house_id, corenull_houses(id, title)), messages(id, content, meta)'
      )
      .in('owner_key', ownerKeys)
      .order('created_at', { ascending: false }),

    supabase
      .from('messages')
      .select('*')
      .in('owner_key', ownerKeys)
      .eq('type', 'post')
      .order('created_at', { ascending: false })
      .limit(50),

    supabase
      .from('messages')
      .select('*')
      .in('owner_key', ownerKeys)
      .eq('type', 'fruit')
      .not('harvested_at', 'is', null)
      .order('harvested_at', { ascending: false })
      .limit(50),
  ])

  if (footprintsRes.error) return Response.json({ _error: footprintsRes.error.message, traceId }, { status: 500 })
  if (bookmarksRes.error) return Response.json({ _error: bookmarksRes.error.message, traceId }, { status: 500 })
  if (myPostsRes.error) return Response.json({ _error: myPostsRes.error.message, traceId }, { status: 500 })
  if (harvestedFruitsRes.error) return Response.json({ _error: harvestedFruitsRes.error.message, traceId }, { status: 500 })

  // 활성 관심만 (ended_at IS NULL). owner 집합이 겹치면 같은 방·글은 한 번만.
  const seenBookmark = new Set()
  const activeBookmarks = (bookmarksRes.data || []).filter((b) => {
    if (b.ended_at) return false
    const identity = b.room_id ? `room:${b.room_id}` : b.message_id ? `message:${b.message_id}` : `id:${b.id}`
    if (seenBookmark.has(identity)) return false
    seenBookmark.add(identity)
    return true
  })

  // 관심 = Room 우선. room_id 있으면 방. message만 있으면 레거시 글 관심.
  const saved_rooms = activeBookmarks.filter((b) => !!b.room_id)
  const saved_posts = activeBookmarks.filter((b) => b.message_id && !b.room_id)

  // 관심종료 — 서재 관심 탭에서 복구할 수 있게 함께 내려준다.
  const seenEnded = new Set()
  const ended_bookmarks = (bookmarksRes.data || []).filter((b) => {
    if (!b.ended_at) return false
    const identity = b.room_id ? `room:${b.room_id}` : b.message_id ? `message:${b.message_id}` : `id:${b.id}`
    if (seenEnded.has(identity)) return false
    seenEnded.add(identity)
    return true
  })

  const seenRoom = new Set()
  const dedupedFootprints = (footprintsRes.data || []).filter((fp) => {
    if (seenRoom.has(fp.room_id)) return false
    seenRoom.add(fp.room_id)
    return true
  })

  // 서재 열매 카드 맥락: 어느 방에서 자랐는지 붙인다 (기존 열매도 빈 카드가 되지 않게)
  const fruitRows = [...new Map((harvestedFruitsRes.data || []).map((f) => [f.id, f])).values()]
  const fruitRoomIds = [...new Set(fruitRows.map((f) => f.room_id).filter(Boolean))]
  let roomNameById = new Map()
  if (fruitRoomIds.length > 0) {
    const { data: fruitRooms } = await supabase
      .from('corenull_rooms')
      .select('id, room_name')
      .in('id', fruitRoomIds)
    roomNameById = new Map((fruitRooms || []).map((r) => [r.id, r.room_name]))
  }
  const harvested_fruits = fruitRows.map((f) => ({
    ...f,
    room_name: roomNameById.get(f.room_id) || null,
  }))

  const dedupeById = (rows) => {
    const seen = new Set()
    return (rows || []).filter((row) => {
      if (!row?.id || seen.has(row.id)) return false
      seen.add(row.id)
      return true
    })
  }

  return Response.json({
    data: {
      footprints: dedupedFootprints,
      saved_rooms,
      saved_posts,
      ended_bookmarks,
      my_posts: dedupeById(myPostsRes.data),
      harvested_fruits,
    },
    traceId,
  })
}

export { handler as GET }
