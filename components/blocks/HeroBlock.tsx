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
      {/* 배경 히어로는 커버와 문패를 하나의 연속된 면으로 덮는다.
          문패 카드는 이 배경 위에 얹혀, 카드 밖에서는 배경이 그대로 보이고
          카드 안으로는 배경이 살짝만 비친다. */}
      <div
        aria-hidden
        style={{
          ...styles.heroBackgroundLayer,
          backgroundImage: background.imageUrl
            ? `url(${background.imageUrl})`
            : background.gradient || DEFAULT_GRADIENT,
          backgroundSize: imagePosition.scale === 1 ? 'cover' : `${imagePosition.scale * 100}%`,
          backgroundPosition: `${imagePosition.x ?? 50}% ${imagePosition.y ?? 50}%`,
        }}
      />
      <div className="bleed-full" style={styles.background}>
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
        <div className="cn-doorplate-time" data-time={timeOfDay ?? undefined} style={styles.doorplateCard}>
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
    isolation: 'isolate',
  },
  /* 커버+문패 전체를 덮는 단일 배경 레이어. 위치·크기가 하나로 계산돼
     경계에서 이미지가 끊기지 않고 문패 뒤까지 그대로 이어진다. */
  heroBackgroundLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    zIndex: 0,
    pointerEvents: 'none',
  },
  background: {
    height: BG_HEIGHT,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    position: 'relative',
    overflow: 'hidden',
    isolation: 'isolate',
    zIndex: 1,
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
    isolation: 'isolate',
    zIndex: 1,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    /* 카드 상단은 나이테 아래쪽과 겹치고, 카드 안쪽 여백이 글자를 나이테 아래로 내린다. */
    paddingTop: 58,
    paddingBottom: 14,
    textAlign: 'center',
  },
  /* 문패 카드: 배경 히어로 위에 얹힌 둥근 사각형.
     시간대 틴트는 globals.css가 담당하고, 약한 블러로 배경이 살짝만 비친다. */
  doorplateCard: {
    position: 'relative',
    zIndex: 1,
    width: 'min(680px, calc(100% - 32px))',
    margin: '0 auto',
    padding: '42px 24px 16px',
    borderRadius: 24,
    border: '1px solid rgba(255,252,245,0.62)',
    boxShadow: '0 14px 34px rgba(28,18,8,0.18), inset 0 1px 0 rgba(255,255,255,0.65)',
    backdropFilter: 'blur(8px) saturate(1.05)',
    WebkitBackdropFilter: 'blur(8px) saturate(1.05)',
  },
  doorplateInner: {
    position: 'relative',
    zIndex: 1,
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
  },
  flag: { fontSize: 12, color: '#7A6650', textShadow: '0 1px 8px rgba(255,248,235,0.8)' },
  title: {
    fontFamily: "'Noto Serif KR', serif",
    fontSize: 20,
    fontWeight: 600,
    color: '#1C1208',
    textShadow: '0 1px 10px rgba(255,248,235,0.85), 0 0 2px rgba(255,248,235,0.7)',
  },
  description: {
    fontSize: 13,
    color: '#4A3826',
    lineHeight: 1.4,
    textShadow: '0 1px 8px rgba(255,248,235,0.85)',
  },
  stats: {
    fontSize: 12,
    color: '#6E5942',
    marginTop: 2,
    textShadow: '0 1px 8px rgba(255,248,235,0.85)',
  },
  cta: {
    marginTop: 6,
    padding: '8px 20px',
    borderRadius: 20,
    border: '1px solid rgba(193,127,60,0.35)',
    background: 'rgba(255,250,240,0.72)',
    color: '#8B5A2B',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
}
