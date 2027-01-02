'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type MediaItem = {
  type: 'image' | 'video' | 'audio' | 'pdf' | 'file' | string
  url: string
  file?: string
}

interface MediaRendererProps {
  media: MediaItem[]
  aspect?: '4 / 3' | '1 / 1' | 'fill'
  stopCardClick?: boolean
}

function normalizeItem(m: MediaItem): MediaItem | null {
  if (!m?.url) return null
  const url = m.url
  const lower = url.toLowerCase().split('?')[0]
  let type = (m.type || '').toLowerCase()

  if (type.startsWith('image')) type = 'image'
  else if (type.startsWith('video')) type = 'video'
  else if (type.startsWith('audio')) type = 'audio'
  else if (type === 'pdf' || lower.endsWith('.pdf')) type = 'pdf'
  else if (/\.(mp4|webm|mov|m4v|ogg)$/.test(lower)) type = 'video'
  else if (/\.(jpe?g|png|gif|webp|avif|heic|bmp)$/.test(lower)) type = 'image'
  else if (/\.(mp3|wav|m4a|aac)$/.test(lower)) type = 'audio'
  else if (!type) type = 'file'

  return { ...m, type: type as MediaItem['type'], url }
}

// Size an image inside the full modal stage without cropping (contain).
// Landscape fills the stage width, portrait fills the stage height.
export function containSize(stageW: number, stageH: number, naturalW: number, naturalH: number) {
  if (!stageW || !stageH || !naturalW || !naturalH) return { width: stageW, height: stageH }
  const ratio = Math.min(stageW / naturalW, stageH / naturalH)
  return { width: naturalW * ratio, height: naturalH * ratio }
}

// Pan may only move as far as the zoomed image actually overflows the stage,
// so a wide photo zoomed to 250% stays centred vertically instead of
// drifting into the dark area above/below it.
export function clampPan(
  stageW: number,
  stageH: number,
  naturalW: number,
  naturalH: number,
  scale: number,
  x: number,
  y: number,
) {
  const rendered = containSize(stageW, stageH, naturalW, naturalH)
  const maxX = Math.max(0, (rendered.width * scale - stageW) / 2)
  const maxY = Math.max(0, (rendered.height * scale - stageH) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  }
}

function Thumb({ item, active, onSelect }: { item: MediaItem; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      aria-label="미디어 선택"
      aria-pressed={active}
      style={{
        ...styles.thumbBtn,
        ...(active ? styles.thumbBtnActive : {}),
      }}
    >
      {item.type === 'video' ? (
        <>
          <video src={item.url} muted playsInline preload="metadata" style={styles.thumbMedia} />
          <span style={styles.thumbVideoBadge}>▶</span>
        </>
      ) : (
        <img src={item.url} alt="" loading="lazy" decoding="async" style={styles.thumbMedia} />
      )}
    </button>
  )
}

