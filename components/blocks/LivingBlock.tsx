'use client'

import HeroBlock, { HeroBackground, HeroDoorplate } from './HeroBlock'
import MyContentBlock from './MyContentBlock'
import NeighborContentBlock, { NeighborChip } from './NeighborContentBlock'
import { PostBlockData } from './PostBlock'
import { RingData } from './RingBlock'
import SeedGrowthBlock, { SeedRoomInfo } from './SeedGrowthBlock'
import DiscoveryBlock, { DiscoveryItem } from './DiscoveryBlock'

/**
 * LivingBlock — 거실 (구조 닫음)
 * Hero → (내 거실만) 거실에 남은 발견·자라는 씨앗 → 복도(문|최신글 발견, Ring 없음)
 * → 거실에 모인 글 brick (복도에서 이미 만난 방별 최신글은 제외)
 * 발견·씨앗은 마당과 같은 층을 재사용한다. 이웃 거실에는 넘기지 않는다.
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
  /** 내 거실만: 마당과 같은 Opportunity (닫으면 소비되어 마당에도 남지 않음) */
  discoveries?: DiscoveryItem[]
  onDiscoveryDismiss?: (id: string) => void
  onDiscoveryClick?: (item: DiscoveryItem) => void
  /** 내 거실만: seed_mode 방 성장 표시 (마당 SeedGrowthBlock 재사용) */
  seedRooms?: SeedRoomInfo[]
  onSeedRoomClick?: (roomId: string) => void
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
  discoveries = [],
  onDiscoveryDismiss,
  onDiscoveryClick,
  seedRooms = [],
  onSeedRoomClick,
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

  // 복도 슬라이드에서 이미 발견한 방별 최신글은 아래 목록에서 뺀다(같은 사진 중복 방지).
  // 예시글도 같은 규칙: 방별 최신 예시는 복도에서, 나머지는 아래에서 만난다.
  const corridorLatestIds = new Set(
    corridor.flatMap((chip) =>
      (chip.rooms || [])
        .map((room) => room.latestPost?.id)
        .filter((id): id is string => !!id),
    ),
  )
  const gatheredPosts = roomViews.filter((post) => !corridorLatestIds.has(post.id))
  // 원래 글이 있었는데 전부 복도에서 만난 경우 섹션을 숨긴다(빈 풍경으로 오해 방지).
  // 글이 아예 없으면 기존 조용한 거실 풍경을 그대로 보여준다.
  const hideGathered = roomViews.length > 0 && gatheredPosts.length === 0

  // 진입 stagger: 히어로→발견/씨앗→복도→모인 글 순차 등장 (90ms 간격).
  // 발견이 늦게 도착해도 카드 자체 등장 모션이 있어 래퍼 지연은 고정한다.
  const sectionDelay = (step: number) => ({ animationDelay: `${step * 90}ms` })

  return (
    <div>
      {/* 거실은 안: 날씨 입자 대신 창가 빛·램프 온기로 번역한다 */}
      <div className="cn-living-section" style={sectionDelay(0)}>
        <HeroBlock
          variant="living"
          background={background}
          ring={ring}
          avatar={avatar}
          doorplate={doorplate}
          heroControls={heroControls}
          avatarControls={avatarControls}
          doorplateHandles={doorplateHandles}
        />
      </div>

      {/* 내 거실에만 남은 것: 발견 층 + 씨앗 성장 (히어로 아래, 복도 위) */}
      <div className="cn-living-section" style={sectionDelay(1)}>
        <DiscoveryBlock
          title="✨ 거실에 남은 발견"
          discoveries={discoveries}
          onDismiss={onDiscoveryDismiss}
          onClick={onDiscoveryClick}
        />
        {seedRooms.length > 0 && (
          <SeedGrowthBlock seedRooms={seedRooms} onRoomClick={onSeedRoomClick} />
        )}
      </div>

      {/* 복도: 문(문패·등불) + 방 최신글 발견 · PC 가로(문|글) · Ring 없음 · 아래 방 문 줄 */}
      <div className="cn-living-section" style={sectionDelay(2)}>
        <NeighborContentBlock
          tier="invite"
          mode="neighbor"
          neighbors={corridor}
          roomsPerPage={1}
          showRoomThumbnails
          roomChangeFade
          emptyLabel="아직 방이 없어요"
          onNeighborClick={(id) => onCorridorHouseClick?.(id)}
          onPostClick={onPostClick}
          onRoomClick={onCorridorRoomClick}
          quietRoomCtaLabel={corridorQuietCtaLabel}
        />
      </div>

      {!hideGathered && (
      <div className="cn-living-section" style={sectionDelay(3)}>
      <MyContentBlock
        title="거실에 모인 글"
        layout="brick"
        pageMotion
        posts={gatheredPosts}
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
      )}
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
