'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { getOwnerKey } from '@/lib/ownerKey'
import { getDeviceId } from '@/lib/deviceId'
import TopBar from '@/components/blocks/TopBar'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import ShareModal from '@/components/corenull/ShareModal'
import RoomSettingsModal from '@/components/corenull/RoomSettingsModal'
import InlineHeroImageControls from '@/components/corenull/InlineHeroImageControls'
import PostBlock, { PostBlockData } from '@/components/blocks/PostBlock'
import MyContentBlock from '@/components/blocks/MyContentBlock'

type Room = {
  id: string
  room_name: string
  visibility: 'public' | 'invite' | 'private'
  seed_mode: boolean
  bloom_date: string | null
  slug: string | null
  house_id: string
  created_at: string
  cover_image_url?: string | null
  cover_image_position?: { x?: number; y?: number; scale?: number } | null
}

type House = {
  id: string
  title: string
  primary_language: string
  owner_key: string
}

type Post = {
  id: string
  content: string
  type: string
  created_at: string
  owner_key: string
  meta?: { media?: any; archived?: boolean; deleted?: boolean; pinned?: boolean }
  comment_count?: number
}

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

function getCountdown(bloomDate: string | null) {
  if (!bloomDate) return null
  const end = new Date(bloomDate)
  const now = new Date()
  const diff = end.getTime() - now.getTime()
  if (diff <= 0) return { bloomed: true, label: '🍎 열매가 열렸어요' }
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
  return { bloomed: false, label: `개화까지 ${days}일` }
}

