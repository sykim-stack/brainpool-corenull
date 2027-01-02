'use client'

import HeroBlock, { HeroBackground, HeroDoorplate } from './HeroBlock'
import MyContentBlock from './MyContentBlock'
import NeighborContentBlock, { NeighborChip } from './NeighborContentBlock'
import { RingData } from './RingBlock'
import { PostBlockData } from './PostBlock'
import SeedGrowthBlock, { SeedRoomInfo } from './SeedGrowthBlock'
import DiscoveryBlock, { DiscoveryItem } from './DiscoveryBlock'

export type { DiscoveryItem }

export interface YardRelationRow {
  id: string
  status: 'pending' | 'accepted'
  direction: 'outgoing' | 'incoming'
  title: string
  houseId?: string
  avatarUrl?: string | null
  langFlag?: string
}

export interface YardBlockProps {
  background: HeroBackground
  ring: RingData
  avatar?: React.ReactNode
  doorplate: HeroDoorplate
  heroControls?: React.ReactNode
  avatarControls?: React.ReactNode
  doorplateHandles?: React.ReactNode
  loading?: boolean
  visitorMode?: boolean
  discoveries?: DiscoveryItem[]
  onDiscoveryDismiss?: (id: string) => void
  onDiscoveryClick?: (item: DiscoveryItem) => void
  recommended?: NeighborChip[]
  onRecommendHouseClick?: (houseId: string) => void
  onAcceptedNeighborClick?: (houseId: string) => void
  onApplyNeighbor?: (houseId: string) => void
  applyLoadingHouseId?: string | null
  relations?: YardRelationRow[]
  onAcceptRelation?: (neighborId: string) => void
  onRemoveRelation?: (neighborId: string) => void
  relationActingId?: string | null
  onOpenRelations?: () => void
  neighborFeed?: PostBlockData[]
  myPosts?: PostBlockData[]
  publicPosts?: PostBlockData[]
  onPostClick?: (postId: string, roomId?: string) => void
  onCommentClick?: (postId: string) => void
  showInterest?: boolean
  getInterestState?: (postId: string, roomId?: string) => 'none' | 'active' | 'ended'
  interestLoadingId?: string | null
  onInterestClick?: (postId: string, roomId?: string) => void
  enableInlineComment?: boolean
  ownerKey?: string
  seedRooms?: SeedRoomInfo[]
  onSeedRoomClick?: (roomId: string) => void
  onWriteClick?: () => void
  onInterestGoLibrary?: () => void
}

function NeighborAvatar({
  row,
  onClick,
}: {
  row: YardRelationRow
  onClick?: () => void
}) {
  const initial = (row.title || '?').trim().charAt(0)
  return (
    <button type="button" onClick={onClick} style={styles.relAvatarBtn}>
      <div style={styles.relAvatarCircle}>
        {row.avatarUrl ? (
          <img loading="lazy" decoding="async" src={row.avatarUrl} alt="" style={styles.relAvatarImg} />
        ) : (
          <span style={styles.relAvatarInitial}>{initial}</span>
        )}
      </div>
      <span style={styles.relAvatarName}>{row.title}</span>
    </button>
  )
}