export default function MediaRenderer({
  media,
  aspect = '4 / 3',
  stopCardClick = true,
}: MediaRendererProps) {
  const [index, setIndex] = useState(0)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const touchX = useRef<number | null>(null)
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 })
  const gesture = useRef<{
    mode: 'none' | 'pan' | 'pinch'
    startX: number
    startY: number
    startDist: number
    startScale: number
    startPanX: number
    startPanY: number
    moved: boolean
  }>({ mode: 'none', startX: 0, startY: 0, startDist: 0, startScale: 1, startPanX: 0, startPanY: 0, moved: false })
  const lastTap = useRef(0)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const naturalRef = useRef<{ w: number; h: number } | null>(null)

  const clampZoom = useCallback((scale: number, x: number, y: number) => {
    const s = Math.min(4, Math.max(1, scale))
    if (s <= 1) return { scale: 1, x: 0, y: 0 }
    const stage = stageRef.current
    const stageW = stage?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800)
    const stageH = stage?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800)
    const natural = naturalRef.current
    const pan = clampPan(stageW, stageH, natural?.w || stageW, natural?.h || stageH, s, x, y)
    return { scale: s, ...pan }
  }, [])

  const resetZoom = useCallback(() => setZoom({ scale: 1, x: 0, y: 0 }), [])
  const toggleZoom = useCallback(() => {
    setZoom((z) => (z.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 }))
  }, [])
  const stepZoom = useCallback(
    (factor: number) => {
      setZoom((z) => clampZoom(z.scale * factor, z.x, z.y))
    },
    [clampZoom],
  )

  useEffect(() => {
    resetZoom()
    naturalRef.current = null
  }, [lightbox, resetZoom])

  // Lock page scroll while the modal is open so the photo owns the viewport.
  useEffect(() => {
    if (lightbox === null) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [lightbox])

  if (!media || media.length === 0) return null

  const normalized = media.map(normalizeItem).filter(Boolean) as MediaItem[]
  const slides = normalized.filter((m) => m.type === 'image' || m.type === 'video')
  const others = normalized.filter((m) => m.type !== 'image' && m.type !== 'video')
  if (slides.length === 0 && others.length === 0) return null

  const safeIndex = slides.length ? Math.min(index, slides.length - 1) : 0
  const current = slides[safeIndex]

  const go = (dir: -1 | 1) => {
    if (slides.length < 2) return
    setIndex((i) => (i + dir + slides.length) % slides.length)
  }

  const goLightbox = useCallback((dir: -1 | 1) => {
    if (slides.length < 2) return
    setLightbox((i) => {
      if (i === null) return 0
      return (i + dir + slides.length) % slides.length
    })
  }, [slides.length])

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX
  }
  const onTouchEndStage = (e: React.TouchEvent) => {
    if (touchX.current == null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) < 40) return
    go(dx < 0 ? 1 : -1)
  }
  const onTouchEndLightbox = (e: React.TouchEvent) => {
    if (zoom.scale > 1) {
      touchX.current = null
      return
    }
    if (touchX.current == null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) < 40) return
    goLightbox(dx < 0 ? 1 : -1)
  }

  useEffect(() => {
    if (lightbox === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
      if (e.key === 'ArrowLeft') goLightbox(-1)
      if (e.key === 'ArrowRight') goLightbox(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox, slides.length, goLightbox])

  const dist = (a: React.Touch, b: React.Touch) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

  const onZoomTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      e.stopPropagation()
      gesture.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        startDist: dist(e.touches[0], e.touches[1]),
        startScale: zoom.scale,
        startPanX: zoom.x,
        startPanY: zoom.y,
        moved: true,
      }
    } else if (e.touches.length === 1 && zoom.scale > 1) {
      e.stopPropagation()
      gesture.current = {
        mode: 'pan',
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startDist: 0,
        startScale: zoom.scale,
        startPanX: zoom.x,
        startPanY: zoom.y,
        moved: false,
      }
    }
  }

  const onZoomTouchMove = (e: React.TouchEvent) => {
    const g = gesture.current
    if (g.mode === 'pinch' && e.touches.length === 2) {
      e.stopPropagation()
      const ratio = dist(e.touches[0], e.touches[1]) / (g.startDist || 1)
      setZoom(clampZoom(g.startScale * ratio, g.startPanX, g.startPanY))
    } else if (g.mode === 'pan' && e.touches.length === 1) {
      e.stopPropagation()
      const dx = e.touches[0].clientX - g.startX
      const dy = e.touches[0].clientY - g.startY
      if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true
      setZoom(clampZoom(g.startScale, g.startPanX + dx, g.startPanY + dy))
    }
  }

  const onZoomTouchEnd = (e: React.TouchEvent) => {
    const g = gesture.current
    if (g.mode !== 'none') e.stopPropagation()
    const wasPinch = g.mode === 'pinch'
    const moved = g.moved
    gesture.current = { ...g, mode: 'none' }
    // double-tap toggle (single finger, no drag)
    if (!wasPinch && !moved && e.changedTouches.length === 1) {
      const now = Date.now()
      if (now - lastTap.current < 320) {
        toggleZoom()
        lastTap.current = 0
      } else {
        lastTap.current = now
      }
    }
  }

  const onZoomWheel = (e: React.WheelEvent) => {
    e.stopPropagation()
    stepZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)
  }

  const onZoomMouseDown = (e: React.MouseEvent) => {
    if (zoom.scale <= 1) return
    e.preventDefault()
    gesture.current = {
      mode: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      startDist: 0,
      startScale: zoom.scale,
      startPanX: zoom.x,
      startPanY: zoom.y,
      moved: false,
    }
  }
  const onZoomMouseMove = (e: React.MouseEvent) => {
    const g = gesture.current
    if (g.mode !== 'pan' || e.buttons !== 1) return
    setZoom(
      clampZoom(g.startScale, g.startPanX + (e.clientX - g.startX), g.startPanY + (e.clientY - g.startY)),
    )
  }
  const onZoomMouseUp = () => {
    if (gesture.current.mode === 'pan') gesture.current = { ...gesture.current, mode: 'none' }
  }

  const guard = (e: React.SyntheticEvent) => {
    if (stopCardClick) e.stopPropagation()
  }

  return (
    <div
      style={{
        ...styles.wrapper,
        ...(aspect === 'fill' ? { height: '100%', display: 'flex', flexDirection: 'column' } : {}),
      }}
      onClick={guard}
    >
      {slides.length > 0 && current && (
        <div
          style={{
            ...styles.stage,
            ...(aspect === 'fill'
              ? { height: '100%', flex: 1, minHeight: 0 }
              : { aspectRatio: aspect }),
          }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEndStage}
        >
          {current.type === 'image' ? (
            <img
              src={current.url}
              alt=""
              loading="lazy"
              decoding="async"
              style={styles.cover}
              onClick={(e) => {
                guard(e)
                setLightbox(safeIndex)
              }}
            />
          ) : (
            <video
              src={current.url}
              style={styles.cover}
              muted
              playsInline
              preload="metadata"
              onClick={(e) => {
                guard(e)
                setLightbox(safeIndex)
              }}
            />
          )}

          {slides.length > 1 && (
            <>
              <button
                type="button"
                style={{ ...styles.chev, left: 6 }}
                onClick={(e) => {
                  guard(e)
                  go(-1)
                }}
              >
                ‹
              </button>
              <button
                type="button"
                style={{ ...styles.chev, right: 6 }}
                onClick={(e) => {
                  guard(e)
                  go(1)
                }}
              >
                ›
              </button>
              <div style={styles.count}>
                {safeIndex + 1}/{slides.length}
              </div>
            </>
          )}
        </div>
      )}

      {/* 점 대신 썸네일 — 여러 장임을 바로 알 수 있게 */}
      {slides.length > 1 && (
        <div style={styles.thumbRow} aria-label="미디어 썸네일">
          {slides.map((item, i) => (
            <Thumb
              key={`${item.url}-${i}`}
              item={item}
              active={i === safeIndex}
              onSelect={() => setIndex(i)}
            />
          ))}
        </div>
      )}

      {others.map((m, idx) => (
        <a
          key={idx}
          href={m.url}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.fileLink}
          onClick={guard}
        >
          <span>{m.type === 'audio' ? '🎵' : m.type === 'pdf' ? '📄' : '📎'}</span>
          <span style={styles.fileName}>{m.file || m.url.split('/').pop()}</span>
        </a>
      ))}

      {lightbox !== null &&
        slides[lightbox] &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          style={styles.overlay}
          onClick={() => setLightbox(null)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEndLightbox}
        >
          <button
            type="button"
            style={styles.close}
            onClick={(e) => {
              e.stopPropagation()
              setLightbox(null)
            }}
          >
            ✕
          </button>
          {slides.length > 1 && (
            <>
              <button
                type="button"
                style={{ ...styles.nav, left: 12 }}
                onClick={(e) => {
                  e.stopPropagation()
                  goLightbox(-1)
                }}
              >
                ‹
              </button>
              <button
                type="button"
                style={{ ...styles.nav, right: 12 }}
                onClick={(e) => {
                  e.stopPropagation()
                  goLightbox(1)
                }}
              >
                ›
              </button>
            </>
          )}
          {slides[lightbox].type === 'image' && (
            <div style={styles.zoomBar} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                style={styles.zoomBtn}
                aria-label="축소"
                onClick={() => stepZoom(1 / 1.4)}
              >
                −
              </button>
              <span style={styles.zoomPct}>{Math.round(zoom.scale * 100)}%</span>
              <button
                type="button"
                style={styles.zoomBtn}
                aria-label="확대"
                onClick={() => stepZoom(1.4)}
              >
                +
              </button>
              {zoom.scale > 1 && (
                <button type="button" style={styles.zoomReset} onClick={resetZoom}>
                  원래대로
                </button>
              )}
            </div>
          )}
          <div style={styles.lbContent} onClick={(e) => e.stopPropagation()}>
            {slides[lightbox].type === 'image' ? (
              <div
                ref={stageRef}
                style={styles.zoomStage}
                onTouchStart={onZoomTouchStart}
                onTouchMove={onZoomTouchMove}
                onTouchEnd={onZoomTouchEnd}
                onWheel={onZoomWheel}
                onMouseDown={onZoomMouseDown}
                onMouseMove={onZoomMouseMove}
                onMouseUp={onZoomMouseUp}
                onMouseLeave={onZoomMouseUp}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  toggleZoom()
                }}
              >
                <img loading="lazy" decoding="async"
                  src={slides[lightbox].url}
                  alt=""
                  draggable={false}
                  onLoad={(e) => {
                    naturalRef.current = {
                      w: e.currentTarget.naturalWidth,
                      h: e.currentTarget.naturalHeight,
                    }
                  }}
                  style={{
                    ...styles.lbImg,
                    transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
                    cursor: zoom.scale > 1 ? 'grab' : 'zoom-in',
                  }}
                />
              </div>
            ) : (
              <video
                src={slides[lightbox].url}
                controls
                autoPlay
                playsInline
                style={styles.lbVideo}
              />
            )}
            {slides.length > 1 && (
              <>
                <div style={styles.lbCount}>
                  {lightbox + 1} / {slides.length}
                </div>
                <div style={styles.lbThumbRow}>
                  {slides.map((item, i) => (
                    <Thumb
                      key={`lb-${item.url}-${i}`}
                      item={item}
                      active={i === lightbox}
                      onSelect={() => setLightbox(i)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>,
        document.body,
        )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: { display: 'flex', flexDirection: 'column', gap: 8 },
  stage: {
    position: 'relative',
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    background: '#1C1208',
  },
  cover: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
    cursor: 'pointer',
  },
  chev: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 28,
    height: 28,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(0,0,0,0.35)',
    color: '#FEFCF8',
    fontSize: 18,
    cursor: 'pointer',
    lineHeight: '28px',
    padding: 0,
    zIndex: 2,
  },
  count: {
    position: 'absolute',
    top: 8,
    right: 8,
    fontSize: 10,
    color: '#FEFCF8',
    background: 'rgba(0,0,0,0.4)',
    padding: '2px 7px',
    borderRadius: 999,
    zIndex: 2,
  },
  thumbRow: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    padding: '0 2px',
    WebkitOverflowScrolling: 'touch',
  },
  thumbBtn: {
    position: 'relative',
    flex: '0 0 auto',
    width: 48,
    height: 48,
    borderRadius: 8,
    border: '2px solid transparent',
    padding: 0,
    overflow: 'hidden',
    cursor: 'pointer',
    background: '#EDE6DC',
  },
  thumbBtnActive: {
    borderColor: '#2C1810',
    boxShadow: '0 0 0 1px rgba(44,24,16,0.15)',
  },
  thumbMedia: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  },
  thumbVideoBadge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    fontSize: 9,
    color: '#FEFCF8',
    background: 'rgba(0,0,0,0.5)',
    borderRadius: 4,
    padding: '1px 3px',
    lineHeight: 1.2,
  },
  fileLink: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: '#5C4A35',
    textDecoration: 'none',
    padding: '8px 10px',
    background: 'rgba(92,61,46,0.06)',
    borderRadius: 10,
  },
  fileName: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  overlay: {
    position: 'fixed',
    inset: 0,
    width: '100vw',
    height: '100dvh',
    background: 'rgba(0,0,0,0.96)',
    // Portalled to <body> and stacked above the header, tab bar and the
    // floating write (pencil) button, which used to sit on top of the photo.
    zIndex: 99999,
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  close: {
    position: 'absolute',
    top: 'max(16px, env(safe-area-inset-top))',
    right: 16,
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.15)',
    color: '#fff',
    fontSize: 16,
    cursor: 'pointer',
    zIndex: 3,
  },
  nav: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 44,
    height: 44,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.15)',
    color: '#fff',
    fontSize: 26,
    cursor: 'pointer',
    zIndex: 3,
  },
  lbContent: {
    width: '100%',
    height: '100dvh',
    boxSizing: 'border-box',
    // Reserve only the control row at the top; the photo gets every
    // remaining pixel of width and height (no side padding shrinking it).
    padding: 'calc(max(16px, env(safe-area-inset-top)) + 48px) 0 max(12px, env(safe-area-inset-bottom))',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
  },
  lbImg: {
    // The img box fills the whole stage and contain centres the photo in
    // it: landscape touches both side edges, portrait touches top/bottom.
    // Scaling this box is what makes 250% visibly fill the screen; before,
    // the stage was only as tall as the photo strip and clipped the zoom.
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
    transformOrigin: 'center center',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  zoomStage: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    touchAction: 'none',
  },
  zoomBar: {
    position: 'absolute',
    top: 'max(16px, env(safe-area-inset-top))',
    left: 16,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    zIndex: 3,
  },
  zoomBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.15)',
    color: '#fff',
    fontSize: 18,
    cursor: 'pointer',
    lineHeight: '36px',
    padding: 0,
  },
  zoomPct: { color: 'rgba(255,255,255,0.85)', fontSize: 12, minWidth: 40, textAlign: 'center' },
  zoomReset: {
    height: 36,
    borderRadius: 999,
    border: 'none',
    background: 'rgba(255,255,255,0.15)',
    color: '#fff',
    fontSize: 12,
    cursor: 'pointer',
    padding: '0 12px',
  },
  lbVideo: { width: '100%', flex: 1, minHeight: 0, objectFit: 'contain' },
  lbCount: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  lbThumbRow: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    maxWidth: '100%',
    paddingBottom: 4,
  },
}