export default function RoomClient({ initialData }: { initialData?: any } = {}) {
  const params = useParams()
  const roomId = params?.id as string
  const router = useRouter()

  const [room, setRoom] = useState<Room | null>(initialData?.room || null)
  const [house, setHouse] = useState<House | null>(initialData?.house || null)
  const isVisiblePost = (p: any) =>
    !p.meta?.deleted &&
    (p.type === 'post'
      ? !p.meta?.archived
      : p.type === 'fruit' && p.meta?.place === 'yard' && !p.harvested_at)
  const [posts, setPosts] = useState<Post[]>((initialData?.posts || []).filter(isVisiblePost))
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState<string | null>(null)
  const [isMember, setIsMember] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [ownerKey, setOwnerKey] = useState('')
  const [viewMode, setViewMode] = useState<'list' | 'block'>('list')
  /** 방 단위 열매 (1 Room · 1 Fruit). 글마다가 아니라 개화 배너에서 다룸 */
  const [fruit, setFruit] = useState<any | null>(null)
  const [fruitLoading, setFruitLoading] = useState(false)
  const [placed, setPlaced] = useState<string | null>(null)

  useEffect(() => {
      try {
        const saved = localStorage.getItem('corenull_room_view')
        if (saved === 'list' || saved === 'block') setViewMode(saved)
      } catch (e) {
        console.error('[RoomClient] failed to read room view from localStorage:', e)
      }
    }, [])

  const setViewModePersist = (mode: 'list' | 'block') => {
      setViewMode(mode)
      try { localStorage.setItem('corenull_room_view', mode) } catch (e) {
        console.error('[RoomClient] failed to persist room view to localStorage:', e)
      }
    }

  const isOwner = house?.owner_key === ownerKey
  const canWrite = isOwner || isMember
  const countdown = room?.seed_mode || placed ? getCountdown(room?.bloom_date ?? null) : null
  const isHarvested = !!(fruit?.harvested_at)

  const handleMakeFruit = async () => {
    if (!room || !ownerKey || fruitLoading || fruit) return
    setFruitLoading(true)
    try {
      const res = await fetch('/api/corenull/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_id: room.id,
          owner_key: ownerKey,
          type: 'fruit',
          content: room.room_name || '열매',
          meta: { source: 'room', room_id: room.id },
        }),
      })
      const data = await res.json()
      if (data.data) setFruit(data.data)
    } catch { /* ignore */ }
    setFruitLoading(false)
  }

  const handlePlace = async (place: 'yard' | 'study') => {
    if (!room || !ownerKey || fruitLoading) return
    setFruitLoading(true)
    try {
      const res = await fetch('/api/corenull/seed-pages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'place', room_id: room.id, owner_key: ownerKey, place }),
      })
      const data = await res.json()
      if (data.data) {
        setFruit(data.data.fruit)
        setPlaced(place)
        setPosts((prev) => {
          const rest = prev.filter((p: any) => p.id !== data.data.fruit.id)
          return place === 'yard' ? [data.data.fruit, ...rest] : rest
        })
        setRoom((r) => (r ? { ...r, seed_mode: false } : r))
      }
    } catch { /* ignore */ }
    setFruitLoading(false)
  }

  const handleHarvest = async () => {
    if (!fruit || !ownerKey || fruitLoading || isHarvested) return
    setFruitLoading(true)
    try {
      const res = await fetch('/api/corenull/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: fruit.id, owner_key: ownerKey, action: 'harvest' }),
      })
      const data = await res.json()
      if (data.data) setFruit(data.data)
    } catch { /* ignore */ }
    setFruitLoading(false)
  }

  const fetchRoom = useCallback(async (ownerKey: string) => {
    setLoading(true)
    setError(null)
    try {
      const rRes = await fetch(`/api/corenull/rooms?room_id=${roomId}&owner_key=${ownerKey}`)
      const rData = await rRes.json()
      if (rData._error || !rData.room) {
        setError(rData._error === 'ACCESS_DENIED' ? '이 방을 볼 수 없어요' : (rData._error || '방을 찾을 수 없어요'))
        setLoading(false)
        return
      }
      setRoom(rData.room)
      let houseData = rData.house || null
      if (!houseData?.owner_key && rData.room.house_id) {
        try {
          const hRes = await fetch(`/api/corenull/houses?house_id=${rData.room.house_id}`).then((r) => r.json())
          houseData = hRes.house || hRes.data || houseData
        } catch { /* ignore */ }
      }
      setHouse(houseData)

      if (rData.room.house_id) {
        const deviceId = getDeviceId()
        if (ownerKey) {
          const mRes = await fetch(
            `/api/corenull/members?house_id=${rData.room.house_id}&device_id=${encodeURIComponent(deviceId || ownerKey)}&owner_key=${encodeURIComponent(ownerKey)}&room_id=${roomId}`
          )
          const mData = await mRes.json()
          const members = mData.data || []
          setIsMember(members.some((m: any) => m.owner_key === ownerKey || m.device_id === deviceId))
        }
      }

      const pRes = await fetch(`/api/corenull/posts?room_id=${roomId}&owner_key=${ownerKey}`)
      const pData = await pRes.json()
      const all = pData.data || []
      setPosts(all.filter(isVisiblePost))
      // 방 단위 열매 1개 (가장 최근 fruit)
      const fruits = all.filter((p: any) => p.type === 'fruit' && !p.meta?.deleted)
      fruits.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setFruit(fruits[0] || null)
    } catch (e) {
      setError('불러오지 못했어요')
    }
    setLoading(false)
  }, [roomId])

  useEffect(() => {
    if (!roomId) return

    // 서버에서 미리 전달된 데이터가 있으면 즉시 사용 (API 호출 제거)
    if (initialData?.room) {
      setRoom(initialData.room)
      setHouse(initialData.house || null)
      setPosts((initialData.posts || []).filter(isVisiblePost))
      setLoading(false)

      // 멤버십 검증 (기존 API와 동일한 권한 조건)
      if (initialData.members && initialData.owner_key) {
        const ownerKey = getOwnerKey()
        setOwnerKey(ownerKey)
        const members = initialData.members || []
        setIsMember(members.some((m: any) => m.owner_key === ownerKey || m.device_id === getDeviceId()))
      } else {
        const ownerKey = getOwnerKey()
        setOwnerKey(ownerKey)
      }
      return
    }

    // 폴백: 기존 API 호출 방식
    const ownerKey = getOwnerKey()
    setOwnerKey(ownerKey)
    fetchRoom(ownerKey)
  }, [roomId, fetchRoom, initialData])

