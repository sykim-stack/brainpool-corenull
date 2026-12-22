import { getSupabaseAdmin } from '@/lib/supabase'
import { resolveCoreNullOwnerByAuthUserId } from '@/lib/identity/resolveCoreNullOwnerFromToken.mjs'

export const dynamic = 'force-dynamic'

function coreHubBaseUrl() {
  const raw = process.env.COREHUB_API_URL || ''
  // COREHUB_API_URL에 facts API 경로까지 들어 있어도 베이스 URL로 정규화한다.
  // (corenull 프로젝트 env는 .../api/corehub/facts 형태라 그대로 붙이면 404)
  return raw
    .replace(/\/+$/, '')
    .replace(/\/api\/corehub\/facts$/, '')
    .replace(/\/api\/auth\/handoffs$/, '')
}
const COREHUB_API_URL = coreHubBaseUrl()

export async function POST(request) {
  const traceId = crypto.randomUUID()
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ _error: 'invalid_json', traceId }, { status: 400 })
  }

  const ticket = typeof body?.ticket === 'string' ? body.ticket : ''
  if (!/^[A-Za-z0-9_-]{43}$/.test(ticket)) {
    return Response.json({ _error: 'invalid_ticket', traceId }, { status: 400 })
  }
  // 이 기기에 이미 있던 로그인리스 owner. 들어온 owner와 다르면 기록을
  // 병합하지 않고 alias로 연결된다(primary=들어온 owner).
  const currentOwnerKey =
    typeof body?.current_owner_key === 'string' && body.current_owner_key.trim().length <= 200
      ? body.current_owner_key.trim()
      : ''
  if (!COREHUB_API_URL) {
    return Response.json({ _error: 'corehub_url_not_configured', traceId }, { status: 503 })
  }

  // 1) 로그인리스 link ticket 교환을 먼저 시도한다. 성공하면 세션 쿠키
  //    없이 owner_key만 돌려준다 — 로그인이 아니라 같은 주인 연결이다.
  //    link ticket이 아니면 CoreHub가 401을 주고, 그때만 아래 기존
  //    auth handoff 교환으로 넘어간다.
  let linkResponse
  try {
    linkResponse = await fetch(`${COREHUB_API_URL}/api/auth/link-tickets/exchange`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ticket,
        audience: 'corenull',
        ...(currentOwnerKey ? { current_owner_key: currentOwnerKey } : {}),
      }),
    })
  } catch {
    return Response.json({ _error: 'corehub_unavailable', traceId }, { status: 503 })
  }

  if (linkResponse.ok) {
    const link = await linkResponse.json().catch(() => null)
    if (typeof link?.data?.owner_key === 'string' && link.data.owner_key) {
      return Response.json(
        {
          data: {
            owner_key: link.data.owner_key,
            linked_alias: link.data.linked_alias ?? null,
          },
          traceId,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
        },
      )
    }
    return Response.json({ _error: 'link_exchange_failed', traceId }, { status: 503 })
  }
  if (linkResponse.status !== 401) {
    const status = linkResponse.status === 400 ? 400 : 503
    return Response.json({ _error: 'link_exchange_failed', traceId }, { status })
  }

  // 2) 기존 auth handoff 교환 (공유 세션 발급) — 그대로 유지.

  let exchangeResponse
  try {
    exchangeResponse = await fetch(`${COREHUB_API_URL}/api/auth/handoffs/exchange`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ticket, audience: 'corenull' }),
    })
  } catch {
    return Response.json({ _error: 'corehub_unavailable', traceId }, { status: 503 })
  }

  const exchange = await exchangeResponse.json().catch(() => null)
  const handoff = exchange?.data
  if (
    !exchangeResponse.ok ||
    handoff?.audience !== 'corenull' ||
    typeof handoff?.auth_user_id !== 'string' ||
    typeof handoff?.session_token !== 'string' ||
    typeof handoff?.expires_at !== 'string'
  ) {
    const status =
      exchangeResponse.status === 401 ? 401 : exchangeResponse.status === 400 ? 400 : 503
    return Response.json({ _error: 'handoff_exchange_failed', traceId }, { status })
  }

  const expiry = Date.parse(handoff.expires_at)
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    return Response.json({ _error: 'invalid_corehub_session', traceId }, { status: 503 })
  }

  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return Response.json({ _error: 'owner_mapping_unavailable', traceId }, { status: 503 })
  }

  const resolved = await resolveCoreNullOwnerByAuthUserId(supabase, handoff.auth_user_id)
  if (!resolved.ok) {
    const status = resolved.error === 'owner_link_required' ? 409 : 503
    return Response.json({ _error: resolved.error, traceId }, { status })
  }

  const response = Response.json(
    { data: { owner_key: resolved.ownerKey }, traceId },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    },
  )
  const maxAge = Math.floor((expiry - Date.now()) / 1000)
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.headers.append(
    'Set-Cookie',
    `corehub_session=${encodeURIComponent(handoff.session_token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  )
  return response
}
