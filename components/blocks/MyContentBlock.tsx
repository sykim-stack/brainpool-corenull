'use client'

import { useEffect, useState } from 'react'
import PostBlock, { PostBlockData, PostBlockGrid } from './PostBlock'
import { BRICK_LAYOUT, partitionBrick } from '@/lib/brickLayout'

const DENSITY_MAX = 3

export type MyContentLayout = 'density' | 'brick'

export interface MyContentBlockProps {
  title?: string
  posts: PostBlockData[]
  layout?: MyContentLayout
  onPostClick?: (postId: string, roomId?: string) => void
  onCommentClick?: (postId: string) => void
  emptyLabel?: string
  emptySubLabel?: string
  /** quiet = 점선 상자 대신 조용한 집 풍경 (거실 최신글) */
  emptyVariant?: 'dashed' | 'quiet'
  showInterest?: boolean
  getInterestState?: (postId: string, roomId?: string) => 'none' | 'active' | 'ended'
  interestLoadingId?: string | null
  onInterestClick?: (postId: string, roomId?: string) => void
  onInterestGoLibrary?: () => void
  enableInlineComment?: boolean
  ownerKey?: string
  showHouseName?: boolean
  emptySeedCtaLabel?: string
  onEmptySeedCta?: () => void
  /** 거실 최신글 전용: 페이지 전환 시 방향 모션 (다른 화면은 기존 동작 유지) */
  pageMotion?: boolean
  /** 광장 벽돌 전용: 카드에서 바로 이웃 신청 (post.house_id 기준) */
  onApplyNeighbor?: (houseId: string) => void
  applyLoadingHouseId?: string | null
  pendingHouseIds?: string[]
}

