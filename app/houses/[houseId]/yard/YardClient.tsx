'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { getOwnerKey } from '@/lib/ownerKey'
import TopBar from '@/components/blocks/TopBar'
import YardBlock, { DiscoveryItem, YardRelationRow } from '@/components/blocks/YardBlock'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import ShareModal from '@/components/corenull/ShareModal'
import { PostBlockData } from '@/components/blocks/PostBlock'
import { buildHouseRingData } from '@/lib/houseRings'
import { NeighborChip, NeighborRoomSlot } from '@/components/blocks/NeighborContentBlock'
import { houseHeroBackground, houseAvatarUrl } from '@/lib/houseImages'

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

/** 골목: accepted 이웃이 이 수 미만이면 광장(discover) 집을 섞어 채움 */
const ALLEY_NEIGHBOR_THRESHOLD = 5
/** 골목 슬롯 상한 (이웃 우선, 부족분은 광장) */
const ALLEY_MAX_SLOTS = 6

function roomStatusLabel(rm: any): string {
  const parts: string[] = []
  if (rm.visibility === 'public') parts.push('공개')
  else if (rm.visibility === 'invite') parts.push('이웃공개')
  else if (rm.visibility === 'private') parts.push('비공개')
  if (rm.seed_mode || rm.room_type === 'seed') parts.push('씨드')
  return parts.filter((v, i, a) => a.indexOf(v) === i).join(' · ') || '방'
}

function isYardVisibleRoom(rm: any) {
  return rm.visibility === 'public' || rm.visibility === 'invite'
}

// A-5 (2026-11-16): 마당 라벨은 CoreNull이 자기 영역에서 붙인다.
// CoreHub은 소비자를 지정하지 않으므로(action_type 폐지) 제안 "종류"로 매핑하고,
// Hub가 쓴 문구(payload.message)에 의존하지 않는다.
const OPPORTUNITY_LABEL: Record<string, string> = {
  'nudge.seed.owner': '🌱 씨앗이 기다리고 있어요',
  'celebrate.achievement': '🍎 씨앗이 열매가 됐어요',
  'suggest.translation.help': '💬 번역 도움이 필요하신가요?',
}


