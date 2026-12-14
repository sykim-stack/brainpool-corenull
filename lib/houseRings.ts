import type { RingData } from '@/components/blocks/RingBlock'

// ─────────────────────────────────────────────────────────────
// 집 나이테 성장 산정 (계산 레이어)
//
// 개념: 나이테는 처음엔 없다가, 집이 숙성될 때 하나씩 차오른다.
// RingBlock은 그리기만 하고(ADR-RINGBLOCK-000), 몇 개를 그릴지는
// 여기서 실제 데이터로 계산한다.
//
// 성장 점수 (최대 7점 = 나이테 최대 7개):
//   - 집 나이 (최대 3점): sqrt(경과일 / 30). 30일=1점, 120일=2점,
//     270일 이상=3점. 단 활동 점수에 비례해서만 반영된다
//     (나이 점수 × min(1, 활동 점수/2)) — 시간만으로 빈집이 숙성되지 않는다.
//   - 방 (최대 2점): 첫 방을 뺀 방마다 0.5점. 방 5개면 2점.
//   - 이웃 (최대 2점): 수락된 이웃 1명당 0.5점. 이웃 4명이면 2점.
// 나이테 수 = floor(점수). 새 집(방 1개, 이웃 0, 나이 0일)은 0개에서
// 시작하고, 활동과 시간이 쌓일수록 안쪽부터 하나씩 차오른다.
// 안쪽 나이테일수록 weight가 커서 진하게, 새로 차오른 바깥쪽은 옅게 그려진다.
// ─────────────────────────────────────────────────────────────

export const MAX_HOUSE_RINGS = 7

export interface HouseRingInput {
  /** 집 생성 시각 (ISO). 없으면 나이 점수 0 */
  createdAt?: string | null
  roomCount?: number
  neighborCount?: number
}

export function houseRingScore({ createdAt, roomCount = 0, neighborCount = 0 }: HouseRingInput): number {
  let agePoints = 0
  if (createdAt) {
    const days = (Date.now() - new Date(createdAt).getTime()) / 86400000
    if (Number.isFinite(days) && days > 0) {
      agePoints = Math.min(3, Math.sqrt(days / 30))
    }
  }
  const roomPoints = Math.min(2, Math.max(0, roomCount - 1) * 0.5)
  const neighborPoints = Math.min(2, Math.max(0, neighborCount) * 0.5)
  const activityPoints = roomPoints + neighborPoints
  return activityPoints + agePoints * Math.min(1, activityPoints / 2)
}

export function buildHouseRingData(input: HouseRingInput): RingData {
  const count = Math.min(MAX_HOUSE_RINGS, Math.floor(houseRingScore(input)))
  return {
    maxRings: MAX_HOUSE_RINGS,
    rings: Array.from({ length: count }, (_, i) => ({
      index: i,
      weight: Math.max(0.35, 1 - i * 0.09),
    })),
  }
}
