// app/api/corenull/opportunities/route.js
// 발견(Opportunity) 조회/소비 프록시. 클라이언트는 CoreHub를 직접 부르지 않고
// 이 서버 경로를 경유한다. corehub_session 쿠키를 Bearer로 전달하며,
// 스코프는 CoreHub가 매핑된 owner_key 집합으로 결정한다.

import {
  fetchCoreHubOpportunities,
  consumeCoreHubOpportunity,
} from '@/lib/corehubAuthBridge'

export const dynamic = 'force-dynamic'

export async function GET() {
  const data = await fetchCoreHubOpportunities()
  return Response.json(
    { data },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function PATCH(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const id = body.opportunity_id || body.id || ''
  if (!id) {
    return Response.json({ _error: 'id_required' }, { status: 400 })
  }
  const ok = await consumeCoreHubOpportunity(id)
  return Response.json({ data: { consumed: ok } }, { status: ok ? 200 : 401 })
}
