// app/api/auth/google/route.js
// Google ID 토큰 검증 → google sub 매핑 → owner_key 반환.
// 추가로 Supabase auth user id(provider=supabase)를 같은 owner_key에 연결해
// CoreHub handoff redeem이 기존 Owner를 찾을 수 있게 한다.
// 로그인 성공 시 CoreHub 세션 토큰을 발급받아 corehub_session 쿠키를 심어,
// Google 로그인만 한 사용자도 handoff 발급 자격을 갖게 한다.

import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

function coreHubBaseUrl() {
  const raw = process.env.COREHUB_API_URL || 'https://brainpool-corehub.vercel.app'
  // COREHUB_API_URL에 API 경로까지 들어 있어도 베이스 URL로 정규화한다.
  return raw
    .replace(/\/+$/, '')
    .replace(/\/api\/corehub\/facts$/, '')
    .replace(/\/api\/auth\/handoffs$/, '')
}

// signInWithIdToken은 클라이언트 auth 상태를 바꾸므로,
// service role 싱글턴(getSupabase)을 쓰지 않고 요청별 클라이언트를 만든다.
function createAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY
  if (!url || !key) return null
  try {
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  } catch {
    return null
  }
}

async function syncIdentity(origin, body) {
  const res = await fetch(`${origin}/api/identity/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-identity-sync-secret': process.env.IDENTITY_SYNC_SECRET || '',
    },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  return { res, json }
}

// Supabase access_token으로 CoreHub 세션을 발급받는다. 실패해도 로그인은 유지한다.
async function issueCoreHubSession(accessToken, traceId) {
  if (!accessToken) return null
  try {
    const res = await fetch(`${coreHubBaseUrl()}/api/auth/sessions`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    })
    const json = await res.json().catch(() => null)
    const data = json?.data
    if (
      !res.ok ||
      typeof data?.session_token !== 'string' ||
      typeof data?.expires_at !== 'string'
    ) {
      console.error('[auth/google] corehub session issue failed', {
        traceId,
        status: res.status,
        error: json?._error,
      })
      return null
    }
    const expiry = Date.parse(data.expires_at)
    if (!Number.isFinite(expiry) || expiry <= Date.now()) {
      console.error('[auth/google] corehub session expiry invalid', { traceId })
      return null
    }
    return { sessionToken: data.session_token, expiry }
  } catch (e) {
    console.error('[auth/google] corehub session issue error', { traceId, message: e?.message })
    return null
  }
}

export async function POST(request) {
  const traceId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

  const { id_token, current_owner_key } = await request.json().catch(() => ({}))
  if (!id_token) {
    return Response.json({ _error: 'id_token_required', traceId }, { status: 400 })
  }

  const supabase = createAuthClient()
  if (!supabase) {
    return Response.json({ _error: 'supabase_init_failed', traceId }, { status: 500 })
  }

  try {
    const {
      data: { user, session },
      error,
    } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: id_token,
    })

    if (error || !user) {
      return Response.json(
        { _error: 'google_token_invalid', detail: error?.message, traceId },
        { status: 401 }
      )
    }

    const googleIdentity = user.identities?.find((i) => i.provider === 'google')
    const googleSub =
      googleIdentity?.identity_data?.sub ||
      googleIdentity?.id ||
      user.identities?.[0]?.identity_data?.sub ||
      user.id

    if (!googleSub) {
      return Response.json({ _error: 'no_google_identity', traceId }, { status: 401 })
    }

    const origin = new URL(request.url).origin

    // 1) Google sub → owner_key (기존 계약 유지)
    const { res: syncRes, json: sync } = await syncIdentity(origin, {
      provider: 'google',
      provider_sub: googleSub,
      owner_key: current_owner_key || undefined,
    })

    if (sync._error) {
      return Response.json(
        { _error: sync._error, owner_key: sync.owner_key, detail: sync.detail, traceId },
        { status: syncRes.status }
      )
    }

    const ownerKey = sync.data.owner_key

    // 2) Supabase Auth user id → 동일 owner_key (handoff용, 실패해도 로그인 성공은 유지)
    if (user.id && ownerKey) {
      const second = await syncIdentity(origin, {
        provider: 'supabase',
        provider_sub: user.id,
        owner_key: ownerKey,
      }).catch((e) => {
        console.error('[auth/google] supabase identity sync error', { traceId, message: e?.message })
        return null
      })
      if (second?.json?._error) {
        // 충돌 시 handoff가 다른 owner로 해석될 수 있어 로그를 남긴다.
        console.error('[auth/google] supabase identity sync failed', {
          traceId,
          status: second.res.status,
          error: second.json._error,
        })
      }
    }

    const response = Response.json(
      { data: { owner_key: ownerKey, is_new_user: sync.data.is_new_user, linked: true }, traceId },
      { status: 200 }
    )

    // 3) CoreHub 세션 쿠키 심기 (실패해도 로그인 성공은 유지)
    const coreSession = await issueCoreHubSession(session?.access_token, traceId)
    if (coreSession) {
      const maxAge = Math.floor((coreSession.expiry - Date.now()) / 1000)
      const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
      response.headers.append(
        'Set-Cookie',
        `corehub_session=${encodeURIComponent(coreSession.sessionToken)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`,
      )
    }

    return response
  } catch (e) {
    return Response.json({ _error: e.message, traceId }, { status: 500 })
  }
}
