'use client'

// 광장 = 비이웃 발견·신청 + 공개방 둘러보기 (관계 관리는 마당)
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getOwnerKey } from '@/lib/ownerKey'
import TopBar from '@/components/blocks/TopBar'
import HeroBlock from '@/components/blocks/HeroBlock'
import MyContentBlock from '@/components/blocks/MyContentBlock'
import NeighborContentBlock, { NeighborChip, NeighborRoomSlot } from '@/components/blocks/NeighborContentBlock'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import { PostBlockData } from '@/components/blocks/PostBlock'
import { createYardSampleView } from '@/lib/livingSamples'
import { buildHouseRingData } from '@/lib/houseRings'

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

function isYardVisibleRoom(rm: any) {
  return rm.visibility === 'public' || rm.visibility === 'invite'
}

function roomStatusLabel(rm: any): string {
  const parts: string[] = []
  if (rm.visibility === 'public') parts.push('공개')
  else if (rm.visibility === 'invite') parts.push('이웃공개')
  else if (rm.visibility === 'private') parts.push('비공개')
  if (rm.seed_mode || rm.room_type === 'seed') parts.push('씨드')
  return parts.filter((v, i, a) => a.indexOf(v) === i).join(' · ') || '방'
}

async function loadHouseRoomSlots(h: any): Promise<NeighborRoomSlot[]> {
  try {
    const rd = await fetch(`/api/corenull/rooms?house_id=${h.id}`).then((r) => r.json())
    const list = (rd.data || []).filter(isYardVisibleRoom).slice(0, 6)
    return Promise.all(
      list.map(async (rm: any) => {
        const pd = await fetch(`/api/corenull/posts?room_id=${rm.id}`).then((r) => r.json())
        const latest = (pd.data || []).find((post: any) => post.type !== 'comment') || (pd.data || [])[0]
        return {
          roomId: rm.id,
          roomName: rm.room_name,
          latestPost: latest
            ? ({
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
              } as PostBlockData)
            : null,
        }
      }),
    )
  } catch {
    return []
  }
}

