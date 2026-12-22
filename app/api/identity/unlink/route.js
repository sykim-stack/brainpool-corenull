// POST /api/identity/unlink
// 현관 열쇠걸이의 연결 해제: corehub_session 쿠키로 본인을 확인해
// CoreHub unlink(매핑 삭제 + 세션 폐기)를 호출하고 쿠키를 지운다.
// 기록(owner_key 데이터)은 지우지 않으며 로그인리스 사용은 그대로다.

export const dynamic = 'force-dynamic'

function coreHubBaseUrl() {
  const raw = process.env.COREHUB_API_URL || 'https://brainpool-corehub.vercel.app'
  return raw
    .replace(/\/+$/, '')
    .replace(/\/api\/corehub\/facts$/, '')
    .replace(/\/api\/auth\/handoffs$/, '')
}

export async function POST(request) {
  const traceId = crypto.randomUUID()
  const cookie = request.headers.get('cookie') || ''
  const session = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('corehub_session='))
  const token = session ? decodeURIComponent(session.slice('corehub_session='.length)) : ''
  if (!token) {
    return Response.json(
      { _error: 'login_required', message: '먼저 Google 복구 열쇠로 연결한 뒤에 해제할 수 있어요.', traceId },
      { status: 401 },
    )
  }

  let res
  try {
    res = await fetch(`${coreHubBaseUrl()}/api/auth/unlink`, {
      method: 'DELETE',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })
  } catch {
    return Response.json({ _error: 'corehub_unavailable', traceId }, { status: 503 })
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    return Response.json({ _error: json?._error || 'unlink_failed', traceId }, { status: res.status })
  }

  const response = Response.json({ data: { unlinked: true, ...json.data }, traceId })
  response.headers.append(
    'Set-Cookie',
    'corehub_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0',
  )
  return response
}
