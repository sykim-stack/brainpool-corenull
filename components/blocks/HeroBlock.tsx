'use client'

import { useEffect, useMemo, useState } from 'react'

import {
  getSeasonInfo,
  mixColor,
  rgba,
  weatherPhrase,
  WEATHER_TINT,
  type Rgb,
  type SeasonInfo,
  type WeatherInfo,
} from '@/lib/seasonWeather'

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
  /**
   * 'yard'(기본) = 밖: 비·눈 입자와 안개가 히어로에 그대로 내린다.
   * 'living' = 안: 입자 대신 창가 빛·램프 온기로 날씨를 실내 번역한다.
   * 계절·시간대 틴트와 날씨 문구는 두 변형 모두 동일하게 유지된다.
   */
  variant?: 'yard' | 'living'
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

/* 시간대 글로우: 시간대 = 명도·온도 축. 계절 색조와 합성해 쓴다. */
const GLOW_BY_TIME: Record<TimeOfDay, { color: Rgb; alpha: number }> = {
  morning: { color: { r: 255, g: 214, b: 165 }, alpha: 0.28 },
  day: { color: { r: 255, g: 244, b: 194 }, alpha: 0.18 },
  evening: { color: { r: 255, g: 160, b: 110 }, alpha: 0.26 },
  night: { color: { r: 160, g: 180, b: 255 }, alpha: 0.16 },
}

const DEFAULT_GRADIENT = 'linear-gradient(135deg, #4A5240 0%, #7A8C6E 60%, #C8D5B9 100%)'
const RING_SIZE = 184
const BG_HEIGHT = 220