export default function PlazaPage() {
  const router = useRouter()
  const [ownerKey, setOwnerKey] = useState('')
  const [house, setHouse] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [recommended, setRecommended] = useState<NeighborChip[]>([])
  const [applyLoadingHouseId, setApplyLoadingHouseId] = useState<string | null>(null)
  const [applyFeedback, setApplyFeedback] = useState<{ ok: boolean; message: string } | null>(null)
  const [pendingHouseIds, setPendingHouseIds] = useState<string[]>([])
  const [publicRooms, setPublicRooms] = useState<any[]>([])

  const loadAll = useCallback(async (key: string) => {
    setLoading(true)
    try {
      const [houseResult, plazaResult] = await Promise.all([
        key
          ? fetch(`/api/corenull/houses?owner_key=${encodeURIComponent(key)}`).then((r) => r.json())
          : Promise.resolve({ data: [] }),
        fetch('/api/corenull/rooms?scope=plaza&limit=60').then((r) => r.json()),
      ])
      const myHouse = houseResult.data?.[0] || null
      setHouse(myHouse)
      const sample = createYardSampleView(key || 'plaza-visitor')

      if (!myHouse) {
        setPublicRooms(plazaResult.data || [])
        setRecommended(sample.recommended)
        setLoading(false)
        return
      }

      const [nb, disc] = await Promise.all([
        fetch(`/api/corenull/houses?action=neighbors&house_id=${myHouse.id}`).then((r) => r.json()),
        fetch(`/api/corenull/houses?action=discover&house_id=${myHouse.id}`).then((r) => r.json()),
      ])
      const nbRows = nb.data || []
      // 내가 신청한 집(pending outgoing)은 discover에서 제외되므로,
      // 광장에서는 "신청중"으로 남도록 여기서 다시 합친다.
      const pendingOutgoing = nbRows.filter(
        (n: any) => n.status === 'pending' && n.direction === 'outgoing' && n.house,
      )
      const pendingTargetIds = new Set<string>(pendingOutgoing.map((n: any) => n.house.id))
      setPendingHouseIds([...pendingTargetIds])
      const acceptedHouseIds = new Set(
        nbRows.filter((n: any) => n.status === 'accepted' && n.house).map((n: any) => n.house.id),
      )
      const visibleRooms = [...(plazaResult.data || [])]
        .filter((rm: any) => rm.house_id && rm.house_id !== myHouse.id && !acceptedHouseIds.has(rm.house_id))
        .sort((a: any, b: any) => {
          const at = a.latest_message?.created_at ? new Date(a.latest_message.created_at).getTime() : 0
          const bt = b.latest_message?.created_at ? new Date(b.latest_message.created_at).getTime() : 0
          return bt - at
        })
      setPublicRooms(visibleRooms)

      // 불 켜진 집이 먼저 보이도록 최근 공개 활동 순으로 정렬한다.
      // 활동 신호는 이미 받아온 공개방 최신글 시각을 재사용한다.
      const activityByHouse = new Map<string, number>()
      for (const rm of plazaResult.data || []) {
        const t = rm.latest_message?.created_at ? new Date(rm.latest_message.created_at).getTime() : 0
        if (rm.house_id && t > (activityByHouse.get(rm.house_id) || 0)) activityByHouse.set(rm.house_id, t)
      }
      const discHouses = [...(disc.data || [])]
        .sort((a: any, b: any) => {
          const diff = (activityByHouse.get(b.id) || 0) - (activityByHouse.get(a.id) || 0)
          if (diff !== 0) return diff
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        })
        .slice(0, 8)
      const toChip = async (h: any, index: number): Promise<NeighborChip> => {
        const rooms = await loadHouseRoomSlots(h)
        return {
          neighborId: `plaza-${h.id}`,
          houseId: h.id,
          title: h.title,
          langFlag: LANG_FLAG[h.primary_language] || '🌐',
          avatarUrl: h.avatar_url || null,
          // 진짜 집 커버를 쓰고, 없을 때만 공용 사진으로 대신한다.
          coverUrl: h.yard_image_url || `/alley/alley-${String((index % 5) + 1).padStart(2, '0')}.jpg`,
          rooms,
          requestPending: pendingTargetIds.has(h.id),
          // 나이테는 마당과 같은 기준(집 나이·방 수·이웃 수)으로 계산한다.
          ring: buildHouseRingData({
            createdAt: h.created_at,
            roomCount: typeof h.room_count === 'number' ? h.room_count : rooms.length,
            neighborCount: typeof h.neighbor_count === 'number' ? h.neighbor_count : 0,
          }),
        }
      }
      const rec: NeighborChip[] = await Promise.all(discHouses.map(toChip))
      const recIds = new Set(rec.map((c) => c.houseId))
      const pendingChips = await Promise.all(
        pendingOutgoing
          .map((n: any) => n.house)
          .filter((h: any) => !recIds.has(h.id))
          .map((h: any, i: number) => toChip(h, rec.length + i)),
      )
      const merged = [...rec, ...pendingChips]
      setRecommended(merged.length > 0 ? merged : sample.recommended)
    } catch {
      setLoading(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const key = getOwnerKey() || ''
    setOwnerKey(key)
    loadAll(key)
  }, [loadAll])

  const handleApplyNeighbor = async (targetHouseId: string) => {
    if (!house || !ownerKey || applyLoadingHouseId) return
    const targetTitle =
      recommended.find((c) => c.houseId === targetHouseId)?.title ||
      publicRooms.find((rm: any) => rm.house_id === targetHouseId)?.corenull_houses?.title ||
      '이웃'
    setApplyLoadingHouseId(targetHouseId)
    setApplyFeedback(null)
    const markPending = () => {
      setRecommended((prev) => prev.map((item) =>
        item.houseId === targetHouseId ? { ...item, requestPending: true } : item,
      ))
      setPendingHouseIds((prev) => (prev.includes(targetHouseId) ? prev : [...prev, targetHouseId]))
    }
    try {
      const res = await fetch('/api/corenull/houses?action=neighbor-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ house_a_id: house.id, owner_key: ownerKey, house_b_id: targetHouseId }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.data) {
        // 새로고침 없이 그 자리에서 "신청중"으로 남긴다 (위치 유지).
        markPending()
        setApplyFeedback({ ok: true, message: `🤝 ${targetTitle} 집에 이웃 신청을 보냈어요. 수락하면 이웃이 돼요.` })
      } else if (data._error === 'already_requested_or_neighbors') {
        markPending()
        setApplyFeedback({ ok: true, message: `${targetTitle} 집은 이미 신청했거나 이웃인 집이에요.` })
      } else {
        setApplyFeedback({ ok: false, message: '신청에 실패했어요. 잠시 뒤 다시 시도해 주세요.' })
      }
    } catch {
      setApplyFeedback({ ok: false, message: '신청에 실패했어요. 연결을 확인하고 다시 시도해 주세요.' })
    } finally {
      setApplyLoadingHouseId(null)
    }
  }

  const sample = createYardSampleView(ownerKey || 'plaza-visitor')
  const publicPosts: PostBlockData[] = publicRooms.map((rm: any, index: number) => {
    const thumbnail = rm.latest_message?.image_url
      || rm.cover_image_url
      || `/alley/corridor-${String((index % 5) + 1).padStart(2, '0')}.jpg`
    return {
    id: `plaza-room-${rm.id}`,
    content: rm.latest_message?.text || `${rm.room_name || '공개방'}을 둘러보세요.`,
    media: [{ type: 'image', url: thumbnail }],
    created_at: rm.latest_message?.created_at || rm.created_at,
    comment_count: 0,
    room_id: rm.id,
    house_id: rm.house_id,
    view_meta: {
      house_name: rm.corenull_houses?.title,
      room_name: rm.room_name,
      status: roomStatusLabel(rm),
    },
  }
  })
  const samplePosts = sample.myPosts.map((post) => ({ ...post, room_id: undefined }))
  const hasPublicImages = publicPosts.some((post) => (post.media?.length || 0) > 0)
  // 공개 글에 사진이 없으면 텍스트 공개 글은 유지하고 마당의 이미지 샘플을 함께 보여준다.
  const displayPosts = hasPublicImages ? publicPosts : [...samplePosts, ...publicPosts]
  const displayNeighbors = recommended.length > 0 ? recommended : sample.recommended
  // 캐러셀에서 이미 발견한 방의 최신글은 아래 벽돌에서 빼서 같은 사진이 두 번 나오지 않게 한다.
  // 벽돌은 "광장에 모인 글"로 역할을 분리한다 (거실과 같은 방식).
  const discoveredRoomIds = new Set(
    displayNeighbors.flatMap((n) => (n.rooms || []).filter((r) => r.latestPost).map((r) => r.roomId)),
  )
  const brickPosts = displayPosts.filter((post) => !post.room_id || !discoveredRoomIds.has(post.room_id))
  const showBrick = brickPosts.length > 0 || displayPosts.length === 0

  return (
    <div>
      <TopBar logo={<CoreNullLogo size="sm" />} title="광장" />
      {loading ? (
        <div style={styles.loading}>🏛️</div>
      ) : (
        <>
          <HeroBlock
            background={{
              imageUrl: '/alley/alley-05.jpeg',
              gradient: 'linear-gradient(135deg, #6D5A47 0%, #A7835E 52%, #D8C4A8 100%)',
            }}
            ring={{ rings: [
              { index: 0, weight: 0.55 },
              { index: 1, weight: 0.38 },
              { index: 2, weight: 0.22 },
            ] }}
            avatar={<span style={{ fontSize: 42 }}>🏛️</span>}
            doorplate={{ title: '광장', description: '열려 있는 방과 이웃의 이야기를 둘러보세요' }}
            heroControls={displayNeighbors.length > 0 ? (
              <button
                type="button"
                title="무작위로 둘러보기"
                aria-label="무작위로 둘러보기"
                onClick={() => {
                  const target = displayNeighbors[Math.floor(Math.random() * displayNeighbors.length)]
                  if (target.houseId?.startsWith('yard-sample-house-')) router.push('/living')
                  else if (target.houseId) router.push(`/houses/${target.houseId}/yard`)
                }}
                style={styles.randomDoor}
              >🚪</button>
            ) : undefined}
          />
          {applyFeedback && (
            <div
              role="status"
              style={{
                ...styles.applyFeedback,
                ...(applyFeedback.ok ? styles.applyFeedbackOk : styles.applyFeedbackError),
              }}
            >
              <span>{applyFeedback.message}</span>
              <button
                type="button"
                aria-label="알림 닫기"
                onClick={() => setApplyFeedback(null)}
                style={styles.applyFeedbackClose}
              >✕</button>
            </div>
          )}
          <NeighborContentBlock
            tier="public"
            mode="recommend"
            neighbors={displayNeighbors}
            showNeighborSelector
            onNeighborClick={(houseId) => houseId.startsWith('yard-sample-house-')
              ? router.push('/living')
              : router.push(`/houses/${houseId}/yard`)}
            onPostClick={(postId, roomId) => {
              if (roomId) router.push(`/rooms/${roomId}`)
              else router.push(`/posts/${postId}`)
            }}
            onApplyNeighbor={house ? handleApplyNeighbor : undefined}
            applyLoadingHouseId={applyLoadingHouseId}
          />
          {showBrick && (
          <MyContentBlock
            title="광장에 모인 글"
            layout="brick"
            posts={brickPosts}
            onPostClick={(postId, roomId) => {
              if (roomId) router.push(`/rooms/${roomId}`)
              else if (postId.startsWith('sample-') || postId.startsWith('yard-sample-')) router.push('/living')
              else router.push(`/posts/${postId}`)
            }}
            emptyLabel="아직 둘러볼 공개방이 없어요"
            onApplyNeighbor={house ? handleApplyNeighbor : undefined}
            applyLoadingHouseId={applyLoadingHouseId}
            pendingHouseIds={pendingHouseIds}
          />
          )}
        </>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  loading: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', fontSize: 40 },
  applyFeedback: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    margin: '12px 16px 0', padding: '12px 16px', borderRadius: 14, fontSize: 14,
  },
  applyFeedbackOk: { background: '#EEF4E6', color: '#33512B', border: '1px solid #C9DCB4' },
  applyFeedbackError: { background: '#FBEAEA', color: '#7A2E2E', border: '1px solid #EFC3C3' },
  applyFeedbackClose: {
    border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 14, color: 'inherit', flexShrink: 0,
  },
  randomDoor: {
    width: 38, height: 38, borderRadius: '50%', border: '1px solid rgba(254,252,248,0.65)',
    background: 'rgba(28,18,8,0.42)', color: '#FEFCF8', fontSize: 18, cursor: 'pointer',
    backdropFilter: 'blur(6px)',
  },
}
