'use client'

import { useEffect, useState } from 'react'

import RingBlock, { RingData } from './RingBlock'

export interface HeroBackground {
  imageUrl?: string | null
  gradient?: string
  position?: { x?: number; y?: number; scale?: number } | null
}

export interface HeroDoorplate {
  langFlag?: string
  title: string
  description?: string | null
  since?: string | null
  roomCount?: number
  neighborCount?: number
  cta?: {
    label: string
    onClick: () => void
    disabled?: boolean
  }
}

export interface HeroBlockProps {
  background: HeroBackground
  ring: RingData
  avatar?: React.ReactNode
  doorplate: HeroDoorplate
  heroControls?: React.ReactNode
  avatarControls?: React.ReactNode
  /** 마당 전용: 집 전환·문패 수정 등 손잡이 (문패 아래) */
  doorplateHandles?: React.ReactNode
}

type TimeOfDay = 'morning' | 'day' | 'evening' | 'night'

function getTimeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 10) return 'morning'
  if (hour >= 10 && hour < 17) return 'day'
  if (hour >= 17 && hour < 21) return 'evening'
  return 'night'
}

const GLOW_BY_TIME: Record<TimeOfDay, string> = {
  morning: 'rgba(255,214,165,0.28)',
  day: 'rgba(255,244,194,0.18)',
  evening: 'rgba(255,160,110,0.26)',
  night: 'rgba(160,180,255,0.16)',
}

const DEFAULT_GRADIENT = 'linear-gradient(135deg, #4A5240 0%, #7A8C6E 60%, #C8D5B9 100%)'
const RING_SIZE = 184
const BG_HEIGHT = 220

