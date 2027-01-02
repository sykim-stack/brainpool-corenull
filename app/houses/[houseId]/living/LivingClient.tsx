'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { getOwnerKey } from '@/lib/ownerKey'
import TopBar from '@/components/blocks/TopBar'
import LivingBlock from '@/components/blocks/LivingBlock'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import { PostBlockData } from '@/components/blocks/PostBlock'
import { NeighborChip, NeighborRoomSlot } from '@/components/blocks/NeighborContentBlock'
import { buildHouseRingData } from '@/lib/houseRings'
import { houseHeroBackground, houseAvatarUrl } from '@/lib/houseImages'
import { corridorRoomMeta, sortRoomsByCreated } from '@/lib/livingCorridor'
import { acceptedNeighborCount } from '@/lib/houseNeighbors'
import { setActiveHouseId } from '@/lib/activeHouse'
import YardHouseHandles from '@/components/corenull/YardHouseHandles'
import { DiscoveryItem } from '@/components/blocks/DiscoveryBlock'
import { SeedRoomInfo } from '@/components/blocks/SeedGrowthBlock'
import { fetchDiscoveries, dismissDiscovery } from '@/lib/discoveries'
import { mapSeedRooms } from '@/lib/seedRooms'

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

type RelationState =
  | { kind: 'self' }
  | { kind: 'none' }
  | { kind: 'accepted'; neighborId: string }
  | { kind: 'pending_outgoing'; neighborId: string }
  | { kind: 'pending_incoming'; neighborId: string }

function roomStatusLabel(rm: any): string {
  const parts: string[] = []
  if (rm.visibility === 'public') parts.push('공개')
  else if (rm.visibility === 'invite') parts.push('이웃공개')
  else if (rm.visibility === 'private') parts.push('비공개')
  if (rm.seed_mode || rm.room_type === 'seed') parts.push('씨드')
  return parts.filter((v, i, a) => a.indexOf(v) === i).join(' · ') || '방'
}


