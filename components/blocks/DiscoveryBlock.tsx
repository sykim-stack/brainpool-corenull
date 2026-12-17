'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * DiscoveryBlock — 발견 층 (CoreHub Opportunity 카드)
 * 마당(오늘의 발견)과 내 거실(거실에 남은 발견)이 같은 카드를 공유한다.
 * 어느 쪽에서 닫아도 onDismiss가 같은 Opportunity를 소비하므로
 * 다른 쪽에서는 다시 보이지 않는다 (중복 표시 없음).
 */

export interface DiscoveryItem {
  id: string
  label: string
  houseId?: string
  roomId?: string
}

export default function DiscoveryBlock({
  discoveries = [],
  onDismiss,
  onClick,
  title = '✨ 오늘의 발견',
}: {
  discoveries?: DiscoveryItem[]
  onDismiss?: (id: string) => void
  onClick?: (item: DiscoveryItem) => void
  title?: string
}) {
  // 발견 카드 닫기 애니메이션: 소비(PATCH)는 즉시 호출하고 화면 제거만 지연한다.
  const [visibleDiscoveries, setVisibleDiscoveries] = useState<DiscoveryItem[]>(discoveries)
  const [closingIds, setClosingIds] = useState<Set<string>>(new Set())
  const closingRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    setVisibleDiscoveries((prev) => {
      const prevIds = new Set(prev.map((d) => d.id))
      const kept = prev.filter(
        (d) => closingRef.current.has(d.id) || discoveries.some((x) => x.id === d.id),
      )
      const added = discoveries.filter((d) => !prevIds.has(d.id))
      return [...kept, ...added]
    })
  }, [discoveries])

  const handleDismiss = (id: string) => {
    if (closingRef.current.has(id)) return
    onDismiss?.(id)
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setVisibleDiscoveries((prev) => prev.filter((d) => d.id !== id))
      return
    }
    closingRef.current.add(id)
    setClosingIds(new Set(closingRef.current))
    window.setTimeout(() => {
      closingRef.current.delete(id)
      setClosingIds(new Set(closingRef.current))
      setVisibleDiscoveries((prev) => prev.filter((d) => d.id !== id))
    }, 320)
  }

  if (visibleDiscoveries.length === 0) return null

  return (
    <section style={styles.discoverySection}>
      <div style={styles.discoveryTitle}>{title}</div>
      <div style={styles.discoveryList}>
        {visibleDiscoveries.map((d, i) => {
          const closing = closingIds.has(d.id)
          return (
            <div
              key={d.id}
              className={closing ? 'cn-discovery-card cn-discovery-card-closing' : 'cn-discovery-card'}
              style={{
                ...styles.discoveryCard,
                animationDelay: closing ? '0ms' : `${i * 70}ms`,
              }}
            >
              {onClick && (d.roomId || d.houseId) ? (
                <button
                  type="button"
                  style={{ ...styles.discoveryText, ...styles.discoveryGo }}
                  onClick={() => onClick(d)}
                >
                  {d.label} <span aria-hidden>›</span>
                </button>
              ) : (
                <span style={styles.discoveryText}>{d.label}</span>
              )}
              <button style={styles.discoveryDismiss} onClick={() => handleDismiss(d.id)}>✕</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  discoverySection: { padding: '0 16px 4px' },
  discoveryTitle: { fontSize: 13, fontWeight: 600, color: '#2C1810', marginBottom: 8 },
  discoveryList: { display: 'flex', flexDirection: 'column', gap: 8 },
  discoveryCard: {
    background: 'linear-gradient(135deg, rgba(193,127,60,0.08), rgba(74,82,64,0.06))',
    border: '1px solid rgba(193,127,60,0.2)',
    borderRadius: 12,
    padding: '12px 14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  discoveryText: { fontSize: 13, color: '#2C1810', lineHeight: 1.5, flex: 1 },
  discoveryGo: {
    background: 'none', border: 'none', padding: 0, cursor: 'pointer',
    textAlign: 'left', fontFamily: 'inherit',
  },
  discoveryDismiss: {
    background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: '#9A8470',
    padding: '0 0 0 8px', flexShrink: 0,
  },
}
