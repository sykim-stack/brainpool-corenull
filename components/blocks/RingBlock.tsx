'use client'

// ─────────────────────────────────────────────────────────────
// RingBlock — House의 나이테(성장 흔적)를 동심원으로 표현.
//
// 계약(ADR-RINGBLOCK-000):
//   - 입력은 RingData(rings: [{ index, weight, thickness?, color? }]) 뿐이다.
//   - weight·thickness·color의 "의미"(숙성 점수로 계산했든, 향후
//     CoreHub 가중치로 계산했든)는 이 컴포넌트가 알 필요도 관심도
//     없다. 계산 로직을 여기 넣지 않는다 — 그게 유일한 절대 규칙.
//   - meta 필드는 계약에 없다. 디버그용으로 붙어 들어와도
//     렌더링/클릭/라우팅에 영향을 주면 안 되므로 아예 읽지 않는다.
//
// 반지름 배치 (2026-12-14 정책): 실제 나무처럼 처음엔 넓게,
// 오래될수록 촘촘하게. 나이테 위치는 개수와 무관하게 고정된
// 지수 곡선으로 정해져, 성장할 때 기존 나이테가 움직이지 않고
// 바깥쪽에 새 나이테가 더 좁은 간격으로 차오른다.
//   radius = minRadius + (maxRadius - minRadius) × (1 - exp(-(index+1)/7))
// 간격은 안쪽 약 4px(160px 기준)에서 바깥쪽으로 갈수록 좁아져,
// 개수 상한 없이도 전체 반지름 안에 계속 쌓인다.
//
// 중앙 아바타(House 아이콘/이미지)를 감싸는 동심원 형태 — Hero 배경과
// 정보 영역(Doorplate) 경계선에 절반씩 걸치는 배치는 HeroBlock 쪽
// 레이아웃 책임이고, RingBlock 자체는 "동심원 SVG를 그린다"만 한다.
// ─────────────────────────────────────────────────────────────

export interface RingDatum {
  index: number   // 몇 번째 나이테인지 (0 = 가장 안쪽)
  weight: number  // 0~1 정규화된 값. 정규화 자체도 계산 레이어의 책임.
  /** 나이테 두께(px). 없으면 weight에서 유도한다. */
  thickness?: number
  /** 나이테 색. 없으면 컴포넌트 기본색을 쓴다. */
  color?: string
}

export interface RingData {
  rings: RingDatum[]
  /** 숙성 점수(계산 레이어 값). 렌더링에는 직접 쓰지 않고,
   *  디버그·향후 연출용으로만 실어 보낸다. */
  maturity?: number
  /** @deprecated 개수 상한 정책 폐지(2026-12-14). 하위호환용으로만 남김. */
  maxRings?: number
}

export interface RingBlockProps {
  data: RingData
  size?: number        // 전체 SVG 한 변 길이(px). 기본 160
  centerContent?: React.ReactNode // 중앙에 얹을 아바타/아이콘
  color?: string        // 링 기본 색상. 나이테별 color가 있으면 그쪽 우선
}

const DEFAULT_SIZE = 160
const DEFAULT_COLOR = '#4A7C3F'
// 지수 곡선 상수. 클수록 간격이 촘촘하고 바깥 여백이 오래 남는다.
const RADIUS_TAU = 7

export default function RingBlock({
  data,
  size = DEFAULT_SIZE,
  centerContent,
  color = DEFAULT_COLOR,
}: RingBlockProps) {
  const rings = [...data.rings].sort((a, b) => a.index - b.index)
  const center = size / 2
  const maxRadius = size / 2 - 2 // 두꺼운 나이테가 잘리지 않게 여백
  const minRadius = size * 0.3 // 중앙 아바타 자리 확보
  // 정사각 + overflow hidden → 원. 자식이 커도 타원으로 찌그러지지 않음.
  const centerBox = Math.max(24, minRadius * 2 - 8)

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
      >
        {rings.length === 0 && (
          /* 아직 나이테가 없는 새 집: 중심의 씨앗 점만 */
          <circle cx={center} cy={center} r={3} fill={color} opacity={0.45} />
        )}
        {rings.map((ring, i) => {
          const fraction = 1 - Math.exp(-(ring.index + 1) / RADIUS_TAU)
          const radius = minRadius + (maxRadius - minRadius) * fraction
          const weight = Math.min(Math.max(ring.weight, 0), 1)
          // 두께는 160px 기준값이라 작은 커버에서는 비례해 줄인다.
          const thickness = (ring.thickness ?? 1.6 + weight * 0.8) * (size / DEFAULT_SIZE)
          return (
            <circle
              key={ring.index}
              className="cn-ring-grow"
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={ring.color ?? color}
              strokeWidth={thickness}
              opacity={0.15 + weight * 0.55}
              pathLength={100}
              style={{ animationDelay: `${Math.min(i * 140, 1400)}ms` }}
            />
          )
        })}
      </svg>

      {centerContent && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: centerBox,
            height: centerBox,
            borderRadius: '50%',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(254,252,248,0.92)',
            boxShadow: '0 2px 12px rgba(44,24,16,0.12)',
          }}
        >
          {centerContent}
        </div>
      )}
    </div>
  )
}
