'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { getOwnerKey } from '@/lib/ownerKey'
import OwnerGate from '@/components/corenull/OwnerGate'
import TopBar from '@/components/blocks/TopBar'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import FootprintHouseGroup, {
  groupFootprintsByHouse,
} from '@/components/blocks/FootprintHouseGroup'
import PostCompactRow from '@/components/blocks/PostCompactRow'
import HeroBlock from '@/components/blocks/HeroBlock'
import { PostBlockData } from '@/components/blocks/PostBlock'

type Tab = 'footprints' | 'saved' | 'posts' | 'fruits'

const TAB_IDS: Tab[] = ['fruits', 'saved', 'posts', 'footprints']

function LibraryPageContent() {
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get('tab') as Tab | null
  const [library, setLibrary] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<Tab>(
    requestedTab && TAB_IDS.includes(requestedTab) ? requestedTab : 'fruits'
  )
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [ownerKey, setOwnerKey] = useState('')
  const [ownerReady, setOwnerReady] = useState(false)
  const [bookmarkBusyId, setBookmarkBusyId] = useState('')
  const [bookmarkError, setBookmarkError] = useState('')
  const router = useRouter()

  // 서재는 씨앗 은행: 열매를 다시 심으면 더 큰 열매로 자란다 (만든 사람만)
  const handleReseed = async (fruit: any) => {
    const def = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    const endDate = window.prompt('새 씨앗의 개화일 (YYYY-MM-DD)', def)
    if (!endDate) return
    try {
      const res = await fetch('/api/corenull/seed-pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_id: fruit.room_id,
          owner_key: ownerKey,
          start_post_id: fruit.id,
          end_date: endDate,
          title: fruit.content || null,
        }),
      })
      const data = await res.json()
      if (data.data) router.push(`/rooms/${fruit.room_id}`)
      else window.alert('다시 심지 못했어요. 방 주인만 심을 수 있어요.')
    } catch {
      window.alert('다시 심지 못했어요.')
    }
  }

  const loadLibrary = useCallback(async (key: string) => {
    setLoading(true)
    setLoadError('')
    try {
      const response = await fetch(`/api/corenull/library?owner_key=${encodeURIComponent(key)}`)
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.data) {
        throw new Error(payload?._error || 'library_load_failed')
      }
      setLibrary(payload.data)
    } catch {
      setLibrary(null)
      setLoadError('서재를 불러오지 못했어요. 잠시 뒤 다시 열어주세요.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const key = getOwnerKey()
    setOwnerKey(key)
    setOwnerReady(true)
    if (!key) {
      setLoading(false)
      return
    }
    void loadLibrary(key)
  }, [loadLibrary])

  useEffect(() => {
    if (requestedTab && TAB_IDS.includes(requestedTab)) setActiveTab(requestedTab)
  }, [requestedTab])

  const selectTab = (tab: Tab) => {
    setActiveTab(tab)
    router.replace(`/me/library?tab=${tab}`, { scroll: false })
  }

  // 관심 종료/복구 — 옛 /me/saved의 동작을 서재 안에서 그대로 한다.
  const toggleBookmark = async (b: any, action: 'end' | 'resume') => {
    if (bookmarkBusyId) return
    setBookmarkBusyId(b.id)
    setBookmarkError('')
    try {
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, owner_key: b.owner_key || ownerKey, action }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.data) throw new Error('bookmark_toggle_failed')
      const updated = { ...b, ended_at: data.data.ended_at }
      setLibrary((prev: any) => {
        if (!prev) return prev
        const remove = (arr: any[]) => (arr || []).filter((x: any) => x.id !== b.id)
        if (action === 'end') {
          return {
            ...prev,
            saved_rooms: remove(prev.saved_rooms),
            saved_posts: remove(prev.saved_posts),
            ended_bookmarks: [updated, ...remove(prev.ended_bookmarks)],
          }
        }
        const target = updated.room_id ? 'saved_rooms' : 'saved_posts'
        return {
          ...prev,
          ended_bookmarks: remove(prev.ended_bookmarks),
          [target]: [updated, ...(prev[target] || [])],
        }
      })
    } catch {
      setBookmarkError('관심을 바꾸지 못했어요. 잠시 뒤 다시 해주세요.')
    } finally {
      setBookmarkBusyId('')
    }
  }

  const footprintGroups = useMemo(
    () => groupFootprintsByHouse(library?.footprints || []),
    [library?.footprints]
  )

  if (!ownerReady) return null
  if (!ownerKey) return <OwnerGate />

  if (loading) return <div style={styles.loading}>📚</div>

  if (loadError) {
    return (
      <div>
        <TopBar logo={<CoreNullLogo size="sm" />} title="서재" />
        <div style={styles.errorBox} role="alert">
          <div style={styles.errorEmoji}>📚</div>
          <p style={styles.errorText}>{loadError}</p>
          <button type="button" style={styles.retryButton} onClick={() => void loadLibrary(ownerKey)}>
            다시 불러오기
          </button>
        </div>
      </div>
    )
  }

  const fruitCount = library?.harvested_fruits?.length || 0
  const savedCount =
    (library?.saved_rooms?.length || 0) + (library?.saved_posts?.length || 0)
  const postCount = library?.my_posts?.length || 0
  const tabs = [
    { id: 'fruits', label: '🍎 열매', count: fruitCount },
    { id: 'saved', label: '🔖 관심', count: savedCount },
    { id: 'posts', label: '📝 내 글', count: postCount },
    { id: 'footprints', label: '👣 발자취', count: footprintGroups.length },
  ]
  // 열매가 쌓일수록 서재 나이테가 하나씩 차오른다. 1·4·9·16…개에서 늘어난다.
  const archiveRingCount = Math.min(7, Math.floor(Math.sqrt(fruitCount)))
  const archiveRings = Array.from({ length: archiveRingCount }, (_, index) => ({
    index,
    weight: Math.max(0.22, 0.72 - index * 0.08),
  }))

  const toPostBlockData = (m: any): PostBlockData => ({
    id: m.id,
    content: m.content,
    media: m.meta?.media,
    created_at: m.created_at,
  })

  return (
    <div>
      <TopBar logo={<CoreNullLogo size="sm" />} title="서재" />

      <div className="cn-library-section" style={{ animationDelay: '0ms' }}>
        <HeroBlock
          variant="living"
          background={{
            imageUrl: '/alley/corridor-02.jpg',
            gradient: 'linear-gradient(135deg, #5C4A35 0%, #8A6F52 60%, #D8C4A8 100%)',
          }}
          ring={{ rings: archiveRings }}
          avatar={<span style={{ fontSize: 42 }}>📚</span>}
          doorplate={{
            title: '서재',
            description: `수확된 열매와 기억이 머무는 곳 · 열매 ${fruitCount} · 관심 ${savedCount} · 내 글 ${postCount}`,
          }}
        />
      </div>

      <div className="cn-library-section" style={{ ...styles.tabRow, animationDelay: '90ms' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            style={{ ...styles.tab, ...(activeTab === tab.id ? styles.tabActive : {}) }}
            onClick={() => selectTab(tab.id as Tab)}
          >
            {tab.label}
            {tab.count > 0 && <span style={styles.tabCount}>{tab.count}</span>}
          </button>
        ))}
      </div>

      <div
        key={activeTab}
        className="cn-library-section cn-library-tab-panel"
        style={{ ...styles.body, animationDelay: '180ms' }}
      >
        {/* 발자취 — 집 묶음. 탭하면 방문 방 펼침 */}
        {activeTab === 'footprints' && (
          <div style={styles.list}>
            {footprintGroups.length === 0 ? (
              <Empty
                emoji="👣"
                title="아직 발자취가 없어요"
                text="광장에서 이웃의 방을 만나면 그 길이 여기에 남아요."
                ctaLabel="광장에서 발견하기"
                onCta={() => router.push('/plaza')}
              />
            ) : (
              footprintGroups.map((g) => (
                <FootprintHouseGroup
                  key={g.house_id || g.house_name || g.last_visited_at}
                  group={g}
                  onRoomClick={(roomId) => router.push(`/rooms/${roomId}`)}
                  onHouseClick={(houseId) => {
                    if (houseId) router.push(`/houses/${houseId}/living`)
                  }}
                />
              ))
            )}
          </div>
        )}

        {activeTab === 'saved' && (
          <div>
            {bookmarkError && (
              <p style={styles.bookmarkError} role="alert">{bookmarkError}</p>
            )}
            {(library?.saved_rooms || []).length > 0 && (
              <>
                <div style={styles.subTitle}>관심 방</div>
                <div style={styles.list}>
                  {library.saved_rooms.map((b: any) => (
                    <div
                      key={b.id}
                      style={styles.listItem}
                      onClick={() => router.push(`/rooms/${b.room_id}`)}
                    >
                      <div style={styles.listIcon}>🏠</div>
                      <div style={styles.listInfo}>
                        <div style={styles.listTitle}>{b.corenull_rooms?.room_name || '방'}</div>
                        <div style={styles.listSub}>
                          {[
                            b.corenull_rooms?.corenull_houses?.title,
                            new Date(b.created_at).toLocaleDateString('ko-KR'),
                          ].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={styles.toggleBtn}
                        disabled={bookmarkBusyId === b.id}
                        onClick={(e) => { e.stopPropagation(); void toggleBookmark(b, 'end') }}
                      >
                        종료
                      </button>
                      <span style={styles.listArrow}>›</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            {(library?.saved_posts || []).length > 0 && (
              <>
                <div style={styles.subTitle}>관심 포스트</div>
                <div style={styles.list}>
                  {library.saved_posts.map((b: any) => (
                    <div
                      key={b.id}
                      style={styles.listItem}
                      onClick={() => router.push(`/posts/${b.message_id}`)}
                    >
                      <div style={styles.listIcon}>🔖</div>
                      <div style={styles.listInfo}>
                        <div style={styles.listTitle}>
                          {(b.messages?.content?.slice(0, 30) || '이야기')}
                          {(b.messages?.content?.length || 0) > 30 ? '…' : ''}
                        </div>
                        <div style={styles.listSub}>
                          {new Date(b.created_at).toLocaleDateString('ko-KR')}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={styles.toggleBtn}
                        disabled={bookmarkBusyId === b.id}
                        onClick={(e) => { e.stopPropagation(); void toggleBookmark(b, 'end') }}
                      >
                        종료
                      </button>
                      <span style={styles.listArrow}>›</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            {(library?.ended_bookmarks || []).length > 0 && (
              <>
                <div style={styles.subTitle}>관심종료</div>
                <div style={styles.list}>
                  {library.ended_bookmarks.map((b: any) => (
                    <div
                      key={b.id}
                      style={{ ...styles.listItem, opacity: 0.6 }}
                      onClick={() =>
                        b.room_id
                          ? router.push(`/rooms/${b.room_id}`)
                          : router.push(`/posts/${b.message_id}`)
                      }
                    >
                      <div style={styles.listIcon}>{b.room_id ? '🏠' : '🔖'}</div>
                      <div style={styles.listInfo}>
                        <div style={styles.listTitle}>
                          {b.room_id
                            ? b.corenull_rooms?.room_name || '방'
                            : (b.messages?.content?.slice(0, 30) || '이야기') +
                              ((b.messages?.content?.length || 0) > 30 ? '…' : '')}
                        </div>
                        <div style={styles.listSub}>
                          {[
                            b.corenull_rooms?.corenull_houses?.title,
                            new Date(b.created_at).toLocaleDateString('ko-KR'),
                          ].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={{ ...styles.toggleBtn, color: '#4A5240', borderColor: 'rgba(74,82,64,0.35)' }}
                        disabled={bookmarkBusyId === b.id}
                        onClick={(e) => { e.stopPropagation(); void toggleBookmark(b, 'resume') }}
                      >
                        복구
                      </button>
                      <span style={styles.listArrow}>›</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            {(library?.saved_rooms || []).length === 0 &&
              (library?.saved_posts || []).length === 0 &&
              (library?.ended_bookmarks || []).length === 0 && (
                <Empty
                  emoji="🔖"
                  title="아직 꽂아둔 관심이 없어요"
                  text="마음에 닿은 방과 글을 관심으로 남기면 서재 책장에 모여요."
                  ctaLabel="광장에서 발견하기"
                  onCta={() => router.push('/plaza')}
                />
              )}
          </div>
        )}

        {activeTab === 'posts' && (
          <div style={styles.list}>
            {(library?.my_posts || []).length === 0 ? (
              <Empty
              emoji="📝"
              title="아직 쓴 이야기가 없어요"
              text="첫 이야기를 남기면 내 글 책장이 열리고, 자란 글은 열매로 돌아와요."
              ctaLabel="첫 이야기 쓰기"
              onCta={() => router.push('/write')}
            />
            ) : (
              library.my_posts.map((post: any) => (
                <PostCompactRow
                  key={post.id}
                  post={toPostBlockData(post)}
                  thumbnailUrl={post.meta?.media?.find((m: any) => m.type === 'image')?.url}
                  badges={[
                    ...(post.meta?.archived ? ['보관됨'] : []),
                    ...(post.meta?.reborn_from ? ['재탄생'] : []),
                  ]}
                  onClick={() => router.push(`/posts/${post.id}`)}
                />
              ))
            )}
          </div>
        )}

        {activeTab === 'fruits' && (
          <div style={styles.list}>
            {(library?.harvested_fruits || []).length === 0 ? (
              <Empty
              emoji="🍎"
              title="아직 수확된 열매가 없어요"
              text="씨앗방에서 자란 이야기가 열매가 되면 이곳에 오래 머물러요."
              ctaLabel="거실에서 씨앗 돌보기"
              onCta={() => router.push('/living')}
            />
            ) : (
              library.harvested_fruits.map((fruit: any) => (
                <div key={fruit.id}>
                  <PostCompactRow
                    post={toPostBlockData(fruit)}
                    thumbnailUrl={fruit.meta?.media?.find((m: any) => m.type === 'image')?.url}
                    badges={['🍎 열매']}
                    onClick={() => router.push(`/posts/${fruit.id}`)}
                  />
                  {(fruit.room_name || fruit.harvested_at) && (
                    <div style={{ fontSize: 12, color: '#8a7a63', margin: '2px 4px 6px' }}>
                      {[fruit.room_name, fruit.harvested_at ? `${new Date(fruit.harvested_at).toLocaleDateString('ko-KR')} 서재에 둠` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                  <button
                    type="button"
                    style={styles.toggleBtn}
                    onClick={() => handleReseed(fruit)}
                  >
                    🌱 다시 씨앗으로 심기
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div style={styles.loading}>📚</div>}>
      <LibraryPageContent />
    </Suspense>
  )
}

function Empty({
  emoji,
  title,
  text,
  ctaLabel,
  onCta,
}: {
  emoji: string
  title: string
  text: string
  ctaLabel: string
  onCta: () => void
}) {
  return (
    <div className="cn-library-empty">
      <div className="cn-library-empty-shelves" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <div style={styles.emptyEmoji}>{emoji}</div>
      <h2 style={styles.emptyTitle}>{title}</h2>
      <p style={styles.emptyText}>{text}</p>
      <button type="button" style={styles.emptyCta} onClick={onCta}>
        {ctaLabel}
      </button>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  toggleBtn: {
    fontSize: 11, color: '#C17F3C', background: 'none',
    border: '1px solid rgba(193,127,60,0.3)', borderRadius: 10,
    padding: '3px 8px', cursor: 'pointer', flexShrink: 0, font: 'inherit',
  },
  bookmarkError: {
    fontSize: 12, color: '#8A4B2A', background: 'rgba(138,75,42,0.08)',
    border: '1px solid rgba(138,75,42,0.2)', borderRadius: 10,
    padding: '8px 12px', margin: '0 0 12px',
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '50vh',
    fontSize: 40,
  },
  tabRow: {
    position: 'sticky',
    top: 0,
    width: '100%',
    background: 'rgba(254,252,248,0.95)',
    borderBottom: '1px solid rgba(92,61,46,0.12)',
    display: 'flex',
    zIndex: 50,
    backdropFilter: 'blur(12px)',
  },
  tab: {
    flex: 1,
    padding: '12px 4px',
    border: 'none',
    background: 'none',
    fontSize: 12,
    color: '#9A8470',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderBottom: '2px solid transparent',
    transition: 'all 0.2s',
  },
  tabActive: {
    color: '#2C1810',
    fontWeight: 500,
    borderBottom: '2px solid #C17F3C',
  },
  tabCount: {
    fontSize: 11,
    color: '#C17F3C',
    fontWeight: 600,
    background: 'rgba(193,127,60,0.12)',
    padding: '1px 5px',
    borderRadius: 10,
  },
  errorBox: {
    margin: '48px 16px',
    padding: '32px 24px',
    textAlign: 'center',
    background: '#FEFCF8',
    border: '1px solid rgba(92,61,46,0.12)',
    borderRadius: 16,
  },
  errorEmoji: { fontSize: 40, marginBottom: 12 },
  errorText: { fontSize: 14, color: '#6B5546', lineHeight: 1.6, margin: '0 0 16px' },
  retryButton: {
    border: 'none',
    borderRadius: 999,
    padding: '9px 16px',
    background: '#4A5240',
    color: '#FEFCF8',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyEmoji: { position: 'relative', zIndex: 1, fontSize: 40, marginBottom: 10 },
  emptyTitle: {
    position: 'relative',
    zIndex: 1,
    fontSize: 16,
    color: '#2C1810',
    margin: '0 0 8px',
    fontWeight: 600,
  },
  emptyText: {
    position: 'relative',
    zIndex: 1,
    maxWidth: 360,
    fontSize: 14,
    color: '#7A6655',
    lineHeight: 1.65,
    margin: '0 0 18px',
  },
  emptyCta: {
    position: 'relative',
    zIndex: 1,
    border: 'none',
    borderRadius: 999,
    padding: '10px 18px',
    background: '#4A5240',
    color: '#FEFCF8',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 6px 16px rgba(74,82,64,0.22)',
  },
  body: { padding: '16px' },
  subTitle: {
    fontSize: 11,
    color: '#9A8470',
    letterSpacing: '0.5px',
    textTransform: 'uppercase',
    padding: '8px 4px 6px',
  },
  list: { display: 'flex', flexDirection: 'column', gap: 8 },
  listItem: {
    background: '#FEFCF8',
    borderRadius: 12,
    border: '1px solid rgba(92,61,46,0.12)',
    padding: '12px 14px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    cursor: 'pointer',
  },
  listIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    background: 'rgba(74,82,64,0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
  },
  listInfo: { flex: 1, minWidth: 0 },
  listTitle: {
    fontSize: 13,
    fontWeight: 500,
    color: '#1C1208',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  listSub: { fontSize: 11, color: '#9A8470', marginTop: 2 },
  listArrow: { fontSize: 16, color: '#9A8470' },
}