export default function HeroBlock({
  variant = 'yard',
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

  // 시간대·계절 틴트는 마운트 후에만 적용해 hydration 불일치를 피한다.
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | null>(null)
  const [season, setSeason] = useState<SeasonInfo | null>(null)
  useEffect(() => {
    const update = () => {
      const now = new Date()
      setTimeOfDay(getTimeOfDay(now.getHours()))
      setSeason(getSeasonInfo(now))
    }
    update()
    const timer = window.setInterval(update, 10 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])

  // 날씨: 진입 시 1회만 비동기 후적용한다. 실패하면 계절+시간대만으로
  // 완성된 화면이다. 재시도 루프 없음. 발견 카드·창문 불은 건드리지 않는다.
  const [weather, setWeather] = useState<WeatherInfo | null>(null)
  useEffect(() => {
    let cancelled = false
    fetch('/api/corenull/weather')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json && json.data) setWeather(json.data as WeatherInfo)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // 탭이 비활성이면 입자 애니메이션을 멈춘다.
  const [particlesPaused, setParticlesPaused] = useState(false)
  useEffect(() => {
    const onVisibility = () => setParticlesPaused(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // 글로우 합성: 시간대 색에 계절 색조를 섞고, 맑은 낮이면 살짝 강하게.
  const glowBackground = useMemo(() => {
    if (!timeOfDay) return undefined
    const glow = GLOW_BY_TIME[timeOfDay]
    const color = season ? mixColor(glow.color, season.color, 0.45) : glow.color
    const alpha =
      weather?.condition === 'clear' && timeOfDay === 'day'
        ? Math.min(glow.alpha + 0.08, 0.34)
        : glow.alpha
    return rgba(color, alpha)
  }, [timeOfDay, season, weather])

  return (
    <div style={styles.wrapper} data-variant={variant}>
      {/* 배경 히어로는 커버와 문패를 하나의 연속된 면으로 덮는다.
          문패는 사각형 카드가 아니라 이 배경 위에 얹힌 반투명 층이라,
          배경이 문패 뒤까지 이어져 살며시 비친다. */}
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
            ...(glowBackground ? { background: glowBackground } : {}),
          }}
        />
        {/* 날씨 층: 배경 위·문패 아래 층위, 히어로(커버) 영역 한정.
            마당(밖)은 비·눈·안개 입자 그대로, 거실(안)은 창가 빛·램프
            온기로 번역한다 — 실내에 비가 내리지 않게.
            reduced-motion에서는 globals.css가 움직임을 끈다(거실 빛은
            정지 상태로 남고, 마당 입자는 사라진다). */}
        {weather &&
          (variant === 'living' ? (
            <IndoorWeatherLight
              condition={weather.condition}
              timeOfDay={timeOfDay}
              paused={particlesPaused}
            />
          ) : (
            <WeatherParticles condition={weather.condition} paused={particlesPaused} />
          ))}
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

      {/* 문패 반투명 층: 시간대 틴트(globals.css, 알파 0.58~0.80)가
          문패 영역 전체를 덮고, 약한 블러로 배경 형태가 은은히 비친다. */}
      <div
        className="bleed-full cn-doorplate-time"
        data-time={timeOfDay ?? undefined}
        data-season={season?.season}
        data-weather={weather?.condition}
        style={styles.doorplate}
      >
        {/* 계절 색조 한 겹 (알파 ≤ 0.15, 문패 가독성 우선) */}
        {season && (
          <div
            aria-hidden
            className="cn-season-tint"
            style={{
              ...styles.tintOverlay,
              background: `linear-gradient(180deg, ${rgba(season.color, 0.15)} 0%, ${rgba(season.color, 0.08)} 100%)`,
            }}
          />
        )}
        {/* 날씨 색조 한 겹 (흐림 채도 낮춤, 비 차갑게 등) */}
        {weather && WEATHER_TINT[weather.condition] && (
          <div
            aria-hidden
            className="cn-weather-tint"
            style={{
              ...styles.tintOverlay,
              background: WEATHER_TINT[weather.condition] as string,
            }}
          />
        )}
        <div style={styles.doorplateInner}>
          {doorplate.langFlag && <div style={styles.flag}>{doorplate.langFlag}</div>}
          <div style={styles.title}>{doorplate.title}</div>
          {doorplate.description && <div style={styles.description}>{doorplate.description}</div>}
          {stats && <div style={styles.stats}>{stats}</div>}
          {weather && <div style={styles.weatherPhrase}>{weatherPhrase(weather)}</div>}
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

/**
 * 거실 실내 날씨 번역 층. 입자 대신 빛으로 읽는다.
 * - 비: 창가 흐린 빛 + 램프 온기
 * - 눈: 창가 밝은 반사 + 바닥 반사 띠
 * - 안개: 창가에 뿌옇게 번진 빛 (실내에 안개 띠를 깔지 않는다)
 * - 맑음(낮): 기울어 들어오는 햇살 띠 / 흐림: 부드러운 창빛
 * - 밤: 날씨와 무관하게 램프 온기가 주인공, 창빛은 차갑게 가라앉는다
 * 그라데이션 2~4겹뿐이라 모바일에서도 가볍고, 움직임은 opacity·transform만 쓴다.
 * 세부 색·세기·애니메이션은 globals.css의 .cn-indoor-* 규칙이 맡는다.
 */
function IndoorWeatherLight({
  condition,
  timeOfDay,
  paused,
}: {
  condition: WeatherInfo['condition']
  timeOfDay: TimeOfDay | null
  paused: boolean
}) {
  return (
    <div
      aria-hidden
      className={`cn-indoor-weather${paused ? ' cn-indoor-paused' : ''}`}
      data-condition={condition}
      data-time={timeOfDay ?? undefined}
    >
      <span className="cn-indoor-window" />
      {condition === 'clear' && timeOfDay !== 'night' && (
        <span className="cn-indoor-shaft" />
      )}
      {condition === 'snow' && <span className="cn-indoor-floor" />}
      <span className="cn-indoor-lamp" />
    </div>
  )
}

/**
 * 날씨 입자 층. 비 빗줄기 / 눈 눈송이 / 안개 그라데이션.
 * 개수 상한 40 이하, CSS 애니메이션만 사용, pointer-events 없음.
 * 모바일에서는 globals.css가 일부 입자를 숨겨 밀도를 낮춘다.
 * 배치는 인덱스 기반 결정적 의사난수라 리렌더에도 흔들리지 않는다.
 */
function WeatherParticles({
  condition,
  paused,
}: {
  condition: WeatherInfo['condition']
  paused: boolean
}) {
  const particles = useMemo(() => {
    if (condition !== 'rain' && condition !== 'snow') return []
    const count = condition === 'rain' ? 36 : 28
    return Array.from({ length: count }, (_, i) => {
      const rand = (salt: number) => {
        const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
        return x - Math.floor(x)
      }
      return {
        left: rand(1) * 100,
        delay: -rand(2) * 4,
        duration:
          condition === 'rain' ? 0.7 + rand(3) * 0.5 : 5 + rand(3) * 5,
        size: condition === 'rain' ? 10 + rand(4) * 10 : 3 + rand(4) * 4,
        drift: (rand(5) - 0.5) * 40,
        opacity: 0.35 + rand(6) * 0.45,
      }
    })
  }, [condition])

  if (condition === 'fog') {
    return <div aria-hidden className="cn-weather-fog" />
  }
  if (particles.length === 0) return null

  return (
    <div
      aria-hidden
      className={`cn-weather-particles${paused ? ' cn-weather-paused' : ''}`}
    >
      {particles.map((p, i) => (
        <span
          key={i}
          className={condition === 'rain' ? 'cn-rain-drop' : 'cn-snow-flake'}
          style={
            {
              left: `${p.left}%`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              opacity: p.opacity,
              ...(condition === 'rain'
                ? { height: p.size }
                : { width: p.size, height: p.size }),
              '--cn-drift': `${p.drift}px`,
            } as unknown as React.CSSProperties
          }
        />
      ))}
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
    /* 문패 아래 집 전환 목록이 다음 섹션(골목 카드 등) 위로 떠야 한다.
       isolation만으로는 층위가 auto라 뒤 섹션의 변환·z-index 요소가
       목록을 덮어 둘째 집이 잘렸다. 탭바(100)·플로팅(150) 아래로 둔다. */
    zIndex: 40,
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
  /* 문패 층: 나이테 아래쪽과 겹치는 영역부터 시작하되, 글자는
     나이테 절반 + 여백만큼 내려 나이테 아래에 위치한다. */
  doorplate: {
    position: 'relative',
    isolation: 'isolate',
    zIndex: 1,
    width: '100vw',
    left: '50%',
    marginLeft: '-50vw',
    paddingTop: RING_SIZE / 2 + 10,
    paddingBottom: 16,
    textAlign: 'center',
    backdropFilter: 'blur(5px) saturate(1.05)',
    WebkitBackdropFilter: 'blur(5px) saturate(1.05)',
  },
  doorplateInner: {
    position: 'relative',
    zIndex: 1,
    width: 'min(680px, calc(100% - 32px))',
    margin: '0 auto',
    padding: '0 24px',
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
  weatherPhrase: {
    fontSize: 12,
    color: '#7A6650',
    textShadow: '0 1px 8px rgba(255,248,235,0.85)',
  },
  /* 계절·날씨 색조 오버레이: 문패 글자 아래, 시간대 틴트 위 */
  tintOverlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 0,
    pointerEvents: 'none',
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
