// lib/houseNeighbors.ts
// 집 나이테·문패의 이웃 수 기준 통일 (거실 살리기 5단계: 마당 정합).
//
// 마당(YardClient)은 relations 중 status='accepted'인 행 수로
// 나이테와 문패 '이웃 N'을 계산한다. 거실도 같은 기준 — 그 집이
// house_a/house_b 어느 쪽이든 수락된 이웃 행 수 — 을 쓴다.
// 복도 칩 수(corridor.length)나 생략(0)으로 세면 같은 집의
// 나이테가 마당과 거실에서 달라진다.

/** 수락된 이웃 행만 센다 (클라이언트 폴백의 neighbors API 응답용) */
export function acceptedNeighborCount(rows: Array<{ status?: string | null }> | null | undefined): number {
  return (rows || []).filter((r) => r.status === 'accepted').length
}

/** 서버 조회: 마당과 같은 기준의 수락 이웃 수 (exact count) */
export async function countAcceptedNeighbors(supabase: any, houseId: string): Promise<number> {
  if (!supabase || !houseId) return 0
  const { count, error } = await supabase
    .from('corenull_neighbors')
    .select('id', { count: 'exact', head: true })
    .or(`house_a_id.eq.${houseId},house_b_id.eq.${houseId}`)
    .eq('status', 'accepted')
  if (error) {
    console.error('[houseNeighbors] count error:', error.message)
    return 0
  }
  return count ?? 0
}