function formatSince(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 부터`
}

async function loadHouseRoomSlots(h: { id: string; title?: string }): Promise<NeighborRoomSlot[]> {
  try {
    const rd = await fetch(`/api/corenull/rooms?house_id=${h.id}`).then((r) => r.json())
    const list = (rd.data || []).filter(isYardVisibleRoom).slice(0, 6)
    return Promise.all(
      list.map(async (rm: any) => {
        const pd = await fetch(`/api/corenull/posts?room_id=${rm.id}`).then((r) => r.json())
        const latest = (pd.data || [])[0]
        return {
          roomId: rm.id,
          roomName: rm.room_name,
          latestPost: latest
            ? {
                id: latest.id,
                content: latest.content,
                media: latest.meta?.media,
                created_at: latest.created_at,
                comment_count: latest.comment_count ?? 0,
                room_id: rm.id,
                view_meta: {
                  room_name: rm.room_name,
                  house_name: h.title,
                  status: roomStatusLabel(rm),
                  stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                },
              }
            : null,
        }
      })
    )
  } catch {
    return []
  }
}

type RelationState =
  | { kind: 'self' }
  | { kind: 'none' }
  | { kind: 'accepted'; neighborId: string }
  | { kind: 'pending_outgoing'; neighborId: string }
  | { kind: 'pending_incoming'; neighborId: string }

export default function YardClient({
  initialData,
}: {
  initialData: {
    ownerKey: string
    house: any | null
    rooms: any[]
    publicPosts: any[]
    relations: any[]
    alleyNeighbors: any[]
    neighborCount: number
    bookmarks: any[]
    myHouseId: string | null
    relation: any
    isOwner: boolean
  } | null
}) {
  const { houseId } = useParams<{ houseId: string }>()
  const router = useRouter()

  const [house, setHouse] = useState<any>(initialData?.house || null)
  const [rooms, setRooms] = useState<any[]>(initialData?.rooms || [])
  const [publicPosts, setPublicPosts] = useState<PostBlockData[]>(initialData?.publicPosts || [])
  const [loading, setLoading] = useState(!initialData)
  const [ownerKey, setOwnerKey] = useState(initialData?.ownerKey || '')
  const [myHouseId, setMyHouseId] = useState<string | null>(initialData?.myHouseId || null)
  const [relation, setRelation] = useState<RelationState>(initialData?.relation || { kind: 'none' })
  const [relations, setRelations] = useState<YardRelationRow[]>(initialData?.relations || [])
  const [alleyNeighbors, setAlleyNeighbors] = useState<NeighborChip[]>(initialData?.alleyNeighbors || [])
  const [neighborCount, setNeighborCount] = useState(initialData?.neighborCount || 0)
  const [bookmarks, setBookmarks] = useState<any[]>(initialData?.bookmarks || [])
  const [interestLoadingId, setInterestLoadingId] = useState<string | null>(null)
  const [discoveries, setDiscoveries] = useState<DiscoveryItem[]>([])
  const [showShare, setShowShare] = useState(false)
  const [inviteUrl, setInviteUrl] = useState('')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [relationActing, setRelationActing] = useState(false)
  const [applyLoadingHouseId, setApplyLoadingHouseId] = useState<string | null>(null)

  const isOwner = initialData?.isOwner ?? (relation.kind === 'self')
  const isVisitor = !isOwner

  // 서버 데이터가 없을 때만 클라이언트 폴백 fetch 실행
  useEffect(() => {
    if (initialData) return
    const key = getOwnerKey()
    setOwnerKey(key || '')

    Promise.all([
      fetch(`/api/corenull/houses?house_id=${houseId}`).then((r) => r.json()),
      fetch(`/api/corenull/rooms?house_id=${houseId}`).then((r) => r.json()),
      key
        ? fetch(`/api/corenull/bookmarks?owner_key=${key}`).then((r) => r.json())
        : Promise.resolve({ data: [] }),
      fetch(`/api/corenull/houses?action=neighbors&house_id=${houseId}`).then((r) => r.json()),
      key
        ? fetch(`/api/corenull/houses?owner_key=${key}`).then((r) => r.json())
        : Promise.resolve({ data: [] }),
    ]).then(async ([h, r, b, nb, myHouses]) => {
      setHouse(h.house || null)
      const roomList = r.data || []
      setRooms(roomList)
      setBookmarks(b.data || [])

      const nbRows = nb.data || []
      const acceptedRows = nbRows.filter((n: any) => n.status === 'accepted' && n.house)
      setNeighborCount(acceptedRows.length)

      setRelations(
        nbRows
          .filter((n: any) => n.house)
          .map((n: any) => ({
            id: n.id,
            status: n.status,
            direction: n.direction,
            title: n.house.title,
            houseId: n.house.id,
          }))
      )

      // 골목 = accepted 이웃 우선.
      // 이웃 < ALLEY_NEIGHBOR_THRESHOLD 이면 광장(discover) 집으로 슬롯을 채워 허전함 해소.
      // 5명 이상이면 이웃만.
      const alley: NeighborChip[] = await Promise.all(
        acceptedRows.map(async (n: any) => {
          const roomSlots = await loadHouseRoomSlots(n.house)
          return {
            neighborId: n.id,
            houseId: n.house.id,
            title: n.house.title,
            langFlag: LANG_FLAG[n.house.primary_language] || '🌐',
            avatarUrl: n.house.avatar_url || null,
            coverUrl: n.house.yard_image_url || null,
            rooms: roomSlots,
          }
        })
      )

      if (acceptedRows.length < ALLEY_NEIGHBOR_THRESHOLD) {
        try {
          const disc = await fetch(
            `/api/corenull/houses?action=discover&house_id=${houseId}`
          ).then((r) => r.json())
          const pendingIds = new Set(
            nbRows
              .filter((n: any) => n.status === 'pending' && n.house?.id)
              .map((n: any) => n.house.id as string)
          )
          const have = new Set(alley.map((a) => a.houseId))
          const need = Math.max(0, ALLEY_MAX_SLOTS - alley.length)
          const candidates = (disc.data || [])
            .filter((h: any) => h?.id && !have.has(h.id))
            .slice(0, need)

          const extras: NeighborChip[] = await Promise.all(
            candidates.map(async (h: any) => {
              const roomSlots = await loadHouseRoomSlots(h)
              return {
                neighborId: `discover:${h.id}`,
                houseId: h.id,
                title: h.title,
                langFlag: LANG_FLAG[h.primary_language] || '🌐',
                avatarUrl: h.avatar_url || null,
                coverUrl: h.yard_image_url || null,
                rooms: roomSlots,
                requestPending: pendingIds.has(h.id),
              }
            })
          )
          alley.push(...extras)
        } catch {
          /* discover 실패 시 이웃만 유지 */
        }
      }

      setAlleyNeighbors(alley)

      const myHouse = myHouses.data?.[0]
      if (myHouse) {
        setMyHouseId(myHouse.id)
        if (myHouse.id === houseId) {
          setRelation({ kind: 'self' })
        } else {
          const mine = await fetch(
            `/api/corenull/houses?action=neighbors&house_id=${myHouse.id}`
          ).then((res) => res.json())
          const match = (mine.data || []).find((n: any) => n.house?.id === houseId)
          if (!match) setRelation({ kind: 'none' })
          else if (match.status === 'accepted')
            setRelation({ kind: 'accepted', neighborId: match.id })
          else if (match.direction === 'outgoing')
            setRelation({ kind: 'pending_outgoing', neighborId: match.id })
          else setRelation({ kind: 'pending_incoming', neighborId: match.id })
        }
      }

      const visibleRooms = roomList.filter(isYardVisibleRoom)
      if (visibleRooms.length > 0) {
        const perRoom = await Promise.all(
          visibleRooms.map(async (rm: any) => {
            const res = await fetch(`/api/corenull/posts?room_id=${rm.id}`).then((r) => r.json())
            const latest = (res.data || [])[0]
            if (!latest) return null
            return {
              id: latest.id,
              content: latest.content,
              media: latest.meta?.media,
              created_at: latest.created_at,
              comment_count: latest.comment_count ?? 0,
              room_id: rm.id,
              view_meta: {
                house_name: h.house?.title,
                room_name: rm.room_name,
                status: roomStatusLabel(rm),
                stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
              },
            } as PostBlockData
          })
        )
        setPublicPosts(
          perRoom
            .filter((x): x is PostBlockData => !!x)
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        )
      } else {
        setPublicPosts([])
      }

      setLoading(false)
    })
  }, [houseId, initialData])

  useEffect(() => {
    if (!isOwner) return
    fetch('/api/corenull/opportunities')
      .then((r) => r.json())
      .then((d) => {
        const items = Array.isArray(d.data) ? d.data : []
        const mapped: DiscoveryItem[] = items.slice(0, 3).map((item: any) => ({
          id: item.id,
          label: OPPORTUNITY_LABEL[item.opportunity_type] || '발견',
          houseId: item.payload?.house_id || undefined,
          roomId: item.payload?.room_id || undefined,
        }))
        setDiscoveries(mapped)
      })
      .catch(() => {})
  }, [isOwner])

  const handleInvite = async () => {
    if (inviteLoading || !house) return
    setInviteLoading(true)
    const res = await fetch('/api/corenull/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ house_id: house.id, owner_key: ownerKey }),
    })
    const data = await res.json()
    if (data.data?.invite_token) {
      setInviteUrl(`https://corenull.vercel.app/invite/${data.data.invite_token}`)
      setShowShare(true)
    }
    setInviteLoading(false)
  }

  const handleNeighborRequest = async () => {
    if (relationActing || !myHouseId || !houseId) return
    setRelationActing(true)
    const res = await fetch('/api/corenull/houses?action=neighbor-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        house_a_id: myHouseId,
        owner_key: ownerKey,
        house_b_id: houseId,
      }),
    })
    const data = await res.json()
    if (data.data) {
      setRelation({ kind: 'pending_outgoing', neighborId: data.data.id })
    }
    setRelationActing(false)
  }

  const handleNeighborAccept = async () => {
    if (relationActing || relation.kind !== 'pending_incoming') return
    setRelationActing(true)
    const res = await fetch('/api/corenull/houses?action=neighbor-accept', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ neighbor_id: relation.neighborId, owner_key: ownerKey }),
    })
    const data = await res.json()
    if (data.data) {
      setRelation({ kind: 'accepted', neighborId: relation.neighborId })
    }
    setRelationActing(false)
  }

  /** 골목 광장 집 → 이웃 신청 (본인 마당, mode=recommend 일 때만 UI 노출) */
  const handleApplyNeighbor = async (targetHouseId: string) => {
    if (applyLoadingHouseId || !myHouseId || !ownerKey || !targetHouseId) return
    if (targetHouseId === myHouseId) return
    setApplyLoadingHouseId(targetHouseId)
    try {
      const res = await fetch('/api/corenull/houses?action=neighbor-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          house_a_id: myHouseId,
          owner_key: ownerKey,
          house_b_id: targetHouseId,
        }),
      })
      const data = await res.json()
      if (data.data) {
        let appliedTitle = '이웃 신청'
        setAlleyNeighbors((prev) => {
          const hit = prev.find((n) => n.houseId === targetHouseId)
          if (hit?.title) appliedTitle = hit.title
          return prev.map((n) =>
            n.houseId === targetHouseId ? { ...n, requestPending: true } : n
          )
        })
        setRelations((prev) => {
          if (prev.some((r) => r.houseId === targetHouseId)) return prev
          return [
            ...prev,
            {
              id: data.data.id,
              status: 'pending' as const,
              direction: 'outgoing' as const,
              title: appliedTitle,
              houseId: targetHouseId,
            },
          ]
        })
      }
    } catch {
      /* ignore */
    }
    setApplyLoadingHouseId(null)
  }

  const relationCta = (() => {
    if (isOwner) return undefined
    switch (relation.kind) {
      case 'none':
        return {
          label: relationActing ? '…' : '🏘️ 이웃 신청하기',
          onClick: handleNeighborRequest,
          disabled: relationActing || !myHouseId,
        }
      case 'pending_outgoing':
        return { label: '요청 보냄', onClick: () => {}, disabled: true }
      case 'pending_incoming':
        return {
          label: relationActing ? '…' : '🤝 이웃 요청 수락하기',
          onClick: handleNeighborAccept,
          disabled: relationActing,
        }
      case 'accepted':
        return { label: '🏘️ 이웃이에요', onClick: () => {}, disabled: true }
      default:
        return undefined
    }
  })()

  const getInterestState = (postId: string): 'none' | 'active' | 'ended' => {
    const b = bookmarks.find((bm: any) => bm.message_id === postId)
    if (!b) return 'none'
    return b.ended_at ? 'ended' : 'active'
  }

  const handleInterestClick = async (postId: string) => {
    if (interestLoadingId || !ownerKey) return
    setInterestLoadingId(postId)
    const existing = bookmarks.find((bm: any) => bm.message_id === postId)
    if (!existing) {
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner_key: ownerKey, message_id: postId }),
      })
      const data = await res.json()
      if (data.data) setBookmarks((prev: any[]) => [...prev, data.data])
    } else {
      const action = existing.ended_at ? 'resume' : 'end'
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: existing.id, owner_key: ownerKey, action }),
      })
      const data = await res.json()
      if (data.data) {
        setBookmarks((prev: any[]) => prev.map((bm) => (bm.id === existing.id ? data.data : bm)))
      }
    }
    setInterestLoadingId(null)
  }

  const langFlag = house?.primary_language ? LANG_FLAG[house.primary_language] || '🌐' : '🌐'

  return (
    <div>
      <TopBar
        logo={<CoreNullLogo size="sm" />}
        title={house?.title || '마당'}
        actions={[
          {
            key: 'my-yard',
            emoji: '🏠',
            label: '나의 마당',
            onClick: () => router.push('/yard'),
          },
          ...((relation.kind === 'self' || relation.kind === 'accepted')
            ? [{
                key: 'living',
                emoji: '🛋️',
                label: '거실',
                onClick: () => router.push(`/houses/${houseId}/living`),
              }]
            : []),
          ...(isOwner
            ? [{
                key: 'share',
                emoji: '🔗',
                label: '참여자 초대',
                onClick: handleInvite,
                disabled: inviteLoading,
              }]
            : []),
        ]}
      />

      <YardBlock
        loading={loading}
        visitorMode={isVisitor}
        background={houseHeroBackground(house, 'yard')}
        ring={buildHouseRingData({ createdAt: house?.created_at, roomCount: rooms.length, neighborCount })}
        avatar={
          houseAvatarUrl(house) ? (
            <img loading="lazy" decoding="async"
              src={houseAvatarUrl(house)!}
              alt=""
              style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <span style={{ fontSize: 20 }}>🏡</span>
          )
        }
        doorplate={{
          langFlag,
          title: house?.title || '',
          description: house?.description,
          since: house?.created_at ? formatSince(house.created_at) : undefined,
          roomCount: rooms.length,
          neighborCount,
          cta: relationCta,
        }}
        discoveries={isOwner ? discoveries : []}
        onDiscoveryDismiss={(id) => {
          setDiscoveries((prev) => prev.filter((d) => d.id !== id))
          fetch('/api/corenull/opportunities', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ opportunity_id: id }),
          }).catch(() => {})
        }}
        onDiscoveryClick={(d) => {
          if (d.roomId) router.push(`/rooms/${d.roomId}`)
          else if (d.houseId) router.push(`/houses/${d.houseId}/yard`)
        }}
        recommended={alleyNeighbors}
        onRecommendHouseClick={(hId) => router.push(`/houses/${hId}/yard`)}
        onAcceptedNeighborClick={(hId) => router.push(`/houses/${hId}/living`)}
        onApplyNeighbor={isOwner ? handleApplyNeighbor : undefined}
        applyLoadingHouseId={applyLoadingHouseId}
        relations={relations}
        publicPosts={publicPosts}
        myPosts={isOwner ? publicPosts : []}
        onPostClick={(postId, roomId) => {
          if (roomId) router.push(`/rooms/${roomId}`)
          else router.push(`/posts/${postId}`)
        }}
        onCommentClick={(postId) => router.push(`/posts/${postId}`)}
        showInterest
        getInterestState={getInterestState}
        interestLoadingId={interestLoadingId}
        onInterestClick={handleInterestClick}
        enableInlineComment
        ownerKey={ownerKey}
        onInterestGoLibrary={() => router.push('/me/library?tab=saved')}
      />

      {showShare && inviteUrl && (
        <ShareModal
          url={inviteUrl}
          title={`${house?.title || '우리 집'} 초대`}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  )
}
