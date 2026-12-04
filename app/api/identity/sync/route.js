// app/api/identity/sync/route.js
// Owner 연결 테이블(corenull_owner_identities) 기반,
//   google_sub/kakao_sub  <->>  기존 owner_key(UUID)  매핑 API.
////
// POST /api/identity/sync
//   body: { provider: 'google'|'kakao', provider_sub: string, owner_key?: string }
//   - 기존 매핑 있음      -> 가족 owner_key 복원            (is_new_user=false)
//   - 매핑 없고 owner_key 있음 -> google_sub<->owner_key LINK   (is_new_user=false, linked=true)
//   - 매핑 없고 owner_key 없음 -> 신규 Owner 생성 금지      (에러 반환)
//   - google이 다른 owner_key에 이미 연결 -> 409 IDENTITY_CONFLICT
//
import { getSupabaseAdmin } from '@/lib/supabase'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const traceId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

  // --- 인증 경로 보강: caller의 Supabase Access Token 검증 ---
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return Response.json({ _error: 'authorization_required', traceId }, { status: 401 })
  }
  const callerToken = authHeader.slice(7)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const supabaseAnonKey = process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !supabaseAnonKey) {
    return Response.json({ _error: 'supabase_config_missing', traceId }, { status: 500 })
  }

  const callerSupabase = createClient(supabaseUrl, supabaseAnonKey, {
    headers: { Authorization: `Bearer ${callerToken}` },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user: callerUser }, error: callerAuthError } = await callerSupabase.auth.getUser()
  if (callerAuthError || !callerUser) {
    return Response.json({ _error: 'invalid_caller_token', traceId }, { status: 401 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ _error: 'invalid_json', traceId }, { status: 400 })
  }

  const { provider, provider_sub, owner_key: currentOwnerKey } = body || {}
  if (!provider || !provider_sub) {
    return Response.json({ _error: 'provider_and_provider_sub_required', traceId }, { status: 400 })
  }

  const supabase = getSupabaseAdmin()
  if (!supabase) {
    return Response.json({ _error: 'supabase_service_role_not_configured', traceId }, { status: 500 })
  }

  try {
    // 기존 매핑 조회
    const { data: existing, error: lookupError } = await supabase
      .from('corenull_owner_identities')
      .select('owner_key, provider')
      .eq('provider', provider)
      .eq('provider_sub', provider_sub)
      .maybeSingle()

    if (lookupError) {
      return Response.json({ _error: lookupError.message, traceId }, { status: 500 })
    }

    // 1) google_sub 이미 다른 owner_key에 매핑되어 있음
    if (existing) {
      if (currentOwnerKey && existing.owner_key !== currentOwnerKey) {
        // 충돌: 이 기기의 owner_key와 매핑된 owner_key가 다름
        return Response.json(
          { _error: 'IDENTITY_CONFLICT', owner_key: existing.owner_key, detail: 'google_account_linked_to_another_owner', traceId },
          { status: 409 }
        )
      }
      return Response.json(
        { data: { owner_key: existing.owner_key, linked: true, is_new_user: false }, traceId },
        { status: 200 }
      )
    }

    // 기존 Owner_key가 제공되면 google_sub => currentOwner_key 로 링크 (is_new_user: false)
    // - 기존 Owner_key가 없고 기존 매핑도 없으면 신규 Owner 생성 금지 -> 에러 반환
    if (currentOwnerKey) {
      const owner_key = currentOwnerKey
      const { error: insertError } = await supabase
        .from('corenull_owner_identities')
        .insert({ provider, provider_sub, owner_key })
      if (insertError) {
        return Response.json({ _error: insertError.message, traceId }, { status: 500 })
      }
      return Response.json(
        { data: { owner_key, linked: true, is_new_user: false }, traceId },
        { status: 200 }
      )
    }

    // 기존 매핑도 없고 기존 Owner_key도 없으면 신규 Owner 생성 금지
    return Response.json(
      { _error: 'no_existing_owner', detail: 'Google account cannot create a new owner. Please create an owner first via the onboarding flow.', traceId },
      { status: 400 }
    )
  } catch (e) {
    return Response.json({ _error: e.message, traceId }, { status: 500 })
  }
}
