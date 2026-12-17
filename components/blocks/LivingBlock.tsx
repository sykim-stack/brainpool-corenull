'use client'

import HeroBlock, { HeroBackground, HeroDoorplate } from './HeroBlock'
import MyContentBlock from './MyContentBlock'
import NeighborContentBlock, { NeighborChip } from './NeighborContentBlock'
import { PostBlockData } from './PostBlock'
import { RingData } from './RingBlock'

/**
 * LivingBlock — 거실 (구조 닫음)
 * Hero → 복도(가로: 이미지|글, Ring 없음) → 최신글 brick
 * 문패 CTA = 방 만들기
 */

export interface LivingBlockProps {
  background: HeroBackground
  ring: RingData
  avatar?: React.ReactNode
  doorplate: HeroDoorplate
  heroControls?: React.ReactNode
  avatarControls?: React.ReactNode
  /** 마당과 같은 집 전환 손잡이 (문패 아래) */
  doorplateHandles?: React.ReactNode
  /** 최신글 빈 상태 풍경 문구 */
  latestEmptyLabel?: string
  latestEmptySubLabel?: string

  /** 복도용 — 보통 이 집 1칩 + rooms[] */
  corridor: NeighborChip[]
  onCorridorHouseClick?: (houseId: string) => void
  /** 조용한 방 클릭: 내 거실=글쓰기, 이웃 거실=방 입장 */
  onCorridorRoomClick?: (roomId: string) => void
  corridorQuietCtaLabel?: string

  roomViews: PostBlockData[]
  onPostClick?: (postId: string, roomId?: string) => void
  onCommentClick?: (postId: string) => void

  loading?: boolean
  showInterest?: boolean
  getInterestState?: (postId: string) => 'none' | 'active' | 'ended'
  interestLoadingId?: string | null
  onInterestClick?: (postId: string) => void
  onInterestGoLibrary?: () => void

  enableInlineComment?: boolean
  ownerKey?: string
}

export default function LivingBlock({
  background,
  ring,
  avatar,
  doorplate,
  heroControls,
  avatarControls,
  doorplateHandles,
  latestEmptyLabel,
  latestEmptySubLabel,
  corridor,
  onCorridorHouseClick,
  onCorridorRoomClick,
  corridorQuietCtaLabel,
  roomViews,
  onPostClick,
  onCommentClick,
  loading = false,
  showInterest = false,
  getInterestState,
  interestLoadingId = null,
  onInterestClick,
  onInterestGoLibrary,
  enableInlineComment = false,
  ownerKey,
}: LivingBlockProps) {
  if (loading) {
    return <div style={styles.loading}>🛋️</div>
  }

  return (
    <div>
      <HeroBlock
        background={background}
        ring={ring}
        avatar={avatar}
        doorplate={doorplate}
        heroControls={heroControls}
        avatarControls={avatarControls}
        doorplateHandles={doorplateHandles}
      />

      {/* 복도: PC 가로(이미지|글) · Ring 없음 · 방이름+썸네일 */}
      <NeighborContentBlock
        tier="invite"
        mode="neighbor"
        neighbors={corridor}
        roomsPerPage={1}
        showRoomThumbnails
        emptyLabel="아직 방이 없어요"
        onNeighborClick={(id) => onCorridorHouseClick?.(id)}
        onPostClick={onPostClick}
        onRoomClick={onCorridorRoomClick}
        quietRoomCtaLabel={corridorQuietCtaLabel}
      />

      <MyContentBlock
        title="최신글"
        layout="brick"
        posts={roomViews}
        onPostClick={onPostClick}
        onCommentClick={onCommentClick}
        showInterest={showInterest}
        getInterestState={getInterestState}
        interestLoadingId={interestLoadingId}
        onInterestClick={onInterestClick}
        onInterestGoLibrary={onInterestGoLibrary}
        enableInlineComment={enableInlineComment}
        ownerKey={ownerKey}
        emptyLabel={latestEmptyLabel || '아직 조용한 거실이에요'}
        emptySubLabel={latestEmptySubLabel}
        emptyVariant="quiet"
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '50vh',
    fontSize: 40,
  },
}
