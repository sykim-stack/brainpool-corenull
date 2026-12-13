// app/api/auth/handoffs/[target]/route.js
// CoreNull → CoreRing/HajunAI handoff 발급 프록시 (hajuncore-app 패턴 복제).
// audience는 클라이언트 입력이 아니라 대상(target)별로 서버에서 고정한다.
// 자격증명: Authorization Bearer(Supabase access_token) 또는 corehub_session 쿠키.

export const dynamic = 'force-dynamic'

// 대상별 audience 서버 고정 — 클라이언트가 audience를 지정할 수 없다.
const TARGET_AUDIENCE = {
  corering: 'corering',
  hajunai: 'hajunai',
}

function coreHubBaseUrl() {
  const raw = process.env.COREHUB_API_URL || 'https://brainpool-corehub.vercel.app'
  // COREHUB_API_URL에 API 경로까지 들어 있어도 베이스 URL로 정규화한다.
  return raw
    .replace(/\/+$/, '')
    .replace(/\/api\/corehub\/facts$/, '')
    .replace(/\/api\/auth\/handoffs$/, '')
}

function tokenFromRequest(request) {
  const authorization = request.headers.get('authorization') || ''
  const match = authorization.match(/^Bearer\s+(\S+)$/i)
  if (match) return match[1]

  const cookie = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('corehub_session='))
  if (!cookie) return ''
  try {
    return decodeURIComponent(cookie.slice('corehub_session='.length))
  } catch {
    return ''
  }
}

export async function POST(request, { params }) {
  const traceId = crypto.randomUUID()
  const { target } = await params
  const audience = TARGET_AUDIENCE[target]
  if (!audience) {
    return Response.json({ _error: 'unknown_target', traceId }, { status: 400 })
  }

  const token = tokenFromRequest(request)
  if (!token) {
    return Response.json({ _error: 'auth_required', traceId }, { status: 401 })
  }

  let upstream
  try {
    upstream = await fetch(`${coreHubBaseUrl()}/api/auth/handoffs`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ audience }),
    })
  } catch {
    return Response.json({ _error: 'corehub_unavailable', traceId }, { status: 503 })
  }

  const result = await upstream.json().catch(() => null)
  if (!upstream.ok) {
    const status = upstream.status === 401 || upstream.status === 400 ? upstream.status : 503
    return Response.json(
      { _error: result?._error || result?.error || 'handoff_issue_failed', traceId },
      { status },
    )
  }

  return Response.json(
    { data: result?.data, traceId },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  )
}
