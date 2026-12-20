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
  // 벽돌은 방 단위가 아니라 최근 공개 게시물 단위 (posts?scope=plaza)
  const [plazaPosts, setPlazaPosts] = useState<any[]>([])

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
        const postsResult = await fetch('/api/corenull/posts?scope=plaza&limit=100')
          .then((r) => r.json())
          .catch(() => ({ data: [] }))
        setPlazaPosts(postsResult.data || [])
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
      // 벽돌 게시물: 내 집·이미 이웃인 집은 서버에서 제외하고 최근순 100개까지.
      // 캐러셀 방 로딩과 병렬로 받아 체감 지연을 늘리지 않는다.
      const excludeIds = [myHouse.id, ...acceptedHouseIds].join(',')
      const plazaPostsPromise = fetch(
        `/api/corenull/posts?scope=plaza&limit=100&exclude_house_ids=${encodeURIComponent(excludeIds)}`,
      )
        .then((r) => r.json())
        .catch(() => ({ data: [] }))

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
      const postsResult = await plazaPostsPromise
      // 서버 제외가 실패했거나 옛 응답이어도 정책(내 집·이웃 제외)은 여기서 다시 지킨다.
      setPlazaPosts(
        (postsResult.data || []).filter(
          (p: any) => p.house_id && p.house_id !== myHouse.id && !acceptedHouseIds.has(p.house_id),
        ),
      )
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
      plazaPosts.find((p: any) => p.house_id === targetHouseId)?.house?.title ||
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
  // 벽돌 카드 = 최근 공개 게시물 하나하나. 한 방에 글이 여러 개면 각각 카드가 된다.
  const publicPosts: (PostBlockData & { realImageUrls: string[] })[] = plazaPosts.map(
    (p: any, index: number) => {
      const media = Array.isArray(p.meta?.media) ? p.meta.media.filter((m: any) => m?.url) : []
      const realImageUrls = media.filter((m: any) => m.type === 'image').map((m: any) => m.url)
      const thumbnail =
        realImageUrls[0] ||
        p.room?.cover_image_url ||
        `/alley/corridor-${String((index % 5) + 1).padStart(2, '0')}.jpg`
      const text = (p.content || '').trim()
      return {
        id: p.id,
        content:
          text ||
          (media.some((m: any) => m.type === 'video')
            ? '영상을 남겼습니다'
            : media.length > 0
              ? '사진을 남겼습니다'
              : `${p.room?.room_name || '공개방'}을 둘러보세요.`),
        media: media.length > 0 ? media : [{ type: 'image' as const, url: thumbnail }],
        created_at: p.created_at,
        comment_count: p.comment_count ?? 0,
        room_id: p.room_id,
        house_id: p.house_id,
        view_meta: {
          house_name: p.house?.title,
          room_name: p.room?.room_name,
          status: p.room ? roomStatusLabel(p.room) : '공개',
        },
        realImageUrls,
      }
    },
  )
  const samplePosts = sample.myPosts.map((post) => ({ ...post, room_id: undefined }))
  const displayNeighbors = recommended.length > 0 ? recommended : sample.recommended
  // 중복 제거는 캐러셀에 실제로 표시된 방(집당 처음 2개)의 최신글까지만.
  // 불러만 오고 보여준 적 없는 나머지 방 글은 벽돌에 남긴다.
  // 같은 게시물뿐 아니라 같은 사진을 쓴 다른 글도 벽돌에서 뺀다.
  const discoveredPosts = displayNeighbors.flatMap((n) =>
    (n.rooms || []).slice(0, 2).map((r) => r.latestPost).filter(Boolean),
  ) as PostBlockData[]
  const discoveredPostIds = new Set(discoveredPosts.map((post) => post.id))
  const discoveredImageUrls = new Set(
    discoveredPosts.flatMap((post) =>
      (post.media || []).filter((m) => m.type === 'image').map((m) => m.url),
    ),
  )
  const brickRealPosts = publicPosts.filter(
    (post) =>
      !discoveredPostIds.has(post.id) &&
      !post.realImageUrls.some((url) => discoveredImageUrls.has(url)),
  )
  // 공개 글이 아예 없을 때만 예시 글로 벽돌을 채운다 (기존 동작).
  // 글이 전부 캐러셀 최신글과 겹치면 중복 제거로 벽돌이 비어 광장이
  // 텅 빈 것처럼 보이므로, 그때는 겹치는 글이라도 벽돌에 보여준다.
  const brickPosts: PostBlockData[] =
    brickRealPosts.length > 0 ? brickRealPosts : publicPosts.length > 0 ? publicPosts : samplePosts
  const showBrick = brickPosts.length > 0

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
