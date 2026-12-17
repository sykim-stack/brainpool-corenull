'use client'

import { useEffect, useRef, useState } from 'react'
import PostBlock, { PostBlockData } from '@/components/blocks/PostBlock'
import RingBlock, { RingData } from './RingBlock'
import { roomCorridorCoverUrlForRoom } from '@/lib/corridorImages'
import { latestPostImageUrl } from '@/lib/livingCorridor'
import { buildHouseRingData } from '@/lib/houseRings'
import { seedGrowth } from './SeedGrowthBlock'

export interface NeighborRoomSlot {
  roomId: string
  roomName: string
  coverUrl?: string | null
  latestPost?: PostBlockData | null
  /** 거실 복도 방 신호 (lib/livingCorridor corridorRoomMeta) */
  visibility?: string | null
  isSeed?: boolean
  roomCreatedAt?: string | null
  bloomDate?: string | null
  postCount?: number
  commentCount?: number
  /** 화면 전용 예시 방 — 실제 방처럼 보이지 않게 '예시' 표식을 붙인다 */
  isSample?: boolean
  /** 최신 글/댓글 중 더 최근 시각. 등불 밝기 기준 */
  lastActivityAt?: string | null
}

export interface NeighborChip {
  neighborId: string
  houseId: string
  title: string
  langFlag?: string
  avatarUrl?: string | null
  coverUrl?: string | null
  rooms?: NeighborRoomSlot[]
  requestPending?: boolean
  ring?: RingData | null
  /** 화면 전용 예시 집 (복도·골목) */
  isSample?: boolean
}

export interface NeighborContentBlockProps {
  tier: 'public' | 'invite'
  mode?: 'recommend' | 'neighbor'
  neighbors: NeighborChip[]
  onNeighborClick: (houseId: string) => void
  showNeighborSelector?: boolean
  onPostClick?: (postId: string, roomId?: string) => void
  /** 거실 복도에서 조용한 방(글 없음) 커버/CTA 클릭 — 방 입장 또는 글쓰기 */
  onRoomClick?: (roomId: string) => void
  quietRoomCtaLabel?: string
  onApplyNeighbor?: (houseId: string) => void
  applyLoadingHouseId?: string | null
  roomsPerPage?: 1 | 2
  emptyLabel?: string
  emptyCtaLabel?: string
  onEmptyCta?: () => void
  /** 거실 전용: 방 이름 · 썸네일 · Ring 없이 복도 이미지만 */
  showRoomThumbnails?: boolean
  /** 거실 복도 전용: 방 전환 시 글 영역 페이드 (골목은 기존 슬라이드만) */
  roomChangeFade?: boolean
}

const TIER_LABEL: Record<string, string> = { public: '골목', invite: '복도' }
const COVER_GRADIENT: Record<string, string> = {
  public: 'linear-gradient(135deg, #4A5240 0%, #7A8C6E 60%, #C8D5B9 100%)',
  invite: 'linear-gradient(135deg, #5C4A35 0%, #8A6F52 60%, #D8C4A8 100%)',
}



/** 창문 불 단계: 공개방 최신 글 시각 기준.
 *  bright = 3일 이내(최근 활동), warm = 14일 이내, dim = 60일 이내,
 *  dark = 그 이상이거나 글 없음(빈집·더미집은 어둡게 물러난다) */
export type WindowLightLevel = 'bright' | 'warm' | 'dim' | 'dark'
export function windowLightLevel(neighbor: NeighborChip | null | undefined): WindowLightLevel {
  let latest = 0
  for (const room of neighbor?.rooms || []) {
    const t = room.latestPost?.created_at ? new Date(room.latestPost.created_at).getTime() : 0
    if (t > latest) latest = t
  }
  if (!latest) return 'dark'
  const days = (Date.now() - latest) / 86400000
  if (days <= 3) return 'bright'
  if (days <= 14) return 'warm'
  if (days <= 60) return 'dim'
  return 'dark'
}

/** 방 등불 단계: 창문 불의 실내판. 방 최근 활동(글/댓글) 기준, 경계는 창문 불과 동일. */
export function roomLightLevel(room: NeighborRoomSlot | null | undefined): WindowLightLevel {
  const iso = room?.lastActivityAt || room?.latestPost?.created_at
  const t = iso ? new Date(iso).getTime() : 0
  if (!t || !Number.isFinite(t)) return 'dark'
  const days = (Date.now() - t) / 86400000
  if (days <= 3) return 'bright'
  if (days <= 14) return 'warm'
  if (days <= 60) return 'dim'
  return 'dark'
}

