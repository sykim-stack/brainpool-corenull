// CoreNull - MindWorld API (1단계: 주인만 보는 읽기 전용 방)
// 카드 재료는 실제 기록만 쓴다. 새 분석 엔진을 만들지 않는다.
//  1) CoreHub 발견(Opportunity) — 기존 프록시 경로 재사용, 소비하지 않는다
//  2) 서재 열매 — 씨앗이 열매가 된 기록
//  3) 내 글 반복 — 같은 방에 서로 다른 날 기록이 모인 경우 (결정적 집계)
// 발견이 없으면 빈 배열. 억지로 카드를 만들지 않는다.

export const dynamic = 'force-dynamic'

const OPPORTUNITY_CARD = {
  'nudge.seed.owner': {
    kind: '생활카드',
    sentence: '씨앗방 기록이 이어지기를 기다리고 있어요.',
    state: '자라는 중',
  },
  'celebrate.achievement': {
    kind: '생활카드',
    sentence: '씨앗이 열매가 된 기록이 있어요.',
    state: '열매',
  },
  'suggest.translation.help': {
    kind: '언어카드',
    sentence: '번역 대화에서 도움이 닿을 자리가 보여요.',
    state: '새싹',
  },
}

function strengthLabel(evidenceCount) {
  if (evidenceCount >= 5) return '단단함'
  if (evidenceCount >= 3) return '모이는 중'
  return '작은 신호'
}

function dateLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const owner_key = searchParams.get('owner_key')
  if (!owner_key) {
    return Response.json({ _error: 'owner_key_required' }, { status: 400 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed' }, { status: 500 })

  // 로그인리스 owner_key가 기본. 로그인 세션이 있으면 매핑된 집합까지
  // (서재·현관과 같은 범위). 남의 owner_key 기록은 섞이지 않는다.
  let mappedOwnerKeys = []
  try {
    const { getServerUser, resolveOwnerKeysFromUser } = await import('@/lib/supabaseServer')
    const user = await getServerUser()
    if (user) mappedOwnerKeys = await resolveOwnerKeysFromUser(user)
  } catch (error) {
    console.error('[mindworld] owner mapping lookup failed:', error?.message || error)
  }
  const ownerKeys = [...new Set([owner_key, ...mappedOwnerKeys].filter(Boolean))]

  const [fruitsRes, postsRes] = await Promise.all([
    supabase
      .from('messages')
      .select('id, room_id, content, meta, created_at, harvested_at')
      .in('owner_key', ownerKeys)
      .eq('type', 'fruit')
      .not('harvested_at', 'is', null)
      .order('harvested_at', { ascending: false })
      .limit(20),
    supabase
      .from('messages')
      .select('id, room_id, content, created_at')
      .in('owner_key', ownerKeys)
      .eq('type', 'post')
      .order('created_at', { ascending: false })
      .limit(200),
  ])
  if (fruitsRes.error) return Response.json({ _error: fruitsRes.error.message }, { status: 500 })
  if (postsRes.error) return Response.json({ _error: postsRes.error.message }, { status: 500 })

  const fruits = [...new Map((fruitsRes.data || []).map((f) => [f.id, f])).values()]
  const posts = [...new Map((postsRes.data || []).map((p) => [p.id, p])).values()]

  const roomIds = [...new Set([...fruits, ...posts].map((r) => r.room_id).filter(Boolean))]
  let roomNameById = new Map()
  if (roomIds.length > 0) {
    const { data: rooms } = await supabase
      .from('corenull_rooms')
      .select('id, room_name')
      .in('id', roomIds)
    roomNameById = new Map((rooms || []).map((r) => [r.id, r.room_name]))
  }

  const cards = []

  // 1) CoreHub 발견 — 조회만, 소비하지 않는다 (마당 카드가 그대로 남는다)
  try {
    const { fetchCoreHubOpportunities } = await import('@/lib/corehubAuthBridge')
    const opportunities = await fetchCoreHubOpportunities(owner_key)
    for (const opp of opportunities || []) {
      const base = OPPORTUNITY_CARD[opp.opportunity_type]
      if (!base) continue
      const roomId = opp.payload?.room_id || null
      const houseId = opp.payload?.house_id || null
      cards.push({
        id: `opp:${opp.id}`,
        kind: base.kind,
        sentence: base.sentence,
        state: base.state,
        strength: '작은 신호',
        footprints: `코어헙 발견 · ${dateLabel(opp.created_at)}`,
        inference: true,
        source: 'corehub',
        evidence: [
          {
            label: roomId ? '관련 방으로 돌아가기' : houseId ? '관련 집 거실로 돌아가기' : '마당 발견 카드로 돌아가기',
            href: roomId ? `/rooms/${roomId}` : houseId ? `/houses/${houseId}/living` : '/yard',
            date: dateLabel(opp.created_at),
          },
        ],
      })
    }
  } catch (error) {
    console.error('[mindworld] opportunities lookup failed:', error?.message || error)
  }

  // 2) 서재 열매 — 가장 최근 열매 한 장을 오늘 발견 후보로
  const latestFruit = fruits[0]
  if (latestFruit) {
    const roomName = roomNameById.get(latestFruit.room_id) || '씨앗방'
    const seedCount = Number(latestFruit.meta?.seed_post_count) || 0
    cards.push({
      id: `fruit:${latestFruit.id}`,
      kind: '생활카드',
      sentence: `${roomName}에서 자란 기록이 열매가 되어 서재에 머물고 있어요.`,
      state: '열매',
      strength: strengthLabel(Math.max(seedCount, 1)),
      footprints: [
        seedCount > 0 ? `성장 기록 ${seedCount}개` : '열매 1개',
        dateLabel(latestFruit.harvested_at),
      ].filter(Boolean).join(' · '),
      inference: false,
      source: 'fruit',
      evidence: [
        {
          label: String(latestFruit.content || '열매').split('\n')[0].slice(0, 40),
          href: `/posts/${latestFruit.id}`,
          date: dateLabel(latestFruit.harvested_at),
        },
        ...(latestFruit.room_id
          ? [{ label: `${roomName} 방으로 돌아가기`, href: `/rooms/${latestFruit.room_id}`, date: '' }]
          : []),
        { label: '서재 열매 선반 보기', href: '/me/library?tab=fruits', date: '' },
      ],
    })
  }

  // 3) 내 글 반복 — 같은 방, 서로 다른 날 3회 이상 또는 글 5개 이상
  const byRoom = new Map()
  for (const post of posts) {
    if (!post.room_id) continue
    if (!byRoom.has(post.room_id)) byRoom.set(post.room_id, [])
    byRoom.get(post.room_id).push(post)
  }
  const repeatCandidates = [...byRoom.entries()]
    .map(([roomId, roomPosts]) => {
      const days = new Set(roomPosts.map((p) => String(p.created_at || '').slice(0, 10)))
      return { roomId, roomPosts, dayCount: days.size }
    })
    .filter((c) => c.dayCount >= 3 || c.roomPosts.length >= 5)
    .sort((a, b) => b.roomPosts.length - a.roomPosts.length)

  for (const candidate of repeatCandidates.slice(0, 2)) {
    const roomName = roomNameById.get(candidate.roomId) || '내 방'
    const oldest = candidate.roomPosts[candidate.roomPosts.length - 1]
    const newest = candidate.roomPosts[0]
    cards.push({
      id: `repeat:${candidate.roomId}`,
      kind: '생활카드',
      sentence: `${roomName}에 기록이 날을 바꿔가며 모이고 있어요.`,
      state: '자라는 중',
      strength: strengthLabel(candidate.roomPosts.length),
      footprints: `글 ${candidate.roomPosts.length}개 · ${dateLabel(oldest.created_at)}–${dateLabel(newest.created_at)}`,
      inference: true,
      source: 'posts',
      evidence: candidate.roomPosts.slice(0, 5).map((p) => ({
        label: String(p.content || '이야기').split('\n')[0].slice(0, 40) || '이야기',
        href: `/posts/${p.id}`,
        date: dateLabel(p.created_at),
      })),
    })
  }

  // 오늘 발견은 최대 3장. 나머지는 자라는 카드로 물러난다.
  const seen = new Set()
  const unique = cards.filter((c) => {
    if (seen.has(c.id)) return false
    seen.add(c.id)
    return true
  })

  return Response.json(
    {
      data: {
        today: unique.slice(0, 3),
        growing: unique.slice(3, 8),
        shelf: fruits.slice(0, 10).map((f) => ({
          id: f.id,
          title: String(f.content || '열매').split('\n')[0].slice(0, 40),
          room_name: roomNameById.get(f.room_id) || null,
          date: dateLabel(f.harvested_at),
          href: '/me/library?tab=fruits',
        })),
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