function formatSince(iso?: string) {
  if (!iso) return undefined
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 부터`
}

type BookmarkRow = {
  id: string
  message_id: string | null
  room_id?: string | null
  ended_at: string | null
}

interface LivingClientProps {
  initialData: {
    ownerKey: string
    house: any | null
    relation: any
    corridor: any[]
    roomViews: any[]
    roomCount: number
    totalRoomCount?: number
    neighborCount?: number
    myHouses?: any[]
    seedRooms?: SeedRoomInfo[]
    bookmarks: any[]
    canEnterLiving: boolean
    isOwner: boolean
  } | null
}

export default function LivingClient({ initialData }: LivingClientProps) {
  const { houseId } = useParams<{ houseId: string }>()
  const router = useRouter()

  const [ownerKey, setOwnerKey] = useState(initialData?.ownerKey || '')
  const [house, setHouse] = useState<any>(initialData?.house || null)
  const [relation, setRelation] = useState<RelationState>(initialData?.relation || { kind: 'none' })
  const [corridor, setCorridor] = useState<NeighborChip[]>(initialData?.corridor || [])
  const [roomViews, setRoomViews] = useState<PostBlockData[]>(initialData?.roomViews || [])
  const [roomCount, setRoomCount] = useState(initialData?.roomCount || 0)
  const [totalRoomCount, setTotalRoomCount] = useState(initialData?.totalRoomCount ?? initialData?.roomCount ?? 0)
  const [neighborCount, setNeighborCount] = useState(initialData?.neighborCount || 0)
  const [myHouses, setMyHouses] = useState<any[]>(initialData?.myHouses || [])
  const [loading, setLoading] = useState(!initialData)
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>(initialData?.bookmarks || [])
  const [interestLoadingId, setInterestLoadingId] = useState<string | null>(null)
  const [seedRooms, setSeedRooms] = useState<SeedRoomInfo[]>(initialData?.seedRooms || [])
  const [discoveries, setDiscoveries] = useState<DiscoveryItem[]>([])

  const canEnterLiving = initialData?.canEnterLiving ?? (relation.kind === 'self' || relation.kind === 'accepted')
  const isOwner = initialData?.isOwner ?? (relation.kind === 'self')

  // 발견 층: 내 거실일 때만 마당과 같은 Opportunity를 본다 (이웃 거실 제외).
  // 조회는 프록시 경유 로그인리스 owner_key 경로 그대로, 닫으면 소비된다.
  const discoveriesFetchedRef = useRef(false)
  useEffect(() => {
    if (!isOwner || discoveriesFetchedRef.current) return
    discoveriesFetchedRef.current = true
    fetchDiscoveries().then(setDiscoveries)
  }, [isOwner])

  const handleDiscoveryDismiss = useCallback((id: string) => {
    setDiscoveries((prev) => prev.filter((d) => d.id !== id))
    dismissDiscovery(id)
  }, [])

  // 서버 데이터가 없을 때 클라이언트 폴백: 기존 fetch 로직 실행
  useEffect(() => {
    if (initialData) return
    const key = getOwnerKey()
    setOwnerKey(key || '')
    if (!houseId) {
      setLoading(false)
      return
    }

    ;(async () => {
      setLoading(true)
      try {
        const [hRes, rRes, bRes, myHousesRes] = await Promise.all([
          fetch(`/api/corenull/houses?house_id=${houseId}`).then((r) => r.json()),
          fetch(`/api/corenull/rooms?house_id=${houseId}`).then((r) => r.json()),
          key
            ? fetch(`/api/corenull/bookmarks?owner_key=${key}`).then((r) => r.json())
            : Promise.resolve({ data: [] }),
          key
            ? fetch(`/api/corenull/houses?owner_key=${key}`).then((r) => r.json())
            : Promise.resolve({ data: [] }),
        ])

        const h = hRes.house || null
        setHouse(h)
        setBookmarks(bRes.data || [])

        const myHouseList = myHousesRes.data || (myHousesRes.house ? [myHousesRes.house] : [])
        setMyHouses(
          myHouseList.map((mh: any) => ({
            id: mh.id,
            title: mh.title,
            primary_language: mh.primary_language,
          }))
        )
        const myHouse = myHousesRes.house || myHousesRes.data?.[0]
        let rel: RelationState = { kind: 'none' }
        if (myHouse && h) {
          if (myHouse.id === houseId) {
            rel = { kind: 'self' }
          } else {
            const mine = await fetch(
              `/api/corenull/houses?action=neighbors&house_id=${myHouse.id}`
            ).then((r) => r.json())
            const match = (mine.data || []).find((n: any) => n.house?.id === houseId)
            if (!match) rel = { kind: 'none' }
            else if (match.status === 'accepted')
              rel = { kind: 'accepted', neighborId: match.id }
            else if (match.direction === 'outgoing')
              rel = { kind: 'pending_outgoing', neighborId: match.id }
            else rel = { kind: 'pending_incoming', neighborId: match.id }
          }
        }
        setRelation(rel)

        const allowed = rel.kind === 'self' || rel.kind === 'accepted'
        if (!allowed || !h) {
          setCorridor([])
          setRoomViews([])
          setLoading(false)
          return
        }

        const roomList = rRes.data || []
        setTotalRoomCount(roomList.length)
        // 씨앗 성장은 내 거실만 (이웃 거실 제외)
        setSeedRooms(rel.kind === 'self' ? mapSeedRooms(roomList) : [])
        // 나이테·문패 이웃 수: 마당과 같은 기준(수락 이웃 수)
        const nbRes = await fetch(
          `/api/corenull/houses?action=neighbors&house_id=${houseId}`
        ).then((r) => r.json()).catch(() => ({ data: [] }))
        setNeighborCount(acceptedNeighborCount(nbRes.data || []))
        const list = sortRoomsByCreated(
          rel.kind === 'self'
            ? roomList
            : roomList.filter(
                (rm: any) => rm.visibility === 'public' || rm.visibility === 'invite'
              )
        )
        setRoomCount(list.length)

        const slots = await Promise.all(
          list.map(async (rm: any) => {
            const pd = await fetch(`/api/corenull/posts?room_id=${rm.id}`).then((r) => r.json())
            const allPosts = (pd.data || [])
              .filter((p: any) => p.type !== 'comment')
              .sort(
                (a: any, b: any) =>
                  new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )
            const roomPosts = allPosts.slice(0, 20)
            const latest = roomPosts[0]
            return {
              roomId: rm.id,
              roomName: rm.room_name,
              ...corridorRoomMeta(rm, {
                postCount: allPosts.length,
                commentCount: allPosts.reduce(
                  (sum: number, post: any) => sum + (post.meta?.comment_count ?? post.comment_count ?? 0),
                  0
                ),
                lastActivityAt: latest?.created_at || null,
                latestPostMedia: latest?.meta?.media,
              }),
              posts: roomPosts.map((post: any) => ({
                id: post.id,
                content: post.content,
                media: post.meta?.media,
                created_at: post.created_at,
                comment_count: post.comment_count ?? 0,
                room_id: rm.id,
                view_meta: {
                  house_name: h.title,
                  room_name: rm.room_name,
                  status: roomStatusLabel(rm),
                  stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                  relation: rel.kind === 'self' ? '나' : '이웃',
                },
              })),
              latestPost: latest
                ? {
                    id: latest.id,
                    content: latest.content,
                    media: latest.meta?.media,
                    created_at: latest.created_at,
                    comment_count: latest.comment_count ?? 0,
                    room_id: rm.id,
                    view_meta: {
                      house_name: h.title,
                      room_name: rm.room_name,
                      status: roomStatusLabel(rm),
                      stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                      relation: rel.kind === 'self' ? '나' : '이웃',
                    },
                  }
                : null,
            }
          })
        )

        setCorridor([
          {
            neighborId: `living-${h.id}`,
            houseId: h.id,
            title: h.title,
            langFlag: LANG_FLAG[h.primary_language] || '🏡',
            avatarUrl: h.avatar_url || null,
            coverUrl: h.living_image_url || null,
            rooms: slots,
          },
        ])

        const views = slots
          .flatMap((s: any) => s.posts)
          .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        setRoomViews(views)
      } finally {
        setLoading(false)
      }
    })()
  }, [houseId, initialData])

  const getInterestState = (postId: string): 'none' | 'active' | 'ended' => {
    const bm = bookmarks.find((b) => b.message_id === postId)
    if (!bm) return 'none'
    return bm.ended_at ? 'ended' : 'active'
  }

  const handleInterestClick = async (postId: string) => {
    if (!ownerKey) return
    setInterestLoadingId(postId)
    const existing = bookmarks.find((b) => b.message_id === postId)
    if (!existing) {
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner_key: ownerKey, message_id: postId }),
      })
      const data = await res.json()
      if (data.data) setBookmarks((prev) => [...prev, data.data])
    } else {
      const action = existing.ended_at ? 'resume' : 'end'
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: existing.id, owner_key: ownerKey, action }),
      })
      const data = await res.json()
      if (data.data) {
        setBookmarks((prev) => prev.map((bm) => (bm.id === existing.id ? data.data : bm)))
      }
    }
    setInterestLoadingId(null)
  }

  const langFlag = house?.primary_language ? LANG_FLAG[house.primary_language] || '🌐' : '🌐'

  if (!loading && !canEnterLiving) {
    return (
      <div>
        <TopBar
          logo={<CoreNullLogo size="sm" />}
          title="거실"
          actions={[
            {
              key: 'yard',
              emoji: '🌿',
              label: '마당',
              onClick: () => router.push(`/houses/${houseId}/yard`),
            },
          ]}
        />
        <div style={gateStyles.box}>
          <div style={gateStyles.emoji}>🛋️</div>
          <p style={gateStyles.title}>이웃만 거실에 들어올 수 있어요</p>
          <p style={gateStyles.desc}>
            {relation.kind === 'pending_outgoing'
              ? '이웃 신청 중이에요. 수락되면 거실을 볼 수 있어요.'
              : relation.kind === 'pending_incoming'
                ? '상대가 신청한 이웃이에요. 마당에서 수락해 주세요.'
                : '마당에서 이웃이 된 뒤에 거실을 볼 수 있어요.'}
          </p>
          <button
            type="button"
            style={gateStyles.btn}
            onClick={() => router.push(`/houses/${houseId}/yard`)}
          >
            마당으로 가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <TopBar
        logo={<CoreNullLogo size="sm" />}
        title={isOwner ? '거실' : house?.title ? `${house.title} 거실` : '거실'}
        actions={[
          {
            key: 'yard',
            emoji: '🌿',
            label: '마당',
            onClick: () => router.push(`/houses/${houseId}/yard`),
          },
        ]}
      />

      <LivingBlock
        loading={loading}
        background={houseHeroBackground(house, 'living')}
        ring={buildHouseRingData({ createdAt: house?.created_at, roomCount: totalRoomCount, neighborCount })}
        avatar={
          houseAvatarUrl(house) ? (
            <img loading="lazy" decoding="async"
              src={houseAvatarUrl(house)!}
              alt=""
              style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <span style={{ fontSize: 28 }}>🏡</span>
          )
        }
        doorplate={{
          langFlag,
          title: house?.title || '',
          description: house?.description,
          since: formatSince(house?.created_at),
          roomCount: totalRoomCount,
          neighborCount,
          cta: isOwner
            ? {
                label: '+ 방 만들기',
                onClick: () => router.push('/write?new_room=1'),
              }
            : undefined,
        }}
        doorplateHandles={
          isOwner && house ? (
            <YardHouseHandles
              houses={(myHouses.length ? myHouses : [house]).map((h: any) => ({
                id: h.id,
                title: h.title,
                langFlag: LANG_FLAG[h.primary_language] || '🏡',
              }))}
              activeHouseId={house.id}
              onSwitch={(id) => {
                setActiveHouseId(id)
                window.location.href = `/houses/${id}/living`
              }}
              onCreate={() => router.push('/houses/create')}
            />
          ) : undefined
        }
        discoveries={isOwner ? discoveries : []}
        onDiscoveryDismiss={handleDiscoveryDismiss}
        onDiscoveryClick={(d) => {
          if (d.roomId) router.push(`/rooms/${d.roomId}`)
          else if (d.houseId) router.push(`/houses/${d.houseId}/yard`)
        }}
        seedRooms={isOwner ? seedRooms : []}
        onSeedRoomClick={(roomId) => router.push(`/rooms/${roomId}`)}
        corridor={corridor}
        onCorridorHouseClick={() => router.push(`/houses/${houseId}/yard`)}
        onCorridorRoomClick={(roomId) =>
          isOwner ? router.push(`/write?room_id=${roomId}`) : router.push(`/rooms/${roomId}`)
        }
        corridorQuietCtaLabel={isOwner ? '이 방에 첫 글 쓰기' : '방 들어가기'}
        latestEmptyLabel="아직 조용한 거실이에요"
        latestEmptySubLabel={
          isOwner
            ? '복도 방에 첫 글을 쓰면 여기에 모여요'
            : '이웃이 첫 이야기를 남기면 여기에 켜져요'
        }
        roomViews={roomViews}
        onPostClick={(postId, roomId) =>
          roomId ? router.push(`/rooms/${roomId}`) : router.push(`/posts/${postId}`)
        }
        onCommentClick={(postId) => router.push(`/posts/${postId}`)}
        showInterest
        getInterestState={getInterestState}
        interestLoadingId={interestLoadingId}
        onInterestClick={handleInterestClick}
        onInterestGoLibrary={() => router.push('/me/library?tab=saved')}
        enableInlineComment
        ownerKey={ownerKey}
      />
    </div>
  )
}

const gateStyles: Record<string, React.CSSProperties> = {
  box: {
    margin: '48px 24px',
    padding: '32px 20px',
    textAlign: 'center',
    background: '#FEFCF8',
    borderRadius: 16,
    border: '1px solid rgba(92,61,46,0.12)',
  },
  emoji: { fontSize: 36, marginBottom: 12 },
  title: { fontSize: 16, fontWeight: 600, color: '#2C1810', margin: '0 0 8px' },
  desc: { fontSize: 13, color: '#9A8470', margin: '0 0 20px', lineHeight: 1.6 },
  btn: {
    border: 'none',
    background: '#2C1810',
    color: '#FEFCF8',
    padding: '10px 18px',
    borderRadius: 12,
    fontSize: 13,
    cursor: 'pointer',
  },
}