const LIGHT_LABEL: Record<WindowLightLevel, string> = {
  bright: '최근에 불이 켜진 방',
  warm: '따뜻한 불이 남은 방',
  dim: '희미한 불이 남은 방',
  dark: '아직 조용한 방',
}

/** 방 커버: 슬롯 커버(최신 글 이미지/방 고유 이미지) > 최신 글 이미지 > 방 id 고정 공용 이미지 */
function resolveRoomCover(room: NeighborRoomSlot): string {
  return (
    room.coverUrl ||
    latestPostImageUrl(room.latestPost?.media) ||
    roomCorridorCoverUrlForRoom(room.roomId)
  )
}

function visibilityLabel(room: NeighborRoomSlot): string | null {
  if (room.visibility === 'public') return '공개'
  if (room.visibility === 'invite') return '이웃공개'
  if (room.visibility === 'private') return '비공개'
  return null
}

function seedStageLabel(room: NeighborRoomSlot): string | null {
  if (!room.isSeed) return null
  const { stage } = seedGrowth({
    id: room.roomId,
    bloomDate: room.bloomDate,
    createdAt: room.roomCreatedAt,
  })
  if (stage === 'flower') return '🌸 꽃'
  if (stage === 'sprout') return '🌿 새싹'
  return '🌱 씨앗'
}

function activityLabel(room: NeighborRoomSlot): string {
  const iso = room.lastActivityAt || room.latestPost?.created_at
  const t = iso ? new Date(iso).getTime() : 0
  if (!t || !Number.isFinite(t)) return '아직 조용한 방'
  const days = Math.floor((Date.now() - t) / 86400000)
  if (days <= 0) return '오늘 활동'
  if (days === 1) return '어제 활동'
  if (days <= 60) return `${days}일 전 활동`
  return '오래 조용해요'
}

/** 복도 활성 방 메타 칩: 공개 범위 · 씨앗 단계 · 글/댓글 수 · 최근 활동.
 *  예시 방은 실제 신호(공개·글 수·활동) 대신 '예시'만 보여준다. */
function roomMetaChips(room: NeighborRoomSlot): string[] {
  if (room.isSample) return ['예시']
  const chips: string[] = []
  const vis = visibilityLabel(room)
  if (vis) chips.push(vis)
  const seed = seedStageLabel(room)
  if (seed) chips.push(seed)
  if (typeof room.postCount === 'number' || typeof room.commentCount === 'number') {
    chips.push(`글 ${room.postCount ?? 0} · 댓글 ${room.commentCount ?? 0}`)
  }
  chips.push(activityLabel(room))
  return chips
}

/** 높이: CSS --cn-alley-frame (모바일 280 / PC 400) */
const ALLEY_FRAME_HEIGHT = 'var(--cn-alley-frame)'

