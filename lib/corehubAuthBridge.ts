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

async function cookieValue(name: string): Promise<string> {
  try {
    const { cookies } = await import('next/headers')
    return (await cookies()).get(name)?.value || ''
  } catch { return '' }
}

// 로그인 없는 owner_key 경로용 서버-서버 비밀. 클라이언트에 노출되지 않는다.
function serverSecret(): string {
  return (process.env.COREHUB_FACTS_SECRET || '').trim()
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
 * 1순위: corehub_session 쿠키 Bearer (로그인 사용자, 매핑 owner 집합 스코프)
 * 2순위: 로그인 없는 owner_key + 서버-서버 비밀 헤더.
 *        BRAINPOOL은 로그인 없이 시작하므로 발견 알림도 로그인 없이 동작해야 한다.
 *        owner_key만으로는 CoreHub가 거부하고, 비밀은 서버에만 있다.
 */
export async function fetchCoreHubOpportunities(ownerKey?: string): Promise<CoreHubOpportunity[]> {
  const token = await cookieValue('corehub_session')
  try {
    let res: Response
    if (token) {
      res = await fetch(`${COREHUB_URL}/api/corehub/opportunities`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
    } else {
      const owner = (ownerKey || (await cookieValue('corenull_owner_key')) || '').trim()
      const secret = serverSecret()
      if (!owner || !secret) return []
      res = await fetch(
        `${COREHUB_URL}/api/corehub/opportunities?owner_key=${encodeURIComponent(owner)}`,
        {
          headers: { Accept: 'application/json', 'x-corehub-secret': secret },
          cache: 'no-store',
        },
      )
    }
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data.data) ? data.data : []
  } catch {
    return []
  }
}

/** 발견 카드 닫기 = CoreHub Opportunity 소비 처리 (읽음). 로그인 없이도 동작. */
export async function consumeCoreHubOpportunity(id: string): Promise<boolean> {
  if (!id) return false
  const token = await cookieValue('corehub_session')
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const body: Record<string, string> = { opportunity_id: id, outcome: 'dismissed' }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    } else {
      const owner = (await cookieValue('corenull_owner_key')).trim()
      const secret = serverSecret()
      if (!owner || !secret) return false
      headers['x-corehub-secret'] = secret
      body.owner_key = owner
    }
    const res = await fetch(`${COREHUB_URL}/api/corehub/opportunities`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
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