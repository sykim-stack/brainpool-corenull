// app/api/auth/handoffs/[target]/route.js
// CoreNull → CoreRing/HajunAI handoff 발급 프록시 (hajuncore-app 패턴 복제).
// audience는 클라이언트 입력이 아니라 대상(target)별로 서버에서 고정한다.
// 자격증명:
// - HajunAI: 허용 목록 + 공유 세션(Authorization Bearer 또는 corehub_session 쿠키)만.
// - CoreRing: 세션이 있으면 기존 auth handoff, 없으면 로그인리스 owner_key
//   (x-owner-key 헤더 또는 corenull_owner_key 쿠키)로 link ticket을
//   서버-서버(COREHUB_FACTS_SECRET)로 발급받아 같은 주인으로 이어진다.
//   둘 다 없으면 401 auth_required — 클라이언트는 그냥 CoreRing 주소로 간다.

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

// HajunAI는 아직 일반 공개 대상이 아니다. env HAJUNAI_OWNER_KEYS(쉼표 구분
// owner_key 허용 목록)에 있는 소유자에게만 발급을 허용한다. 미설정이면
// 누구에게도 발급하지 않는다(fail-closed).
function hajunaiAllowlist() {
  return (process.env.HAJUNAI_OWNER_KEYS || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
}

function ownerKeyFromRequest(request) {
  const header = (request.headers.get('x-owner-key') || '').trim()
  if (header) return header
  const cookie = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('corenull_owner_key='))
  if (!cookie) return ''
  try {
    return decodeURIComponent(cookie.slice('corenull_owner_key='.length))
  } catch {
    return ''
  }
}

function hajunaiVisible(request) {
  const ownerKey = ownerKeyFromRequest(request)
  return ownerKey !== '' && hajunaiAllowlist().includes(ownerKey)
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

// 버튼 표시 판정용. HajunAI 허용 여부와 handoff 가능 여부만 알려준다.
// handoffReady의 의미: 공유 세션이 있거나, 로그인리스 owner_key가 있어
// link ticket으로 같은 주인 연결을 시도할 수 있는 상태. (필드명은 유지)
// 값 자체는 절대 내보내지 않는다 — boolean만이다.
export async function GET(request) {
  const handoffReady = tokenFromRequest(request) !== '' || ownerKeyFromRequest(request) !== ''
  return Response.json(
    { data: { hajunaiVisible: hajunaiVisible(request), handoffReady } },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

// 로그인리스 owner_key로 CoreHub link ticket 발급 (서버-서버, secret 필요).
// 받는 쪽(CoreRing)이 교환하면 같은 주인으로 이어지고, 그쪽에 다른 기존
// owner가 있으면 기록 병합 없이 alias로 연결된다(primary=들어온 owner).
async function issueLinkTicket(audience, ownerKey, traceId) {
  const secret = (process.env.COREHUB_FACTS_SECRET || '').trim()
  if (!secret) {
    return Response.json({ _error: 'link_secret_not_configured', traceId }, { status: 503 })
  }

  let upstream
  try {
    upstream = await fetch(`${coreHubBaseUrl()}/api/auth/link-tickets`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-corehub-secret': secret,
      },
      body: JSON.stringify({ audience, owner_key: ownerKey }),
    })
  } catch {
    return Response.json({ _error: 'corehub_unavailable', traceId }, { status: 503 })
  }

  const result = await upstream.json().catch(() => null)
  if (!upstream.ok || typeof result?.data?.ticket !== 'string') {
    const status = upstream.status === 401 || upstream.status === 400 ? upstream.status : 503
    return Response.json(
      { _error: result?._error || result?.error || 'link_ticket_issue_failed', traceId },
      { status },
    )
  }

  return Response.json(
    { data: result.data, traceId },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(request, { params }) {
  const traceId = crypto.randomUUID()
  const { target } = await params
  const audience = TARGET_AUDIENCE[target]
  if (!audience) {
    return Response.json({ _error: 'unknown_target', traceId }, { status: 400 })
  }

  if (target === 'hajunai' && !hajunaiVisible(request)) {
    return Response.json({ _error: 'target_not_available', traceId }, { status: 403 })
  }

  const token = tokenFromRequest(request)
  if (!token) {
    // CoreRing은 로그인리스 owner_key만으로 같은 주인 연결을 시도한다.
    // HajunAI는 허용 목록 + 세션 전용이라 여기서 끝나지 않는다.
    if (target === 'corering') {
      const ownerKey = ownerKeyFromRequest(request)
      if (ownerKey && ownerKey.length <= 200) {
        return issueLinkTicket(audience, ownerKey, traceId)
      }
    }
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
