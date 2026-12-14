// app/api/corenull/weather/route.js
// 마당 날씨 프록시. 클라이언트는 날씨 소스를 직접 부르지 않고 이 서버
// 경로를 경유한다. 이유: IP geo 헤더는 서버에서만 읽히고, 캐싱을
// 일원화하며, 소스 교체(Open-Meteo → 기상청 등)를 어댑터 안에 숨긴다.
//
// 위치: 로그인리스 철학대로 권한 팝업을 띄우지 않는다.
// Vercel IP geo 헤더(x-vercel-ip-*)의 도시 단위 대략 위치를 쓰고,
// 없으면 서울로 폴백하되 지역명을 '서울'로 정직하게 표시한다.
//
// 실패하면 { data: null }을 200으로 돌려준다. 날씨 층은 덧입히는
// 층이라, 없으면 계절+시간대만으로 완성된 화면이어야 한다.

export const dynamic = 'force-dynamic'

const SEOUL = { lat: 37.6, lon: 127.0, city: '서울' }
const CACHE_TTL_MS = 30 * 60 * 1000

// 지역 격자(위경도 소수 1자리) 단위 서버 메모리 캐시.
// 응답 자체는 IP마다 다르므로 CDN 캐시는 쓰지 않는다(no-store).
const cache = new Map()

function parseCoord(value, min, max) {
  const n = Number.parseFloat(value)
  if (!Number.isFinite(n) || n < min || n > max) return null
  return Math.round(n * 10) / 10
}

function resolveLocation(request) {
  const headers = request.headers
  const lat = parseCoord(headers.get('x-vercel-ip-latitude'), -90, 90)
  const lon = parseCoord(headers.get('x-vercel-ip-longitude'), -180, 180)
  if (lat === null || lon === null) {
    return { ...SEOUL, source: 'fallback' }
  }
  let city = headers.get('x-vercel-ip-city') || null
  if (city) {
    try {
      city = decodeURIComponent(city)
    } catch {
      // 디코딩 실패 시 원본 그대로
    }
  }
  return { lat, lon, city, source: 'ip' }
}

// Open-Meteo weather_code → 내부 표준형 어댑터.
// 소스를 바꾸면 이 함수만 교체하면 된다.
function toCondition(code) {
  if (code === 0 || code === 1) return 'clear'
  if (code === 2 || code === 3) return 'cloudy'
  if (code === 45 || code === 48) return 'fog'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow'
  if (
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)
  ) {
    return 'rain'
  }
  return 'cloudy'
}

async function fetchWeather(lat, lon) {
  const key = `${lat},${lon}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data

  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,weather_code,is_day&timezone=auto'
  const res = await fetch(url, {
    signal: AbortSignal.timeout(4000),
    headers: { accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`open-meteo ${res.status}`)
  const json = await res.json()
  const current = json && json.current
  if (!current || typeof current.weather_code !== 'number') {
    throw new Error('open-meteo: no current')
  }
  const data = {
    condition: toCondition(current.weather_code),
    tempC:
      typeof current.temperature_2m === 'number' ? current.temperature_2m : null,
    isDay: current.is_day === 1,
  }
  cache.set(key, { at: Date.now(), data })
  return data
}

export async function GET(request) {
  const location = resolveLocation(request)
  try {
    const weather = await fetchWeather(location.lat, location.lon)
    return Response.json(
      {
        data: {
          ...weather,
          city: location.city,
          source: location.source,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    // 날씨 실패는 조용히 계절만 표시한다. 마당이 날씨 때문에 늦거나
    // 비어 보이면 안 된다.
    return Response.json(
      { data: null },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
