// CoreNull - MindWorld API (2단계: 수정 반응)
// 반응은 내 기록(messages) meta.mindworld_reactions에 얹어 남긴다.
// messages_type_check가 새 type을 막아 전용 행은 만들 수 없고, meta는 기존 패턴이다.
// 원본 글 내용은 건드리지 않는다.
// 카드 정체성은 card_key(재료+대상)로 고정해 같은 발견이 다시 떠도 반응이 이어진다.
// 카드 재료는 실제 기록만 쓴다. 새 분석 엔진을 만들지 않는다.
//  1) CoreHub 발견(Opportunity) — 기존 프록시 경로 재사용, 소비하지 않는다
//  2) 서재 열매 — 씨앗이 열매가 된 기록
//  3) 내 글 반복 — 같은 방에 서로 다른 날 기록이 모인 경우 (결정적 집계)
// 진입 관점: ?from=corering 이면 언어카드(suggest.translation.help)를 먼저,
// 그 외(현관 등 기본)는 기존 생활 먼저 순서 그대로. 카드 재료는 만들지 않는다.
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
  const languageFirst = searchParams.get('from') === 'corering'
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
  // 로그인리스 link로 이어진 alias owner의 기록도 함께 본다(읽기만 확장,
  // 쓰기는 primary 그대로). 조회 실패 시 입력 집합 그대로(fail-soft).
  const { expandOwnerAliases } = await import('@/lib/identity/ownerAliases.mjs')
  const ownerKeys = await expandOwnerAliases(
    supabase,
    [...new Set([owner_key, ...mappedOwnerKeys].filter(Boolean))],
  )

  const [fruitsRes, postsRes, reactionsRes] = await Promise.all([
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
    supabase
      .from('messages')
      .select('id, meta, created_at')
      .in('owner_key', ownerKeys)
      .not('meta->mindworld_reactions', 'is', null)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  if (fruitsRes.error) return Response.json({ _error: fruitsRes.error.message }, { status: 500 })
  if (postsRes.error) return Response.json({ _error: postsRes.error.message }, { status: 500 })

  const fruits = [...new Map((fruitsRes.data || []).map((f) => [f.id, f])).values()]
  const posts = [...new Map((postsRes.data || []).map((p) => [p.id, p])).values()]

  // 카드별 최신 반응만 현재 상태로 쓴다. 지난 반응 행은 기록으로 남는다.
  const reactionByCard = new Map()
  const hiddenTopics = new Set()
  for (const row of reactionsRes.data || []) {
    const map = row.meta?.mindworld_reactions || {}
    for (const [cardKey, mw] of Object.entries(map)) {
      if (!mw?.reaction) continue
      const prev = reactionByCard.get(cardKey)
      if (!prev || String(mw.at || '') > String(prev.at || '')) {
        reactionByCard.set(cardKey, { ...mw, card_key: cardKey })
      }
    }
  }
  for (const mw of reactionByCard.values()) {
    if (mw.reaction === 'hide' && mw.topic_key) hiddenTopics.add(mw.topic_key)
  }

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
        card_key: `opp:${opp.opportunity_type}:${roomId || houseId || 'none'}`,
        topic_key: roomId ? `room:${roomId}` : `opp:${opp.opportunity_type}`,
        room_id: roomId,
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
      card_key: `fruit:${latestFruit.id}`,
      topic_key: latestFruit.room_id ? `room:${latestFruit.room_id}` : `fruit:${latestFruit.id}`,
      room_id: latestFruit.room_id || null,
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
      card_key: `repeat:${candidate.roomId}`,
      topic_key: `room:${candidate.roomId}`,
      room_id: candidate.roomId,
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

  // 수정 반응 적용: 아니에요/보여주지 마세요는 물러나고, 고친 문장이 앞면 중심이 된다.
  const strengthUp = { '작은 신호': '모이는 중', '모이는 중': '단단함', '단단함': '단단함' }
  const reacted = []
  for (const card of cards) {
    const reaction = reactionByCard.get(card.card_key)
    if (reaction?.reaction === 'no' || reaction?.reaction === 'hide') continue
    if (hiddenTopics.has(card.topic_key) && reaction?.reaction !== 'yes' && reaction?.reaction !== 'different') continue
    if (reaction?.reaction === 'yes') {
      reacted.push({ ...card, reaction: 'yes', strength: strengthUp[card.strength] || card.strength })
    } else if (reaction?.reaction === 'different' && reaction.corrected_sentence) {
      reacted.push({
        ...card,
        reaction: 'different',
        original_sentence: card.sentence,
        sentence: reaction.corrected_sentence,
        inference: false,
      })
    } else {
      reacted.push({ ...card, reaction: null })
    }
  }

  // 오늘 발견은 최대 3장. 나머지는 자라는 카드로 물러난다.
  const seen = new Set()
  const deduped = reacted.filter((c) => {
    if (seen.has(c.card_key)) return false
    seen.add(c.card_key)
    return true
  })
  // 코어링에서 들어오면 언어카드를 오늘 발견 맨 앞으로(안정 정렬, 나머지는 기존 순서).
  const unique = languageFirst
    ? [...deduped].sort((a, b) => Number(b.kind === '언어카드') - Number(a.kind === '언어카드'))
    : deduped

  return Response.json(
    {
      data: {
        viewpoint: languageFirst ? 'language-first' : 'life-first',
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

const REACTIONS = ['yes', 'different', 'no', 'hide']

export async function POST(req) {
  let body
  try {
    body = await req.json()
  } catch {
    return Response.json({ _error: 'invalid_json' }, { status: 400 })
  }
  const { owner_key, card_key, topic_key, room_id, reaction, corrected_sentence, original_sentence } = body || {}
  if (!owner_key) return Response.json({ _error: 'owner_key_required' }, { status: 400 })
  if (!card_key || !REACTIONS.includes(reaction)) {
    return Response.json({ _error: 'card_key_and_valid_reaction_required' }, { status: 400 })
  }
  const corrected = String(corrected_sentence || '').trim().slice(0, 300)
  if (reaction === 'different' && !corrected) {
    return Response.json({ _error: 'corrected_sentence_required' }, { status: 400 })
  }

  const { getSupabase } = await import('@/lib/supabase')
  const supabase = getSupabase()
  if (!supabase) return Response.json({ _error: 'supabase_init_failed' }, { status: 500 })

  // 닻이 될 내 기록: 카드 방의 최근 글 우선, 없으면 내 최근 기록.
  let anchorQuery = supabase
    .from('messages')
    .select('id, meta')
    .eq('owner_key', owner_key)
    .in('type', ['post', 'fruit'])
    .order('created_at', { ascending: false })
    .limit(1)
  if (room_id) anchorQuery = anchorQuery.eq('room_id', room_id)
  let { data: anchor } = await anchorQuery.maybeSingle()
  if (!anchor && room_id) {
    const fallback = await supabase
      .from('messages')
      .select('id, meta')
      .eq('owner_key', owner_key)
      .in('type', ['post', 'fruit'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    anchor = fallback.data
  }
  if (!anchor) return Response.json({ _error: 'no_record_to_anchor_reaction' }, { status: 400 })

  const entry = {
    reaction,
    topic_key: topic_key ? String(topic_key).slice(0, 200) : null,
    corrected_sentence: corrected || null,
    original_sentence: original_sentence ? String(original_sentence).slice(0, 300) : null,
    at: new Date().toISOString(),
  }
  const meta = anchor.meta || {}
  const nextMeta = {
    ...meta,
    mindworld_reactions: {
      ...(meta.mindworld_reactions || {}),
      [String(card_key).slice(0, 200)]: entry,
    },
    mindworld_reaction_history: [
      ...(Array.isArray(meta.mindworld_reaction_history) ? meta.mindworld_reaction_history : []).slice(-49),
      { card_key: String(card_key).slice(0, 200), ...entry },
    ],
  }
  const { error } = await supabase
    .from('messages')
    .update({ meta: nextMeta })
    .eq('id', anchor.id)
    .eq('owner_key', owner_key)
  if (error) return Response.json({ _error: error.message }, { status: 500 })
  return Response.json({ data: { card_key, reaction } }, { headers: { 'Cache-Control': 'no-store' } })
}
