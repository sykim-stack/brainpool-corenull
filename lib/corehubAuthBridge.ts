// lib/corehubAuthBridge.ts
// CoreNull owner_key → CoreHub 기회 조회만 담당
// CoreHub가 facts를 분석하고 opportunity를 생성함
// CoreNull은 opportunity를 받아서 자기 View에 맞게 힌트로 변환
// CoreHub 로직 복사 금지 (Core Independence 준수)

function coreHubBaseUrl() {
  const raw = process.env.COREHUB_URL || process.env.COREHUB_API_URL || 'https://brainpool-corehub.vercel.app'
  return raw.replace(/\/+$/, '').replace(/\/api\/corehub\/facts$/, '')
}
const COREHUB_URL = coreHubBaseUrl()

async function sessionTokenFromCookies(): Promise<string> {
  try {
    const { cookies } = await import('next/headers')
    return (await cookies()).get('corehub_session')?.value || ''
  } catch { return '' }
}

/** CoreHub 기회 타입 (CoreNull 뷰 힌트용) */
export interface CoreHubOpportunity {
  id: string
  opportunity_type: 'nudge.seed.owner' | 'celebrate.achievement' | 'suggest.translation.help'
  source_meaning_id: string
  target_owner_key: string
  priority: 'high' | 'medium' | 'low'
  action_type: string
  payload: Record<string, any>
  expires_at: string | null
  is_consumed: boolean
  created_at: string
}

/**
 * CoreHub opportunities 조회 (server-side)
 * corehub_session 쿠키 값을 Bearer로 전달한다. CoreHub가 매핑된
 * owner_key 집합으로 스코프하므로 owner_key 쿼리는 보내지 않는다.
 * 비로그인(쿠키 없음)이면 빈 배열 — CoreNull 단독 동작 보장.
 */
export async function fetchCoreHubOpportunities(_ownerKey?: string): Promise<CoreHubOpportunity[]> {
  const token = await sessionTokenFromCookies()
  if (!token) return []
  try {
    const res = await fetch(`${COREHUB_URL}/api/corehub/opportunities`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data.data) ? data.data : []
  } catch {
    return []
  }
}

/** 발견 카드 닫기 = CoreHub Opportunity 소비 처리 (읽음). */
export async function consumeCoreHubOpportunity(id: string): Promise<boolean> {
  const token = await sessionTokenFromCookies()
  if (!token || !id) return false
  try {
    const res = await fetch(`${COREHUB_URL}/api/corehub/opportunities`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ opportunity_id: id, outcome: 'dismissed' }),
      cache: 'no-store',
    })
    return res.ok
  } catch {
    return false
  }
}

/**
 * CoreHub facts 직접 조회 (public, owner_key 지원) — 디버깅/동기화용
 * 개인화 데이터이므로 no-store
 */
export async function fetchCoreHubFactsDirect(ownerKey: string, limit = 50): Promise<any[]> {
  try {
    const res = await fetch(`${COREHUB_URL}/api/corehub/facts?owner_key=${ownerKey}&limit=${limit}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data.data) ? data.data : []
  } catch {
    return []
  }
}