if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh', gap: '12px' }}>
        <div style={{ fontSize: 28 }}>📖</div>
        <div style={{ color: '#9A8470', fontSize: 14 }}>불러오는 중…</div>
      </div>
    )
  }

  if (error || !room) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 16px' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🔒</div>
        <p style={{ color: '#9A8470', marginBottom: 16 }}>{error || '방을 찾을 수 없어요'}</p>
        <button style={btnSecondary} onClick={() => router.push('/yard')}>마당으로</button>
      </div>
    )
  }

  return (
    <div>
      {/* 탑메뉴 — 방 이름은 히어로 아래 메타로 이동 */}
      <TopBar
        logo={<CoreNullLogo size="sm" />}
        title=""
        shareUrl={typeof window !== 'undefined' ? window.location.href : undefined}
      />

      {/* 배경 히어로 = 탑바에 밀착 (중간 메타 제거) */}
      <div
        className="bleed-full"
        style={{
          height: 200,
          width: '100vw',
          marginLeft: 'calc(50% - 50vw)',
          marginTop: 0,
          position: 'relative',
          overflow: 'hidden',
          isolation: 'isolate',
          backgroundImage: room.cover_image_url
            ? `url(${room.cover_image_url})`
            : 'linear-gradient(135deg, #4A5240 0%, #7A8C6E 55%, #C8D5B9 100%)',
          backgroundSize: room.cover_image_url
            ? (room.cover_image_position?.scale && room.cover_image_position.scale !== 1
                ? `${room.cover_image_position.scale * 100}%`
                : 'cover')
            : 'cover',
          backgroundPosition: room.cover_image_url
            ? `${room.cover_image_position?.x ?? 50}% ${room.cover_image_position?.y ?? 50}%`
            : 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(15,25,20,0.05) 0%, rgba(15,25,20,0.35) 100%)',
            pointerEvents: 'none',
          }}
        />
        {isOwner && house && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto', position: 'absolute', inset: 0 }}>
              <InlineHeroImageControls
                houseId={house.id}
                roomId={room.id}
                ownerKey={ownerKey}
                view="room"
                imageUrl={room.cover_image_url}
                position={room.cover_image_position}
                onSaved={(next) => {
                  setRoom((r) =>
                    r
                      ? {
                          ...r,
                          cover_image_url: (next as any).cover_image_url ?? r.cover_image_url,
                          cover_image_position: (next as any).cover_image_position ?? r.cover_image_position,
                        }
                      : r,
                  )
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 히어로 아래: 집이름 · 방이름 · 글쓰기 */}
      <div style={metaStrip}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          {house && (
            <button type="button" style={metaHouseBtn} onClick={() => router.push(`/houses/${house.id}/living`)}>
              🏡 {house.title}
            </button>
          )}
          {house?.primary_language && (
            <span style={{ fontSize: 11, color: '#9A8470' }}>{LANG_FLAG[house.primary_language] || ''}</span>
          )}
          <span style={metaRoomName}>{room.room_name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {canWrite && (
            <Link href={`/write?room_id=${roomId}`} style={writeBtnStyle}>글쓰기</Link>
          )}
          <button type="button" style={iconBtn} onClick={() => setShowShare(true)} aria-label="공유">🔗</button>
          {isOwner && (
            <button type="button" style={iconBtn} onClick={() => setShowSettings(true)} aria-label="설정">⚙️</button>
          )}
        </div>
      </div>

      {house && !isOwner && (
        <div style={exploreBanner}>
          <div style={exploreCopy}>
            <strong style={exploreTitle}>CoreNull 거실 둘러보기</strong>
            <span style={exploreHint}>초대방 밖의 공간과 샘플 이야기도 경험해 보세요.</span>
          </div>
          <Link href="/living" style={exploreLink}>둘러보기 <span aria-hidden="true">→</span></Link>
        </div>
      )}
      {/* 그 밑: 씨드 날짜 · 개화 시 오른쪽 열매 버튼 (방 단위 1 Fruit) */}
      {countdown && (
        <div style={{
          ...countdownBanner,
          borderColor: countdown.bloomed ? 'rgba(74,124,63,0.3)' : 'rgba(193,127,60,0.3)',
          background: countdown.bloomed ? 'rgba(74,124,63,0.08)' : '#fef3e2',
          color: countdown.bloomed ? '#4A7C3F' : '#C17F3C',
        }}>
          <div style={countdownLeft}>
            <span>{countdown.bloomed ? '🌸' : '🌱'}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ wordBreak: 'keep-all' }}>{countdown.label}</span>
              {room.bloom_date && (
                <span style={{ fontSize: 11, color: '#9A8470', fontWeight: 500, wordBreak: 'keep-all' }}>
                  {new Date(room.bloom_date).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              )}
            </div>
          </div>
          {countdown.bloomed && isOwner && (
            <div style={countdownRight}>
              {placed ? (
                <span style={harvestedBadge}>
                  {placed === 'yard' ? '🏡 마당에 열매글로 남았어요' : '📚 서재로 보냈어요'}
                </span>
              ) : (
                <>
                  <button type="button" style={fruitBtn} disabled={fruitLoading}
                    onClick={() => handlePlace('yard')}>
                    {fruitLoading ? '…' : '🏡 마당에 두기'}
                  </button>
                  <button type="button" style={harvestBtn} disabled={fruitLoading}
                    onClick={() => handlePlace('study')}>
                    {fruitLoading ? '…' : '📚 서재로 보내기'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <main style={{ padding: viewMode === 'block' ? '8px 0 16px' : '16px' }}>
        {posts.length > 0 && (
          <div style={viewToggleRow}>
            <span style={viewToggleLabel}>보기</span>
            <div style={viewToggleGroup}>
              <button
                type="button"
                style={{ ...viewToggleBtn, ...(viewMode === 'list' ? viewToggleBtnActive : {}) }}
                onClick={() => setViewModePersist('list')}
              >
                리스트
              </button>
              <button
                type="button"
                style={{ ...viewToggleBtn, ...(viewMode === 'block' ? viewToggleBtnActive : {}) }}
                onClick={() => setViewModePersist('block')}
              >
                블록
              </button>
            </div>
          </div>
        )}

        {posts.length === 0 ? (
          <EmptyState isOwner={canWrite} roomId={roomId} />
        ) : viewMode === 'block' ? (
          <MyContentBlock
            title=""
            layout="brick"
            posts={posts.map((post) => ({
              id: post.id,
              content: post.content || '',
              media: (post.meta?.media as any) || undefined,
              created_at: post.created_at,
              comment_count: (post as any).comment_count ?? 0,
              room_id: roomId,
              pinned: !!post.meta?.pinned,
              view_meta: {
                house_name: house?.title,
                room_name: room.room_name,
              },
            }))}
            emptyLabel="아직 이야기가 없어요"
            onPostClick={(id) => router.push(`/posts/${id}`)}
            enableInlineComment
            ownerKey={ownerKey}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {posts.map((post) => (
              <PostBlock
                key={post.id}
                post={{
                  id: post.id,
                  content: post.content || '',
                  media: (post.meta?.media as any) || undefined,
                  created_at: post.created_at,
                  comment_count: (post as any).comment_count ?? 0,
                  room_id: roomId,
                  pinned: !!post.meta?.pinned,
                }}
                onClick={() => router.push(`/posts/${post.id}`)}
                enableInlineComment
                ownerKey={ownerKey}
              />
            ))}
          </div>
        )}
      </main>

      {showShare && (
        <ShareModal
          onClose={() => setShowShare(false)}
          url={typeof window !== 'undefined' ? window.location.href : ''}
          title={room.room_name}
        />
      )}

      {showSettings && room && house && (
        <RoomSettingsModal
          roomId={room.id}
          houseId={house.id}
          roomName={room.room_name}
          visibility={room.visibility}
          seedMode={!!room.seed_mode}
          ownerKey={ownerKey}
          isOwner={isOwner}
          coverImageUrl={room.cover_image_url}
          onClose={() => setShowSettings(false)}
          onUpdate={(u) => {
            setRoom((r) => r ? {
              ...r,
              room_name: u.room_name,
              visibility: u.visibility,
              seed_mode: u.seed_mode ?? r.seed_mode,
              cover_image_url: u.cover_image_url !== undefined ? u.cover_image_url : r.cover_image_url,
            } : r)
          }}
        />
      )}
    </div>
  )
}

function EmptyState({ isOwner, roomId }: { isOwner: boolean; roomId: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 16px', color: '#9A8470' }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>📝</div>
      <p style={{ fontSize: 14, marginBottom: 16 }}>아직 이야기가 없어요</p>
      {isOwner && (
        <Link href={`/write?room_id=${roomId}`} style={writeBtnStyle}>첫 글 쓰기</Link>
      )}
    </div>
  )
}

const exploreBanner: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
  flexWrap: 'wrap', margin: '12px 16px 4px', padding: '12px 14px',
  border: '1px solid rgba(193,127,60,0.2)', borderRadius: 14,
  background: 'linear-gradient(110deg, #FFF9EF, #FEFCF8)',
}
const exploreCopy: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0,
}
const exploreTitle: React.CSSProperties = {
  color: '#2C1810', fontSize: 13, fontWeight: 600,
}
const exploreHint: React.CSSProperties = {
  color: '#9A8470', fontSize: 11, lineHeight: 1.4,
}
const exploreLink: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
  flexShrink: 0, padding: '8px 12px', borderRadius: 10,
  background: '#2C1810', color: '#FEFCF8', textDecoration: 'none',
  fontSize: 12, fontWeight: 600,
}
const metaStrip: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  padding: '12px 16px', gap: 10,
  borderBottom: '1px solid rgba(92,61,46,0.08)', background: '#FEFCF8',
}
const metaRoomName: React.CSSProperties = {
  fontSize: 15, fontWeight: 600, color: '#2C1810',
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  minWidth: 0,
}
const metaHouseBtn: React.CSSProperties = {
  border: 'none', background: 'transparent', cursor: 'pointer',
  fontSize: 13, color: '#5C3D2E', fontWeight: 500, padding: 0,
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160, flexShrink: 0,
}
const iconBtn: React.CSSProperties = {
  width: 36, height: 36, borderRadius: 10, border: '1px solid rgba(92,61,46,0.12)',
  background: '#FEFCF8', cursor: 'pointer', fontSize: 16,
}
const writeBtnStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  padding: '8px 14px', borderRadius: 10, background: '#2C1810', color: '#FEFCF8',
  fontSize: 13, fontWeight: 600, textDecoration: 'none', border: 'none', cursor: 'pointer',
}
const btnSecondary: React.CSSProperties = {
  padding: '10px 18px', borderRadius: 10, border: '1px solid rgba(92,61,46,0.2)',
  background: '#FEFCF8', color: '#5C3D2E', cursor: 'pointer', fontSize: 13,
}
const countdownBanner: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 10,
  margin: '10px 16px 4px', padding: '12px 14px', borderRadius: 12, border: '1px solid',
  background: '#fef3e2', color: '#C17F3C', fontWeight: 600,
}
const countdownLeft: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, width: '100%',
}
// 자리 선택 버튼 줄 — 오른쪽 연필 FAB(56px + 여백 16px)와 겹치지 않게 자리 비움
const countdownRight: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8, width: '100%',
  paddingRight: 72, boxSizing: 'border-box',
}
const fruitBtn: React.CSSProperties = {
  flex: 1, minWidth: 0,
  border: 'none', borderRadius: 999, padding: '10px 8px',
  background: '#2C1810', color: '#FEFCF8', fontSize: 12, fontWeight: 700,
  cursor: 'pointer', whiteSpace: 'nowrap',
}
const harvestBtn: React.CSSProperties = {
  flex: 1, minWidth: 0,
  border: '1px solid rgba(74,124,63,0.35)', borderRadius: 999, padding: '10px 8px',
  background: '#FEFCF8', color: '#4A7C3F', fontSize: 12, fontWeight: 700,
  cursor: 'pointer', whiteSpace: 'nowrap',
}
const harvestedBadge: React.CSSProperties = {
  alignSelf: 'flex-start', wordBreak: 'keep-all',
  fontSize: 12, fontWeight: 700, color: '#4A7C3F',
  background: 'rgba(74,124,63,0.12)', border: '1px solid rgba(74,124,63,0.25)',
  borderRadius: 999, padding: '6px 12px',
}

const viewToggleRow: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
  gap: 8, marginBottom: 12,
}
const viewToggleLabel: React.CSSProperties = { fontSize: 12, color: '#9A8470', marginRight: 4 }
const viewToggleGroup: React.CSSProperties = {
  display: 'inline-flex', borderRadius: 10, border: '1px solid rgba(92,61,46,0.12)', overflow: 'hidden',
}
const viewToggleBtn: React.CSSProperties = {
  border: 'none', background: '#FEFCF8', color: '#9A8470', fontSize: 12,
  padding: '6px 12px', cursor: 'pointer',
}
const viewToggleBtnActive: React.CSSProperties = {
  background: '#2C1810', color: '#FEFCF8',
}
