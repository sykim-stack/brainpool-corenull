import type { RingData } from '@/components/blocks/RingBlock'

// ─────────────────────────────────────────────────────────────
// 집 나이테 성장 정책 (계산 레이어)
//
// 개념: 나이테는 처음엔 없다가, 집이 숙성될 때 하나씩 차오른다.
// RingBlock은 그리기만 하고(ADR-RINGBLOCK-000), 몇 개를 어떤
// 두께·색으로 그릴지는 여기서 실제 데이터로 계산한다.
//
// 2026-12-14 정책 개편 (사용자 결정):
//   ① 나이테가 다 차면 두꺼워진다 — 개수 상한을 없애고, 숙성이
//      깊어질수록 나이테 두께가 점진적으로 쌓인다.
//   ② 색이 진해진다 — 오래된 집일수록 연한 새싹빛에서 깊은
//      숲빛으로 색이 깊어진다.
//   ③ 간격이 좁아진다 — 실제 나무처럼 처음엔 넓게, 오래될수록
//      촘촘하게 (반지름 배치는 RingBlock의 지수 곡선 담당).
//   ④ 전체 간격을 기존보다 촘촘하게 조정했다.
//
// 성장 점수 (상한 없음, 단 곡선이 완만해 장기 숙성도 계속 반영됨):
//   - 방: sqrt(첫 방을 뺀 방 수) × 0.55. 방 5개=1.10점, 방 10개=1.65점.
//   - 이웃: sqrt(수락된 이웃 수) × 0.55. 이웃 3명=0.95점, 10명=1.74점.
//   - 집 나이: ln(1 + 경과일/45) × 1.4. 71일=1.33점, 1년=3.08점,
//     3년=4.52점, 10년=6.17점. 단 활동 점수에 비례해서만 반영된다
//     (나이 점수 × min(1, 활동 점수/2.5)) — 시간만으로 빈집이
//     숙성되지 않는다.
//   초기 속도를 늦췄다: 방 5개·이웃 3명·약 71일인 집은 기존 정책
//   5개 → 새 정책 약 3.1점 = 나이테 3개에서 시작한다.
//
// 나이테 수 = floor(점수). 개수 상한은 없다. 대신 숙성 깊이
// depth = 1 - exp(-점수/6) (0~1 점근)로 두께와 색을 정한다:
//   - 두께: 1.1 + depth × 2.3 (약 1.1px → 최대 약 3.4px에 점근)
//   - 색: 연한 새싹빛(#7FA96B)에서 깊은 숲빛(#1E3D1C)으로 보간.
//     안쪽 나이테일수록 조금 더 깊고, 새로 차오른 바깥쪽은 옅다.
//   - weight(불투명도): depth가 클수록 전체가 진해지고,
//     바깥쪽으로 갈수록 상대적으로 옅어진다.
// ─────────────────────────────────────────────────────────────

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
      agePoints = Math.log1p(days / 45) * 1.4
    }
  }
  const roomPoints = Math.sqrt(Math.max(0, roomCount - 1)) * 0.55
  const neighborPoints = Math.sqrt(Math.max(0, neighborCount)) * 0.55
  const activityPoints = roomPoints + neighborPoints
  return activityPoints + agePoints * Math.min(1, activityPoints / 2.5)
}

/** 숙성 깊이 0~1. 점수가 커질수록 1에 점근해 두께·색이 무한히
 *  과해지지 않으면서도 장기 숙성이 계속 구분된다. */
export function houseRingDepth(score: number): number {
  return 1 - Math.exp(-Math.max(0, score) / 6)
}

const YOUNG_RGB = [127, 169, 107] // #7FA96B 연한 새싹빛
const OLD_RGB = [30, 61, 28] // #1E3D1C 깊은 숲빛

function ringColor(depth: number): string {
  const t = Math.min(Math.max(depth, 0), 1)
  const [r, g, b] = YOUNG_RGB.map((v, i) => Math.round(v + (OLD_RGB[i] - v) * t))
  return `rgb(${r}, ${g}, ${b})`
}

export function buildHouseRingData(input: HouseRingInput): RingData {
  const score = houseRingScore(input)
  const count = Math.floor(score)
  const depth = houseRingDepth(score)
  const thickness = 1.1 + depth * 2.3
  return {
    maturity: score,
    rings: Array.from({ length: count }, (_, i) => {
      // 안쪽일수록 깊고, 바깥쪽(새로 차오른 쪽)일수록 옅다.
      const position = count <= 1 ? 0 : i / (count - 1)
      const ringDepth = Math.min(1, depth * (1.15 - position * 0.45))
      return {
        index: i,
        weight: Math.min(1, (0.55 + depth * 0.45) * (1 - position * 0.35)),
        thickness,
        color: ringColor(ringDepth),
      }
    }),
  }
}
