// lib/ownerKey.ts
// Owner = 사람의 지속적 정체성 (House·Membership 귀속)
// Device ≠ Owner. Device는 접속 환경일 뿐이다.
//
// 규칙:
// - getOwnerKey()는 Owner를 새로 만들지 않는다.
// - Owner가 없으면 빈 문자열을 반환한다 → 호출부가 복구/신규를 확정해야 한다.
// - 기존 사용자 호환: corenull_owner_key가 없고 corenull_device_id만 있으면
//   그 device_id를 한 번 Owner로 승격한다 (기존 House 보존).

const OWNER_KEY = 'corenull_owner_key'
const DEVICE_ID_KEY = 'corenull_device_id'

let _cached: string = ''

// 서버 컴포넌트(거실 등)는 localStorage를 볼 수 없어 쿠키로도 동기화한다.
// 클라이언트에서 심는 쿠키라 httpOnly는 불가하다. owner_key 자체가
// 기존에도 localStorage에 평문으로 있던 값이라 노출 수준은 동일하다.
function readOwnerCookie(): string {
  if (typeof document === 'undefined') return ''
  const raw = document.cookie.match(new RegExp(`(?:^|; )${OWNER_KEY}=([^;]+)`))?.[1]
  if (!raw) return ''
  try { return decodeURIComponent(raw) } catch { return raw }
}

// 브라우저가 저장소를 정리해도 집 연결이 풀리지 않게 영속 저장을 요청한다.
function requestPersistentStorage(): void {
  try { void navigator.storage?.persist?.() } catch { /* 무시 */ }
}

function syncOwnerCookie(ownerKey: string): void {
  if (typeof document === 'undefined' || !ownerKey) return
  document.cookie = `${OWNER_KEY}=${encodeURIComponent(ownerKey)}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`
}

/**
 * 저장된 Owner ID를 반환한다. 없으면 ''.
 * 새 UUID를 만들지 않는다.
 */
export function getOwnerKey(): string {
  if (typeof window === 'undefined') return ''
  if (_cached) return _cached

  const existing = localStorage.getItem(OWNER_KEY)
  if (existing) {
    _cached = existing
    syncOwnerCookie(existing)
    requestPersistentStorage()
    return _cached
  }

  // localStorage가 정리됐어도 쿠키(1년)에 키가 남아 있으면 복원한다.
  // 쿠키는 지금까지 쓰기만 하고 읽지 않아, 저장소 정리 시 집이 풀려 보였다.
  const fromCookie = readOwnerCookie()
  if (fromCookie) {
    localStorage.setItem(OWNER_KEY, fromCookie)
    _cached = fromCookie
    requestPersistentStorage()
    return _cached
  }

  // 기존 사용자 호환: device_id만 있으면 한 번 Owner로 승격
  // (지금까지 owner_key === device_id였으므로 기존 House를 잃지 않음)
  const legacyDevice = localStorage.getItem(DEVICE_ID_KEY)
  // 이 수정 이후 새로 만들어진 device_id는 집 소유 키였던 적이 없으므로 승격하지 않는다.
  // (저장소 정리 뒤 자동 생성된 device_id를 승격하면 빈 집 만들기 화면으로 빠진다)
  const deviceCreatedAt = localStorage.getItem('corenull_device_id_created_at')
  if (legacyDevice && !deviceCreatedAt) {
    localStorage.setItem(OWNER_KEY, legacyDevice)
    _cached = legacyDevice
    syncOwnerCookie(legacyDevice)
    return _cached
  }

  return ''
}

/**
 * Owner를 저장한다. recover / 신규 확정 시에만 호출한다.
 */
export function setOwnerKey(ownerKey: string): void {
  if (typeof window === 'undefined') return
  if (!ownerKey) return
  localStorage.setItem(OWNER_KEY, ownerKey)
  _cached = ownerKey
  syncOwnerCookie(ownerKey)
  requestPersistentStorage()
}

/**
 * Owner를 지운다. (테스트·로그아웃용)
 */
export function clearOwnerKey(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(OWNER_KEY)
  _cached = ''
  document.cookie = `${OWNER_KEY}=; path=/; max-age=0; SameSite=Lax`
}

/**
 * 신규 Owner를 만들고 저장한다. "새로 시작" 경로에서만 호출한다.
 */
export function createOwnerKey(): string {
  if (typeof window === 'undefined') return ''
  const id = crypto.randomUUID()
  setOwnerKey(id)
  return id
}
