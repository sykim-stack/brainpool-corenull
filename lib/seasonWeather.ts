// lib/seasonWeather.ts
// 마당 계절·날씨 층의 판정 유틸.
//
// 축 분리 원칙:
// - 시간대 = 명도·온도 (HeroBlock의 data-time, globals.css 문패 틴트)
// - 계절   = 색조 (이 파일, data-season + 낮은 알파 오버레이)
// - 날씨   = 배경 기운 (입자·색조·문구 한 줄)
//
// 우선순위: 발견 카드 > 창문 불 > 나이테·씨앗 > 날씨 > 계절·시간대.
// 이 층은 배경에만 얹히고, 위 층들의 표시·순서·판정을 건드리지 않는다.

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface SeasonInfo {
  /** 가장 가까운 계절 (data-season 속성용) */
  season: Season
  /** 연중 일수 기반 연속 보간된 계절 색조 */
  color: Rgb
}

/**
 * 계절 색조 앵커. 연중 일수(day-of-year) 지점마다 대표 색을 두고
 * 그 사이를 선형 보간해, 날짜가 바뀌어도 색이 갑자기 튀지 않게 한다.
 * 겨울 앵커는 연말(355일)과 연초를 잇기 위해 순환 보간한다.
 */
const SEASON_ANCHORS: Array<{ day: number; season: Season; color: Rgb }> = [
  { day: 80, season: 'spring', color: { r: 176, g: 216, b: 168 } }, // 봄: 연둣빛·벚꽃 기운
  { day: 172, season: 'summer', color: { r: 116, g: 202, b: 192 } }, // 여름: 청록
  { day: 266, season: 'autumn', color: { r: 232, g: 164, b: 110 } }, // 가을: 단풍빛
  { day: 355, season: 'winter', color: { r: 188, g: 204, b: 236 } }, // 겨울: 서릿빛
]

const YEAR_DAYS = 365

function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0)
  const diff = date.getTime() - start.getTime()
  return Math.floor(diff / 86400000)
}

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t)
}

/**
 * 보는 사람의 로컬 날짜 기준 계절 판정.
 * 마당은 보는 사람의 시간으로 산다는 시간대 틴트와 같은 원칙이다.
 * (해외에서는 4계절이 약할 수 있어, 그 경우 날씨 층이 주 표현이 된다.)
 */
export function getSeasonInfo(date: Date = new Date()): SeasonInfo {
  const day = dayOfYear(date)
  const anchors = SEASON_ANCHORS

  // 현재 일수가 속한 구간 찾기 (겨울→봄 구간은 연도를 순환)
  for (let i = 0; i < anchors.length; i++) {
    const current = anchors[i]
    const next = anchors[(i + 1) % anchors.length]
    const startDay = current.day
    const endDay = next.day > startDay ? next.day : next.day + YEAR_DAYS
    const probe = day >= startDay ? day : day + YEAR_DAYS
    if (probe >= startDay && probe < endDay) {
      const t = (probe - startDay) / (endDay - startDay)
      return {
        // 구간 절반을 넘으면 다음 계절 이름으로 읽는다
        season: t < 0.5 ? current.season : next.season,
        color: {
          r: lerp(current.color.r, next.color.r, t),
          g: lerp(current.color.g, next.color.g, t),
          b: lerp(current.color.b, next.color.b, t),
        },
      }
    }
  }

  // 도달할 수 없지만 타입 안전을 위해 겨울로 폴백
  return { season: 'winter', color: anchors[3].color }
}

export function rgba(color: Rgb, alpha: number): string {
  return `rgba(${color.r},${color.g},${color.b},${alpha})`
}

/** 두 색을 t 비율로 섞는다 (시간대 글로우 × 계절 색조 합성용). */
export function mixColor(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  }
}

// ── 날씨 ──────────────────────────────────────────────────────────────

/** 내부 표준형. 소스(Open-Meteo 등)를 바꿔도 이 형태만 유지하면 된다. */
export type WeatherCondition = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog'

export interface WeatherInfo {
  condition: WeatherCondition
  tempC: number | null
  isDay: boolean
  /** 표시용 지역명. 폴백이면 '서울'로 정직하게 표시한다. */
  city: string | null
  source: 'ip' | 'fallback'
}

/**
 * 문패 문구 한 줄. 기온 숫자는 넣지 않는다 — 마당은 날씨 앱이 아니다.
 * 지역명이 있으면 앞에 붙여 남의 날씨를 내 날씨인 척하지 않는다.
 */
export const WEATHER_PHRASES: Record<WeatherCondition, string> = {
  clear: '오늘은 맑아요',
  cloudy: '오늘은 흐려요',
  rain: '오늘은 비가 와요',
  snow: '오늘은 눈이 와요',
  fog: '오늘은 안개가 꼈어요',
}

export function weatherPhrase(weather: WeatherInfo): string {
  const phrase = WEATHER_PHRASES[weather.condition]
  return weather.city ? `${weather.city} · ${phrase}` : phrase
}

/**
 * 날씨 색조 오버레이. 문패 가독성을 해치지 않는 낮은 알파만 쓴다.
 * 맑음은 오버레이 없이 글로우만 살짝 강하게 한다(HeroBlock에서 처리).
 */
export const WEATHER_TINT: Record<WeatherCondition, string | null> = {
  clear: null,
  cloudy: 'rgba(148,152,150,0.10)', // 채도를 낮추는 회색 기운
  rain: 'rgba(96,124,158,0.12)', // 차갑고 어두운 기운
  snow: 'rgba(238,244,252,0.12)', // 밝은 눈빛
  fog: 'rgba(226,230,228,0.14)', // 뿌연 기운
}