export default function NeighborContentBlock({
  tier,
  mode = 'neighbor',
  neighbors,
  onNeighborClick,
  showNeighborSelector = false,
  onPostClick,
  onRoomClick,
  quietRoomCtaLabel,
  onApplyNeighbor,
  applyLoadingHouseId = null,
  roomsPerPage = 2,
  emptyLabel,
  emptyCtaLabel,
  onEmptyCta,
  showRoomThumbnails = false,
  roomChangeFade = false,
}: NeighborContentBlockProps) {
  const [neighborIdx, setNeighborIdx] = useState(0)
  const [roomIdx, setRoomIdx] = useState(0)
  // 첫 진입에는 섹션 stagger만, 방을 바꾼 뒤부터 글 영역 페이드를 켠다
  const [roomChanged, setRoomChanged] = useState(false)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  // 스와이프로 골목을 넘긴 직후 따라오는 click이 집 이동으로 오작동하지 않게 막는다
  const swipeSuppressUntilRef = useRef(0)

  useEffect(() => {
    if (neighborIdx >= neighbors.length) setNeighborIdx(Math.max(0, neighbors.length - 1))
  }, [neighbors.length, neighborIdx])

  const current = neighbors[neighborIdx] || null
  const rooms = current?.rooms || []
  const step = roomsPerPage === 1 ? 1 : 2

  useEffect(() => {
    setRoomIdx(0)
  }, [neighborIdx, current?.neighborId, current?.houseId])

  useEffect(() => {
    if (roomIdx >= rooms.length) setRoomIdx(Math.max(0, rooms.length - 1))
  }, [rooms.length, roomIdx])

  const roomPageCount = Math.max(1, Math.ceil(rooms.length / step) || 1)
  const roomPage = Math.min(Math.floor(roomIdx / step), roomPageCount - 1)
  const roomA = rooms[roomPage * step]

  const navigateRooms = neighbors.length <= 1 && rooms.length > step


  const goNeighbor = (dir: -1 | 1) => {
    if (neighbors.length <= 1) return
    setNeighborIdx((i) => (i + dir + neighbors.length) % neighbors.length)
  }

  const goRoom = (dir: -1 | 1) => {
    if (rooms.length <= step) return
    if (roomChangeFade) setRoomChanged(true)
    setRoomIdx((i) => {
      const page = Math.floor(i / step)
      const next = (page + dir + roomPageCount) % roomPageCount
      return next * step
    })
  }

  const go = (dir: -1 | 1) => {
    if (navigateRooms) goRoom(dir)
    else goNeighbor(dir)
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX === null) return
    const delta = (event.changedTouches[0]?.clientX || touchStartX) - touchStartX
    setTouchStartX(null)
    if (Math.abs(delta) > 40) {
      swipeSuppressUntilRef.current = Date.now() + 400
      go(delta < 0 ? 1 : -1)
    }
  }

  const title =
    mode === 'recommend'
      ? tier === 'public'
        ? '골목 · 발견'
        : '복도 · 발견'
      : TIER_LABEL[tier] || '이웃'

  const emptyText =
    emptyLabel ||
    (mode === 'recommend'
      ? '아직 발견할 집이 없어요'
      : tier === 'invite'
        ? '아직 방이 없어요'
        : '이 집의 이웃이 아직 없어요')

  const showArrows = navigateRooms || neighbors.length > 1
  const countLabel = navigateRooms
    ? `${roomPage + 1}/${roomPageCount}`
    : neighbors.length > 0
      ? `${neighborIdx + 1}/${neighbors.length}`
      : null

  const isLivingCorridor = showRoomThumbnails || tier === 'invite'


  const renderAlleyRow = (
    slideNeighbor: NeighborChip | null,
    slideRooms: NeighborRoomSlot[],
    slideRoomPage: number,
    isActive: boolean,
  ) => {
    const current = slideNeighbor
    const rooms = slideRooms
    const postA = rooms[slideRoomPage * step]?.latestPost || null
    const postB = step === 2 ? rooms[slideRoomPage * step + 1]?.latestPost || null : null
    const roomA = rooms[slideRoomPage * step]
    const roomB = step === 2 ? rooms[slideRoomPage * step + 1] : undefined
    const activeRoomIndex = slideRoomPage * step
    const resolvedCoverUrl =
      tier === 'invite' && rooms.length > 0 && rooms[activeRoomIndex]
        ? resolveRoomCover(rooms[activeRoomIndex])
        : current?.coverUrl || null
    const lightLevel = windowLightLevel(current)
    const roomLight = roomA ? roomLightLevel(roomA) : 'dark'
    const handleCoverClick = () => {
      if (Date.now() < swipeSuppressUntilRef.current) return
      if (isLivingCorridor && roomA?.roomId && postA && onPostClick) {
        onPostClick(postA.id, roomA.roomId)
      } else if (isLivingCorridor && roomA?.roomId && onRoomClick) {
        // 조용한 방: 죽은 클릭 대신 방 입장/글쓰기로 연결
        onRoomClick(roomA.roomId)
      } else if (current) {
        onNeighborClick(current.houseId)
      }
    }
    const coverLabel = isLivingCorridor
      ? roomA
        ? postA
          ? `${roomA.roomName} 방 글 보기`
          : `${roomA.roomName} 방 ${quietRoomCtaLabel || '들어가기'}`
        : '방 글 보기'
      : current
        ? `${current.title} 집 골목으로 이동`
        : '이웃집으로 이동'
    return (
        <div
          className="cn-alley-row"
          data-posts={(postA || !postB ? 1 : 0) + (postB ? 1 : 0)}
          onTouchStart={(event) => setTouchStartX(event.touches[0]?.clientX ?? null)}
          onTouchEnd={handleTouchEnd}
        >
          <div style={styles.col1}>
            <div
              style={{
                ...styles.cover,
                background: resolvedCoverUrl
                  ? `center/cover no-repeat url(${resolvedCoverUrl})`
                  : COVER_GRADIENT[tier],
              }}
            >
              <button
                type="button"
                className="cn-cover-visit"
                style={styles.coverVisit}
                aria-label={coverLabel}
                tabIndex={isActive ? 0 : -1}
                onClick={handleCoverClick}
              />
              <div style={isLivingCorridor ? styles.corridorShade : styles.coverShade} />
              {isLivingCorridor && roomA && (
                <>
                  {roomLight === 'dark' && <div className="cn-house-dark" />}
                  {roomLight === 'dim' && <div className="cn-house-dim" />}
                  <div
                    className="cn-room-lantern"
                    data-level={roomLight}
                    title={LIGHT_LABEL[roomLight]}
                    aria-hidden="true"
                  />
                </>
              )}
              {!isLivingCorridor && (
                <>
                  {lightLevel === 'dark' && <div className="cn-house-dark" />}
                  {lightLevel === 'dim' && <div className="cn-house-dim" />}
                  <div className="cn-window-light" data-level={lightLevel} aria-hidden="true" />
                </>
              )}
              {!isLivingCorridor && (
                <div style={styles.profileCenter}>
                  <RingBlock
                    data={current?.ring || buildHouseRingData({ roomCount: current?.rooms?.length ?? 0 })}
                    size={128}
                    centerContent={
                      current?.avatarUrl ? (
                        <img src={current.avatarUrl} alt="" style={styles.avatarImg} />
                      ) : (
                        <span style={{ fontSize: 28 }}>{current?.langFlag || '🏡'}</span>
                      )
                    }
                  />
                  <div style={styles.profileName}>{current?.title}</div>
                </div>
              )}

              {mode === 'recommend' && onApplyNeighbor && current && (
                <button
                  type="button"
                  style={{
                    ...styles.applyBtnInCover,
                    opacity: current.requestPending || applyLoadingHouseId === current.houseId ? 0.55 : 1,
                  }}
                  disabled={!!current.requestPending || applyLoadingHouseId === current.houseId}
                  onClick={(e) => {
                    e.stopPropagation()
                    onApplyNeighbor(current.houseId)
                  }}
                >
                  {current.requestPending
                    ? '신청중'
                    : applyLoadingHouseId === current.houseId
                      ? '…'
                      : '신청'}
                </button>
              )}

              {isLivingCorridor && rooms.length > 0 && (
                <div
                  style={styles.roomThumbnailsOnCover}
                  aria-label="방 선택"
                  onClick={(e) => e.stopPropagation()}
                >
                  {rooms.map((room, index) => {
                    const image = resolveRoomCover(room)
                      const selected = index === activeRoomIndex
                      const thumbLight = roomLightLevel(room)
                    return (
                      <button
                        key={room.roomId}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${room.isSample ? '예시 ' : ''}${room.roomName} 선택 · ${LIGHT_LABEL[thumbLight]}`}
                        title={`${room.roomName} · ${roomMetaChips(room).join(' · ')}`}
                        style={{
                          ...styles.roomThumbnailOnCover,
                          ...(selected ? styles.roomThumbnailOnCoverActive : {}),
                        }}
                        onClick={() => {
                          if (roomChangeFade && index !== activeRoomIndex) setRoomChanged(true)
                          setRoomIdx(index)
                        }}
                      >
                        <img src={image} alt="" style={styles.roomThumbnailImage} />
                          <span
                            className="cn-room-lantern-dot"
                            data-level={thumbLight}
                            aria-hidden="true"
                          />
                        <span
                          style={{
                            ...styles.roomThumbnailNameOnCover,
                            ...(selected ? styles.roomThumbnailNameActive : {}),
                          }}
                        >
                          {room.isSample ? `예시 · ${room.roomName}` : room.roomName}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {(postA || !postB) && (
            <div style={styles.colPost}>
              <div
                style={styles.postFrame}
                className={
                  roomChangeFade && roomChanged && isActive
                    ? 'cn-corridor-post-fade'
                    : undefined
                }
              >
                {roomA && !isLivingCorridor && (
                  <div style={styles.roomTagOverlay}>{roomA.roomName}</div>
                )}
                {postA ? (
                  <PostBlock
                    post={postA}
                    variant="gallery"
                    showViewMeta={false}
                    showComments={false}
                    onClick={() => onPostClick?.(postA.id, roomA?.roomId)}
                  />
                ) : (
                  <div className="cn-quiet-house">
                    <div className="cn-quiet-house-houses" aria-hidden="true">
                      <span className="cn-empty-house" />
                      <span className="cn-empty-house cn-empty-house-tall" />
                      <span className="cn-empty-house" />
                    </div>
                    <div className="cn-quiet-house-window" aria-hidden="true" />
                    <div style={styles.quietHouseText}>
                      {isLivingCorridor ? '아직 조용한 방이에요' : '아직 조용한 집이에요'}
                    </div>
                    <div style={styles.quietHouseSub}>
                      {isLivingCorridor
                        ? '이 방에는 아직 글이 없어요'
                        : '공개방에 아직 글이 없어요. 이웃 신청을 하면 새 소식을 만날 수 있어요'}
                    </div>
                    {isLivingCorridor && roomA && onRoomClick && (
                      <button
                        type="button"
                        style={styles.quietRoomCta}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onRoomClick(roomA.roomId)}
                      >
                        {quietRoomCtaLabel || '방 들어가기'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {postB && (
            <div style={styles.colPost}>
              <div style={styles.postFrame}>
                {roomB && (
                  <div style={styles.roomTagOverlay}>{roomB.roomName}</div>
                )}
                <PostBlock
                  post={postB}
                  variant="gallery"
                  showViewMeta={false}
                  showComments={false}
                  onClick={() => onPostClick?.(postB.id, roomB?.roomId)}
                />
              </div>
            </div>
          )}
        </div>

    )
  }

  const slideIndex = navigateRooms ? roomPage : neighborIdx
  const slides = navigateRooms
    ? Array.from({ length: roomPageCount }).map((_, i) => ({
        key: `room-page-${i}`,
        node: renderAlleyRow(current, rooms, i, i === roomPage),
      }))
    : neighbors.map((neighbor, i) => ({
        key: neighbor.neighborId || neighbor.houseId,
        node: renderAlleyRow(
          neighbor,
          neighbor.rooms || [],
          i === neighborIdx ? roomPage : 0,
          i === neighborIdx,
        ),
      }))

  return (
    <section style={styles.section}>
      <div style={styles.header}>
        <span style={styles.title}>
          {title}
          {current?.isSample && <span style={styles.sampleBadge}>예시</span>}
        </span>
        {countLabel && <span style={styles.count}>{countLabel}</span>}
      </div>

      {neighbors.length === 0 || (navigateRooms && rooms.length === 0 && neighbors.length > 0) ? (
        tier === 'public' && mode === 'recommend' ? (
          <div className="cn-empty-alley">
            <div className="cn-empty-alley-houses" aria-hidden="true">
              <span className="cn-empty-house" />
              <span className="cn-empty-house cn-empty-house-tall" />
              <span className="cn-empty-house" />
            </div>
            <div style={styles.emptyAlleyText}>아직 이웃집이 없어요</div>
            <div style={styles.emptyAlleySub}>
              골목은 비어 있지만, 내 마당에 첫 씨앗을 심으면 이야기가 시작돼요
            </div>
            {emptyCtaLabel && onEmptyCta && (
              <button type="button" style={styles.emptyCta} onClick={onEmptyCta}>
                🌱 {emptyCtaLabel}
              </button>
            )}
          </div>
        ) : (
          <div style={styles.empty}>{emptyText}</div>
        )
      ) : (
        <div style={styles.stage}>
          {showArrows && (
            <>
              <button type="button" style={{ ...styles.edgeArrow, left: 0 }} onClick={() => go(-1)} aria-label="이전">‹</button>
              <button type="button" style={{ ...styles.edgeArrow, right: 0 }} onClick={() => go(1)} aria-label="다음">›</button>
            </>
          )}

          {isLivingCorridor && roomA && (
            <div style={styles.activeRoomTitleRow}>
              <span style={styles.activeRoomTitle}>{roomA.roomName}</span>
              {roomMetaChips(roomA).map((chip) => (
                <span key={chip} style={styles.roomMetaChip}>{chip}</span>
              ))}
            </div>
          )}

          <div
            className="cn-alley-viewport"
            onTouchStart={(event) => setTouchStartX(event.touches[0]?.clientX ?? null)}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="cn-alley-track"
              style={{ transform: `translateX(-${slideIndex * 100}%)` }}
            >
              {slides.map((slide, i) => (
                <div
                  key={slide.key}
                  className="cn-alley-slide"
                  aria-hidden={i !== slideIndex}
                >
                  {slide.node}
                </div>
              ))}
            </div>
          </div>

          {roomPageCount > 1 && !isLivingCorridor && (
            <div className="cn-alley-dots">
              <div className="cn-alley-dots-inner" style={styles.dots}>
                {Array.from({ length: roomPageCount }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    style={{ ...styles.dot, background: i === roomPage ? '#2C1810' : 'rgba(92,61,46,0.2)' }}
                    onClick={() => setRoomIdx(i * step)}
                    aria-label={`방 페이지 ${i + 1}`}
                  />
                ))}
              </div>
            </div>
          )}

          {showNeighborSelector && neighbors.length > 1 && (
            <div
              style={styles.neighborSelector}
              aria-label="추천 이웃 골목 선택"
            >
              {neighbors.map((neighbor, index) => {
                const light = windowLightLevel(neighbor)
                return (
                  <button
                    key={neighbor.neighborId}
                    type="button"
                    className="cn-neighbor-hero"
                    aria-label={`${neighbor.title} 골목으로 이동`}
                    aria-pressed={index === neighborIdx}
                    style={styles.selectorItem}
                    onClick={() => setNeighborIdx(index)}
                  >
                    <span
                      style={{
                        ...styles.selectorHero,
                        ...(index === neighborIdx ? styles.selectorHeroActive : {}),
                        background: neighbor.coverUrl
                          ? undefined
                          : COVER_GRADIENT[tier],
                      }}
                    >
                      {neighbor.coverUrl ? (
                        <img src={neighbor.coverUrl} alt="" style={styles.selectorHeroImage} />
                      ) : (
                        <span style={styles.selectorHeroFlag}>{neighbor.langFlag || '🏡'}</span>
                      )}
                      {!isLivingCorridor && (
                        <span
                          className="cn-window-light"
                          data-level={light}
                          aria-hidden="true"
                          style={{ top: 6, right: 6, width: 9, height: 9 }}
                        />
                      )}
                      <span style={styles.selectorAvatarBadge}>
                        {neighbor.avatarUrl ? (
                          <img src={neighbor.avatarUrl} alt="" style={styles.selectorImage} />
                        ) : (
                          neighbor.langFlag || '🏡'
                        )}
                      </span>
                    </span>
                    <span style={{ ...styles.selectorName, ...(index === neighborIdx ? styles.selectorNameActive : {}) }}>
                      {neighbor.title}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  section: {
    padding: '18px 16px 16px',
    borderTop: '1px solid rgba(92,61,46,0.08)',
    background: 'rgba(255,255,255,0.34)',
  },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontFamily: "'Noto Serif KR', serif", fontSize: 15, fontWeight: 600, color: '#2C1810' },
  sampleBadge: {
    marginLeft: 6, padding: '2px 7px', borderRadius: 999, verticalAlign: 'middle',
    fontFamily: 'inherit', fontSize: 10, fontWeight: 600, color: '#8B5A2B',
    background: '#FFF7E8', border: '1px solid rgba(193,127,60,0.35)',
  },
  count: {
    fontSize: 11, color: '#C17F3C', background: '#FFF7E8',
    border: '1px solid rgba(193,127,60,0.16)', borderRadius: 999, padding: '3px 8px',
  },
  empty: {
    textAlign: 'center', padding: '24px 16px', fontSize: 13, color: '#9A8470',
    background: '#FEFCF8', borderRadius: 14, border: '1px dashed rgba(92,61,46,0.15)',
  },
  emptyAlleyText: {
    position: 'relative', zIndex: 1, fontSize: 14, fontWeight: 600, color: '#2C1810',
  },
  emptyAlleySub: {
    position: 'relative', zIndex: 1, fontSize: 12, color: '#5C4A35',
    lineHeight: 1.6, maxWidth: 320,
  },
  emptyCta: {
    position: 'relative', zIndex: 1, marginTop: 4, padding: '9px 18px',
    borderRadius: 999, border: '1px solid rgba(74,124,63,0.35)',
    background: 'rgba(254,252,248,0.92)', color: '#2C4A28',
    fontSize: 13, fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(44,24,16,0.10)',
  },
  quietHouseText: {
    position: 'relative', zIndex: 1, fontSize: 14, fontWeight: 600, color: '#2C1810',
  },
  quietHouseSub: {
    position: 'relative', zIndex: 1, fontSize: 12, color: '#5C4A35',
    lineHeight: 1.6, maxWidth: 260,
  },
  stage: { position: 'relative' },
  edgeArrow: {
    position: 'absolute', top: '50%', transform: 'translateY(-50%)', zIndex: 2,
    width: 28, height: 36, borderRadius: 10, border: '1px solid rgba(92,61,46,0.12)',
    background: 'rgba(254,252,248,0.95)', color: '#2C1810', fontSize: 20, lineHeight: '36px',
    padding: 0, cursor: 'pointer', boxShadow: '0 2px 8px rgba(44,24,16,0.08)',
  },
  col1: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
    height: ALLEY_FRAME_HEIGHT,
    overflow: 'hidden',
  },
  activeRoomTitleRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    padding: '0 2px 8px',
  },
  activeRoomTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: '#5C4A35',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  roomMetaChip: {
    fontSize: 10,
    color: '#8A6F52',
    background: '#FFF7E8',
    border: '1px solid rgba(193,127,60,0.18)',
    borderRadius: 999,
    padding: '2px 7px',
    whiteSpace: 'nowrap',
  },
  quietRoomCta: {
    position: 'relative',
    zIndex: 1,
    marginTop: 4,
    padding: '9px 18px',
    borderRadius: 999,
    border: '1px solid rgba(193,127,60,0.4)',
    background: 'rgba(254,252,248,0.94)',
    color: '#5C4A35',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(44,24,16,0.10)',
  },
  roomThumbnails: {
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
    padding: '10px 2px 2px',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    boxSizing: 'border-box',
  },
  roomThumbnailsOnCover: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
    padding: '10px 10px 12px',
    WebkitOverflowScrolling: 'touch',
    scrollbarWidth: 'none',
    background: 'linear-gradient(180deg, transparent 0%, rgba(28,18,8,0.5) 100%)',
    boxSizing: 'border-box',
  },
  roomThumbnail: {
    flex: '0 0 76px',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
    padding: 3,
    border: '1px solid transparent',
    borderRadius: 9,
    background: 'transparent',
    cursor: 'pointer',
    textAlign: 'left',
  },
  roomThumbnailOnCover: {
    position: 'relative',
    flex: '0 0 72px',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 3,
    padding: 3,
    border: '2px solid transparent',
    borderRadius: 10,
    background: 'rgba(254,252,248,0.9)',
    cursor: 'pointer',
    textAlign: 'left',
    boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
  },
  roomThumbnailActive: {
    borderColor: '#C17F3C',
    background: '#FFF9EF',
  },
  roomThumbnailOnCoverActive: {
    borderColor: '#FEFCF8',
    background: '#FEFCF8',
    boxShadow: '0 0 0 2px #C17F3C, 0 2px 8px rgba(0,0,0,0.2)',
  },
  roomThumbnailImage: {
    display: 'block',
    width: '100%',
    height: 44,
    objectFit: 'cover',
    borderRadius: 6,
  },
  roomThumbnailName: {
    display: 'block',
    width: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 10,
    color: '#9A8470',
  },
  roomThumbnailNameOnCover: {
    display: 'block',
    width: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 10,
    color: '#5C4A35',
    textAlign: 'center',
  },
  roomThumbnailNameActive: { color: '#2C1810', fontWeight: 600 },
  cover: {
    position: 'relative',
    flex: 1,
    height: '100%',
    minHeight: 0,
    borderRadius: 14,
    overflow: 'hidden',
    cursor: 'pointer',
    background: '#FEFCF8',
    border: '1px solid rgba(92,61,46,0.12)',
    boxShadow: '0 2px 12px rgba(44,24,16,0.06)',
    boxSizing: 'border-box',
  },
  coverVisit: {
    position: 'absolute', inset: 0, zIndex: 1, width: '100%', height: '100%',
    border: 0, padding: 0, background: 'transparent', cursor: 'pointer',
    borderRadius: 14,
  },
  coverShade: {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.42) 100%)',
    pointerEvents: 'none',
  },
  corridorShade: {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(180deg, rgba(0,0,0,0.03) 0%, rgba(0,0,0,0.12) 100%)',
    pointerEvents: 'none',
  },
  profileCenter: {
    position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 1, padding: '8px 8px 40px',
    pointerEvents: 'none',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
    display: 'block',
  },
  profileName: {
    fontSize: 12, fontWeight: 600, color: '#FEFCF8', textAlign: 'center',
    textShadow: '0 1px 3px rgba(0,0,0,0.45)', overflow: 'hidden', textOverflow: 'ellipsis',
    whiteSpace: 'nowrap', maxWidth: '100%',
  },
  applyBtnInCover: {
    position: 'absolute',
    left: '50%',
    bottom: 12,
    transform: 'translateX(-50%)',
    zIndex: 2,
    padding: '5px 16px',
    borderRadius: 999,
    border: '1px solid rgba(254,252,248,0.35)',
    background: 'rgba(28,18,8,0.72)',
    color: '#FEFCF8',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    backdropFilter: 'blur(6px)',
  },
  colPost: {
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    height: ALLEY_FRAME_HEIGHT,
  },
  roomTag: {
    fontSize: 10, color: '#9A8470', paddingLeft: 2, overflow: 'hidden',
    textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0,
  },
  roomTagOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 2,
    maxWidth: 'calc(100% - 16px)',
    padding: '3px 8px',
    borderRadius: 999,
    background: 'rgba(254,252,248,0.92)',
    border: '1px solid rgba(92,61,46,0.12)',
    fontSize: 10,
    fontWeight: 600,
    color: '#5C4A35',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  },
  postFrame: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  dots: { display: 'flex', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: '50%', border: 'none', padding: 0, cursor: 'pointer' },
  neighborSelector: {
    display: 'flex', gap: 14, overflowX: 'auto', padding: '14px 4px 2px',
    WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none',
  },
  selectorItem: {
    flex: '0 0 84px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
    border: 0, background: 'none', padding: 0, cursor: 'pointer',
  },
  selectorHero: {
    position: 'relative', display: 'block', width: 84, height: 58,
    borderRadius: 12, overflow: 'hidden',
    border: '2px solid transparent',
    boxShadow: '0 2px 8px rgba(44,24,16,0.10)',
    transition: 'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease',
  },
  selectorHeroActive: {
    borderColor: '#C17F3C',
    boxShadow: '0 0 0 2px rgba(193,127,60,0.35), 0 2px 8px rgba(44,24,16,0.14)',
  },
  selectorHeroImage: {
    display: 'block', width: '100%', height: '100%', objectFit: 'cover',
  },
  selectorHeroFlag: {
    display: 'flex', width: '100%', height: '100%',
    alignItems: 'center', justifyContent: 'center', fontSize: 24,
  },
  selectorAvatarBadge: {
    position: 'absolute', left: 6, bottom: 6, zIndex: 2,
    width: 24, height: 24, borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', fontSize: 12,
    background: 'linear-gradient(135deg, #4A5240, #C17F3C)',
    border: '2px solid rgba(254,252,248,0.95)',
    boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
  },
  selectorAvatar: {
    width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', background: 'linear-gradient(135deg, #4A5240, #C17F3C)',
    border: '2px solid transparent', transition: 'transform 160ms ease, border-color 160ms ease',
  },
  selectorAvatarActive: { borderColor: '#2C1810', transform: 'scale(1.1)' },
  selectorImage: { width: '100%', height: '100%', objectFit: 'cover' },
  selectorName: { maxWidth: 84, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 10, color: '#9A8470' },
  selectorNameActive: { color: '#2C1810', fontWeight: 600 },
}