export default function MyContentBlock({
  title = '내 방 최신 콘텐츠',
  posts,
  layout = 'density',
  onPostClick,
  onCommentClick,
  emptyLabel = '아직 이야기가 없어요',
  emptySubLabel,
  emptyVariant = 'dashed',
  showInterest = false,
  getInterestState,
  interestLoadingId = null,
  onInterestClick,
  onInterestGoLibrary,
  enableInlineComment = false,
  ownerKey,
  showHouseName = true,
  emptySeedCtaLabel,
  onEmptySeedCta,
  pageMotion = false,
  onApplyNeighbor,
  applyLoadingHouseId = null,
  pendingHouseIds = [],
}: MyContentBlockProps) {
  const [page, setPage] = useState(0)
  // 첫 진입에는 섹션 stagger만 보이고, 페이지를 넘긴 뒤부터 방향 모션을 켠다
  const [pageDir, setPageDir] = useState<'next' | 'prev' | null>(null)
  const [wide, setWide] = useState(false)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const apply = () => setWide(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const isBrick = layout === 'brick'
  const pageSize = isBrick
    ? wide
      ? BRICK_LAYOUT.desktop.pageSize
      : BRICK_LAYOUT.mobile.pageSize
    : DENSITY_MAX
  const source = isBrick ? posts : posts.slice(0, DENSITY_MAX)
  const pageCount = isBrick ? Math.max(1, Math.ceil(source.length / pageSize)) : 1
  const needsSwipe = isBrick && source.length > pageSize
  const hasSamplePosts = source.some((post) => post.isSample)

  const turnPage = (dir: -1 | 1) => {
    if (pageMotion) setPageDir(dir > 0 ? 'next' : 'prev')
    setPage((p) => (p + dir + pageCount) % pageCount)
  }

  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1))
  }, [pageCount, page])

  const safePage = Math.min(page, Math.max(0, pageCount - 1))
  const visible = isBrick
    ? source.slice(safePage * pageSize, safePage * pageSize + pageSize)
    : source

  const brickRows = isBrick
    ? partitionBrick(visible, wide ? 'desktop' : 'mobile')
    : []

  const renderPost = (post: PostBlockData) => (
    <PostBlock
      key={post.id}
      post={post}
      onClick={() => onPostClick?.(post.id, post.room_id)}
      onCommentClick={() => onCommentClick?.(post.id)}
      showInterest={showInterest}
      interestState={getInterestState?.(post.id, post.room_id) ?? 'none'}
      interestLoading={interestLoadingId === post.id || (!!post.room_id && interestLoadingId === post.room_id)}
      onInterestClick={() => onInterestClick?.(post.id, post.room_id)}
      onInterestGoLibrary={onInterestGoLibrary}
      enableInlineComment={enableInlineComment}
      ownerKey={ownerKey}
      showHouseName={showHouseName}
      variant={isBrick ? 'gallery' : 'default'}
    />
  )

  return (
    <section style={styles.section}>
      <div style={styles.header}>
        <span style={styles.title}>{title}</span>
        <div style={styles.headerActions}>
          {isBrick && source.length > 0 && !hasSamplePosts && (
            <span style={styles.hint}>
              {needsSwipe
                ? `${safePage + 1}/${pageCount} · ${source.length}개`
                : `${source.length}개`}
            </span>
          )}
          {needsSwipe && (
            <div style={styles.headerArrows}>
              <button
                type="button"
                style={styles.headerArrow}
                onClick={() => turnPage(-1)}
                aria-label="이전"
              >
                ‹
              </button>
              <button
                type="button"
                style={styles.headerArrow}
                onClick={() => turnPage(1)}
                aria-label="다음"
              >
                ›
              </button>
            </div>
          )}
        </div>
      </div>

      {source.length === 0 ? (
        emptySeedCtaLabel && onEmptySeedCta ? (
          <div className="cn-empty-seed">
            <svg
              className="cn-seed-illustration"
              data-stage="seed"
              width="72"
              height="62"
              viewBox="0 0 64 56"
              aria-hidden="true"
            >
              <ellipse cx="32" cy="50" rx="24" ry="5" fill="#8A6F52" opacity="0.55" />
              <ellipse cx="32" cy="48" rx="17" ry="4" fill="#5C4A35" opacity="0.7" />
              <ellipse cx="32" cy="44" rx="5" ry="6.5" fill="#C17F3C" />
              <path d="M32 38 q1.5 -3 4 -4" stroke="#7A8C6E" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
            <div style={styles.emptySeedText}>{emptyLabel}</div>
            <button type="button" style={styles.emptySeedCta} onClick={onEmptySeedCta}>
              🌱 {emptySeedCtaLabel}
            </button>
          </div>
        ) : emptyVariant === 'quiet' ? (
          <div className="cn-quiet-house" style={styles.emptyQuiet}>
            <div className="cn-quiet-house-houses" aria-hidden="true">
              <span className="cn-empty-house" />
              <span className="cn-empty-house cn-empty-house-tall" />
              <span className="cn-empty-house" />
            </div>
            <div className="cn-quiet-house-window" aria-hidden="true" />
            <div style={styles.emptyQuietText}>{emptyLabel}</div>
            {emptySubLabel && <div style={styles.emptyQuietSub}>{emptySubLabel}</div>}
          </div>
        ) : (
          <div style={styles.empty}>{emptyLabel}</div>
        )
      ) : isBrick ? (
        <div
          style={styles.brickStage}
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX == null || !needsSwipe) return
            const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX
            if (Math.abs(dx) > 40) {
              turnPage(dx < 0 ? 1 : -1)
            }
            setTouchStartX(null)
          }}
        >
          <div
            key={pageMotion ? safePage : undefined}
            className={pageMotion && pageDir ? 'cn-brick cn-living-page' : 'cn-brick'}
            data-dir={pageMotion && pageDir ? pageDir : undefined}
          >
            {brickRows.map((row, ri) => (
              <div
                key={ri}
                className="cn-brick-row"
                data-cols={row.cols}
                data-offset={row.offset ? 'true' : 'false'}
              >
                {row.cards.map((post) => (
                  <div
                    key={post.id}
                    className="cn-post-card"
                    data-large={row.cols === 'large' ? 'true' : 'false'}
                    style={{ position: 'relative' }}
                  >
                    {renderPost(post)}
                    {onApplyNeighbor && post.house_id && !post.isSample && (
                      <button
                        type="button"
                        className="cn-apply-neighbor-btn"
                        disabled={pendingHouseIds.includes(post.house_id) || applyLoadingHouseId === post.house_id}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (post.house_id) onApplyNeighbor(post.house_id)
                        }}
                        style={{
                          position: 'absolute', top: 8, right: 8, zIndex: 2,
                          width: 'auto', height: 'auto', maxWidth: 'calc(100% - 16px)',
                          padding: '4px 10px', borderRadius: 999, border: 'none',
                          background: 'rgba(28,18,8,0.55)', color: '#FEFCF8',
                          fontSize: 12, lineHeight: 1.4, cursor: 'pointer', backdropFilter: 'blur(6px)',
                          opacity: pendingHouseIds.includes(post.house_id) || applyLoadingHouseId === post.house_id ? 0.55 : 1,
                        }}
                      >
                        {pendingHouseIds.includes(post.house_id)
                          ? '신청중'
                          : applyLoadingHouseId === post.house_id
                            ? '…'
                            : '이웃 신청'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {needsSwipe && (
            <div style={styles.pagerBar}>
              <button
                type="button"
                style={styles.pagerBtn}
                onClick={() => turnPage(-1)}
                aria-label="이전 기록"
              >
                ‹ 이전
              </button>
              <div style={styles.pagerCenter}>
                <span style={styles.pagerPage}>
                  {safePage + 1} / {pageCount}
                </span>
                <span style={styles.pagerHint}>아래로 더 있어요 · 스와이프도 가능</span>
              </div>
              <button
                type="button"
                style={{
                  ...styles.pagerBtn,
                  ...styles.pagerBtnPrimary,
                }}
                onClick={() => turnPage(1)}
                aria-label="다음 기록"
              >
                다음 ›
              </button>
            </div>
          )}
        </div>
      ) : !wide ? (
        /* 모바일 density도 2+1 팩 — 마지막 1개 빈칸 방지 */
        <div className="cn-brick">
          {partitionBrick(visible, 'mobile').map((row, ri) => (
            <div
              key={ri}
              className="cn-brick-row"
              data-cols={row.cols}
              data-offset="false"
            >
              {row.cards.map((post) => (
                <div
                  key={post.id}
                  className="cn-post-card"
                  data-large={row.cols === 'large' ? 'true' : 'false'}
                >
                  {renderPost(post)}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <PostBlockGrid count={visible.length}>{visible.map(renderPost)}</PostBlockGrid>
      )}
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  section: { padding: '16px' },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontFamily: "'Noto Serif KR', serif",
    fontSize: 15,
    fontWeight: 600,
    color: '#2C1810',
  },
  headerActions: { display: 'flex', alignItems: 'center', gap: 8 },
  headerArrows: { display: 'flex', alignItems: 'center', gap: 4 },
  headerArrow: {
    width: 32,
    height: 32,
    borderRadius: 10,
    border: '1.5px solid rgba(92,61,46,0.28)',
    background: '#F5F0E8',
    color: '#2C1810',
    fontSize: 22,
    lineHeight: '28px',
    padding: 0,
    cursor: 'pointer',
    fontWeight: 600,
  },
  hint: { fontSize: 12, color: '#5C4A35', fontWeight: 500 },
  pagerBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 16,
    padding: '12px 10px',
    background: 'rgba(74,124,63,0.08)',
    border: '1px solid rgba(74,124,63,0.22)',
    borderRadius: 14,
  },
  pagerBtn: {
    flexShrink: 0,
    minWidth: 72,
    height: 40,
    padding: '0 12px',
    borderRadius: 10,
    border: '1.5px solid rgba(92,61,46,0.2)',
    background: '#FEFCF8',
    color: '#2C1810',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  pagerBtnPrimary: {
    background: '#2C1810',
    color: '#FEFCF8',
    border: '1.5px solid #2C1810',
  },
  pagerCenter: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    minWidth: 0,
  },
  pagerPage: {
    fontSize: 14,
    fontWeight: 700,
    color: '#2C1810',
  },
  pagerHint: {
    fontSize: 11,
    color: '#4A7C3F',
    textAlign: 'center',
  },
  emptyQuiet: { minHeight: 170 },
  emptyQuietText: {
    position: 'relative', zIndex: 1, fontSize: 14, fontWeight: 600, color: '#2C1810',
  },
  emptyQuietSub: {
    position: 'relative', zIndex: 1, fontSize: 12, color: '#5C4A35',
    lineHeight: 1.6, maxWidth: 320,
  },
  empty: {
    textAlign: 'center',
    padding: '28px 16px',
    fontSize: 13,
    color: '#9A8470',
    background: '#FEFCF8',
    borderRadius: 14,
    border: '1px dashed rgba(92,61,46,0.15)',
  },
  emptySeedText: { fontSize: 13, color: '#5C4A35' },
  emptySeedCta: {
    padding: '9px 18px',
    borderRadius: 999,
    border: '1px solid rgba(74,124,63,0.35)',
    background: '#FEFCF8',
    color: '#2C4A28',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(44,24,16,0.08)',
  },
  brickStage: { position: 'relative', touchAction: 'pan-y' },
}
