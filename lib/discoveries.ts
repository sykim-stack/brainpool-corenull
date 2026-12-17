import type { DiscoveryItem } from '@/components/blocks/DiscoveryBlock'

/**
 * 발견 층 공용 매핑/조회/소비.
 * 마당과 내 거실이 같은 CoreHub Opportunity를 본다. 조회·소비 모두
 * /api/corenull/opportunities 프록시를 거치며, 로그인리스 owner_key
 * 쿠키 경로는 서버(lib/corehubAuthBridge)가 그대로 유지한다.
 * 어느 화면에서 닫아도 같은 Opportunity가 소비되어 다른 쪽에 남지 않는다.
 */

export const OPPORTUNITY_LABEL: Record<string, string> = {
  'nudge.seed.owner': '🌱 씨앗이 기다리고 있어요',
  'celebrate.achievement': '🍎 씨앗이 열매가 됐어요',
  'suggest.translation.help': '💬 번역 도움이 필요하신가요?',
}

export function mapOpportunities(items: any[]): DiscoveryItem[] {
  const seen = new Set<string>()
  const mapped: DiscoveryItem[] = []
  for (const item of items || []) {
    if (!item?.id || seen.has(item.id)) continue
    seen.add(item.id)
    mapped.push({
      id: item.id,
      label: OPPORTUNITY_LABEL[item.opportunity_type] || '발견',
      houseId: item.payload?.house_id || undefined,
      roomId: item.payload?.room_id || undefined,
    })
    if (mapped.length >= 3) break
  }
  return mapped
}

/** 발견 카드 조회 (로그인리스 owner_key 경로 포함, 실패 시 빈 배열) */
export async function fetchDiscoveries(): Promise<DiscoveryItem[]> {
  try {
    const res = await fetch('/api/corenull/opportunities')
    const data = await res.json()
    return mapOpportunities(data.data)
  } catch {
    return []
  }
}

/** 발견 카드 닫기 = Opportunity 소비. 마당/거실 공통. */
export function dismissDiscovery(id: string): void {
  fetch('/api/corenull/opportunities', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ opportunity_id: id }),
  }).catch(() => {})
}