export default function YardBlock({
  background,
  ring,
  avatar,
  doorplate,
  heroControls,
  avatarControls,
  doorplateHandles,
  loading = false,
  visitorMode = false,
  discoveries = [],
  onDiscoveryDismiss,
  onDiscoveryClick,
  recommended = [],
  onRecommendHouseClick,
  onAcceptedNeighborClick,
  onApplyNeighbor,
  applyLoadingHouseId = null,
  relations = [],
  onOpenRelations,
  neighborFeed = [],
  myPosts = [],
  publicPosts = [],
  onPostClick,
  onCommentClick,
  showInterest = false,
  getInterestState,
  interestLoadingId = null,
  onInterestClick,
  enableInlineComment = false,
  ownerKey,
  seedRooms = [],
  onSeedRoomClick,
  onWriteClick,
  onInterestGoLibrary,
}: YardBlockProps) {
  if (loading) {
    return <div style={styles.loading}>🌳</div>
  }

  const alleyMode = visitorMode ? 'neighbor' : 'recommend'
  const acceptedRelations = relations.filter((r) => r.status === 'accepted')

  return (
    <div>
      <HeroBlock
        background={background}
        ring={ring}
        avatar={avatar}
        doorplate={doorplate}
        heroControls={heroControls}
        avatarControls={avatarControls}
        doorplateHandles={!visitorMode ? doorplateHandles : undefined}
      />

      <DiscoveryBlock
        discoveries={discoveries}
        onDismiss={onDiscoveryDismiss}
        onClick={onDiscoveryClick}
      />

      {!visitorMode && seedRooms.length > 0 && (
        <SeedGrowthBlock seedRooms={seedRooms} onRoomClick={onSeedRoomClick} />
      )}

      <NeighborContentBlock
        tier="public"
        mode={alleyMode}
        neighbors={recommended}
        showNeighborSelector
        onNeighborClick={(id) => onRecommendHouseClick?.(id)}
        onApplyNeighbor={visitorMode ? undefined : onApplyNeighbor}
        applyLoadingHouseId={applyLoadingHouseId}
        onPostClick={onPostClick}
        emptyCtaLabel={!visitorMode && onWriteClick ? '첫 씨앗 심기' : undefined}
        onEmptyCta={!visitorMode ? onWriteClick : undefined}
      />

      {!visitorMode && relations.length > 0 && (
        <section style={styles.relationSection}>
          <div style={styles.relationHeader}>
            <div style={styles.relationTitle}>관계</div>
            {onOpenRelations && (
              <button type="button" style={styles.relationMore} onClick={onOpenRelations}>
                관리
              </button>
            )}
          </div>
          {acceptedRelations.length === 0 ? (
            <div style={styles.relationPending}>
              이웃 신청 {relations.length}건이 오가고 있어요
            </div>
          ) : (
            <div style={styles.relAvatarRow}>
              {acceptedRelations.map((row) => (
                <NeighborAvatar
                  key={row.id}
                  row={row}
                  onClick={() => row.houseId && onAcceptedNeighborClick?.(row.houseId)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <MyContentBlock
        title="이웃공개방 최신"
        layout="brick"
        posts={neighborFeed}
        onPostClick={onPostClick}
        onCommentClick={onCommentClick}
        showInterest={showInterest}
        getInterestState={getInterestState}
        interestLoadingId={interestLoadingId}
        onInterestClick={onInterestClick}
        onInterestGoLibrary={onInterestGoLibrary}
        enableInlineComment={enableInlineComment}
        ownerKey={ownerKey}
        emptyLabel="이웃 공개방이 아직 없어요"
      />

      {/* 내 방 최신 — 구조 확정: layout=brick · PC 3-2-3-2-3 · 모바일 2-1-2-1-2 (방이 늘어도 동일) */}
      {!visitorMode && (
        <MyContentBlock
          title="내 방 최신"
          layout="brick"
          posts={myPosts}
          onPostClick={onPostClick}
          onCommentClick={onCommentClick}
          showInterest={showInterest}
          getInterestState={getInterestState}
          interestLoadingId={interestLoadingId}
          onInterestClick={onInterestClick}
          onInterestGoLibrary={onInterestGoLibrary}
          enableInlineComment={enableInlineComment}
          ownerKey={ownerKey}
          emptyLabel="아직 이야기가 없어요"
          emptySeedCtaLabel={onWriteClick ? '첫 이야기를 심어보세요' : undefined}
          onEmptySeedCta={onWriteClick}
        />
      )}

      {visitorMode && publicPosts.length > 0 && (
        <MyContentBlock
          title="공개방 최신"
          layout="brick"
          posts={publicPosts}
          onPostClick={onPostClick}
          onCommentClick={onCommentClick}
          emptyLabel="공개 글이 없어요"
        />
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  loading: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', fontSize: 40 },
  relationSection: { padding: '16px', borderTop: '1px solid rgba(92,61,46,0.08)' },
  relationHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12,
  },
  relationTitle: {
    fontFamily: "'Noto Serif KR', serif", fontSize: 15, fontWeight: 600, color: '#2C1810',
  },
  relationMore: { border: 'none', background: 'none', color: '#9A8470', fontSize: 12, cursor: 'pointer' },
  relationPending: {
    fontSize: 12, color: '#9A8470', padding: '4px 2px',
  },
  relAvatarRow: {
    display: 'flex',
    flexDirection: 'row',
    gap: 14,
    overflowX: 'auto',
    paddingBottom: 4,
    WebkitOverflowScrolling: 'touch',
  },
  relAvatarBtn: {
    flexShrink: 0,
    width: 64,
    border: 'none',
    background: 'none',
    padding: 0,
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  relAvatarCircle: {
    width: 52,
    height: 52,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #4A5240, #C17F3C)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 2px 8px rgba(44,24,16,0.12)',
  },
  relAvatarImg: { width: '100%', height: '100%', objectFit: 'cover' },
  relAvatarInitial: { fontSize: 18, color: '#FEFCF8', fontWeight: 600 },
  relAvatarName: {
    fontSize: 10,
    color: '#5C4A35',
    maxWidth: 64,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'center',
  },
}
