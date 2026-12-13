// lib/activeHouse.ts
// Owner 1 : House n — 현재 보고 있는 집(컨텍스트) 저장
// Device/Owner와 별개. 없으면 호출부가 houses[0]으로 폴백.

const ACTIVE_HOUSE_KEY = 'corenull_active_house_id'

export function getActiveHouseId(): string {
  if (typeof window === 'undefined') return ''
  const saved = localStorage.getItem(ACTIVE_HOUSE_KEY)
  if (saved) return saved
  const cookieValue = document.cookie.match(
    new RegExp(`(?:^|; )${ACTIVE_HOUSE_KEY}=([^;]+)`)
  )?.[1]
  if (!cookieValue) return ''
  try {
    return decodeURIComponent(cookieValue)
  } catch {
    return cookieValue
  }
}

export function setActiveHouseId(houseId: string): void {
  if (typeof window === 'undefined') return
  if (!houseId) return
  localStorage.setItem(ACTIVE_HOUSE_KEY, houseId)
  // 서버 컴포넌트(마당·거실)가 선택을 복원할 수 있게 쿠키도 함께 심는다
  document.cookie = `${ACTIVE_HOUSE_KEY}=${encodeURIComponent(houseId)}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`
}

export function clearActiveHouseId(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(ACTIVE_HOUSE_KEY)
  document.cookie = `${ACTIVE_HOUSE_KEY}=; path=/; max-age=0; SameSite=Lax`
}

/** houses 목록에서 active를 고른다. 없으면 첫 집. */
export function pickActiveHouse<T extends { id: string }>(houses: T[]): T | null {
  if (!houses.length) return null
  const saved = getActiveHouseId()
  if (saved) {
    const found = houses.find((h) => h.id === saved)
    if (found) return found
  }
  return houses[0]
}