export default function HeroBlock({
  background,
  ring,
  avatar,
  doorplate,
  heroControls,
  avatarControls,
  doorplateHandles,
}: HeroBlockProps) {
  const stats = [doorplate.since, formatCount(doorplate.roomCount, '방'), formatCount(doorplate.neighborCount, '이웃')]
    .filter(Boolean)
    .join(' · ')
  const imagePosition = { x: 50, y: 50, scale: 1, ...(background.position || {}) }

  // 시간대 틴트는 마운트 후에만 적용해 hydration 불일치를 피한다.
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | null>(null)
  useEffect(() => {
    const update = () => setTimeOfDay(getTimeOfDay(new Date().getHours()))
    update()
    const timer = window.setInterval(update, 10 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div style={styles.wrapper}>
      <div
        className="bleed-full"
        style={{
          ...styles.background,
          backgroundImage: background.imageUrl
            ? `url(${background.imageUrl})`
            : background.gradient || DEFAULT_GRADIENT,
          backgroundSize: imagePosition.scale === 1 ? 'cover' : `${imagePosition.scale * 100}%`,
          backgroundPosition: `${imagePosition.x ?? 50}% ${imagePosition.y ?? 50}%`,
        }}
      >
        <div style={styles.backgroundShade} />
        <div
          style={{
            ...styles.backgroundGlow,
            ...(timeOfDay ? { background: GLOW_BY_TIME[timeOfDay] } : {}),
          }}
        />
        {heroControls && <div style={styles.heroControls}>{heroControls}</div>}
      </div>

      <div style={styles.ringHolder}>
        <div
          className="cn-avatar-edit-zone"
          tabIndex={0}
          style={{ position: 'relative', width: RING_SIZE, height: RING_SIZE, outline: 'none' }}
        >
          <RingBlock data={ring} size={RING_SIZE} centerContent={avatar} />
          {avatarControls && (
            <div
              style={styles.avatarControlsSlot}
              onClick={(e) => e.stopPropagation()}
            >
              {avatarControls}
            </div>
          )}
        </div>
      </div>

      <div className="bleed-full" style={styles.doorplate}>
        {background.imageUrl && (
          <div
            aria-hidden
            style={{
              ...styles.doorplatePhoto,
              backgroundImage: `url(${background.imageUrl})`,
              backgroundSize: imagePosition.scale === 1 ? 'cover' : `${imagePosition.scale * 100}%`,
              backgroundPosition: `${imagePosition.x ?? 50}% ${imagePosition.y ?? 50}%`,
            }}
          />
        )}
        <div aria-hidden className="cn-doorplate-time" data-time={timeOfDay ?? undefined} style={styles.doorplateTint} />
        <div style={styles.doorplateInner}>
          {doorplate.langFlag && <div style={styles.flag}>{doorplate.langFlag}</div>}
          <div style={styles.title}>{doorplate.title}</div>
          {doorplate.description && <div style={styles.description}>{doorplate.description}</div>}
          {stats && <div style={styles.stats}>{stats}</div>}
          {doorplate.cta && (
            <button
              type="button"
              style={{
                ...styles.cta,
                ...(doorplate.cta.disabled ? { opacity: 0.5, cursor: 'default' } : {}),
              }}
              onClick={doorplate.cta.onClick}
              disabled={doorplate.cta.disabled}
            >
              {doorplate.cta.label}
            </button>
          )}
          {doorplateHandles}
        </div>
      </div>
    </div>
  )
}

function formatCount(n: number | undefined | null, label: string) {
  if (n === undefined || n === null) return ''
  return `${label} ${n}${label === '방' ? '개' : ''}`
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    position: 'relative',
  },
  background: {
    height: BG_HEIGHT,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
  },
  backgroundShade: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(180deg, rgba(15,25,20,0.08) 0%, rgba(15,25,20,0.02) 46%, rgba(15,25,20,0.32) 100%)',
    pointerEvents: 'none',
  },
  backgroundGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    right: -70,
    top: -100,
    borderRadius: '50%',
    background: 'rgba(255,244,194,0.18)',
    filter: 'blur(18px)',
    pointerEvents: 'none',
  },
  heroControls: {
    position: 'absolute',
    inset: 0,
    zIndex: 3,
    pointerEvents: 'none',
  },
  avatarControlsSlot: {
    position: 'absolute',
    right: 0,
    bottom: 20,
    zIndex: 30,
    pointerEvents: 'auto',
  },
  ringHolder: {
    position: 'absolute',
    top: BG_HEIGHT - RING_SIZE / 2,
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 10,
  },
  doorplate: {
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
    zIndex: 1,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    paddingTop: RING_SIZE / 2 + 10,
    paddingBottom: 16,
    textAlign: 'center',
    /* 배경은 globals.css의 .cn-doorplate-time 시간대 그라데이션이 담당 */
    borderBottom: '1px solid rgba(193,127,60,0.18)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
  },
  /* 커버 이미지를 문패 배경으로 연장해 경계를 흐린다. 반투명 틴트 아래에서 살짝 비친다. */
  doorplatePhoto: {
    position: 'absolute',
    inset: -28,
    zIndex: 0,
    filter: 'blur(20px) saturate(1.05)',
    transform: 'scale(1.08)',
    opacity: 0.6,
    pointerEvents: 'none',
  },
  doorplateTint: {
    position: 'absolute',
    inset: 0,
    zIndex: 0,
    pointerEvents: 'none',
  },
  doorplateInner: {
    position: 'relative',
    zIndex: 1,
    maxWidth: 960,
    margin: '0 auto',
    paddingLeft: 20,
    paddingRight: 20,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
  },
  flag: { fontSize: 12, color: '#9A8470' },
  title: {
    fontFamily: "'Noto Serif KR', serif",
    fontSize: 20,
    fontWeight: 600,
    color: '#1C1208',
  },
  description: {
    fontSize: 13,
    color: '#5C4A35',
    lineHeight: 1.4,
  },
  stats: {
    fontSize: 12,
    color: '#9A8470',
    marginTop: 2,
  },
  cta: {
    marginTop: 6,
    padding: '8px 20px',
    borderRadius: 20,
    border: '1px solid rgba(193,127,60,0.35)',
    background: 'rgba(193,127,60,0.1)',
    color: '#8B5A2B',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
}
