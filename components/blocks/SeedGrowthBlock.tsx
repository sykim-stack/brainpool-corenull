'use client'

// 씨앗 방 성장 표시 (마당 생명감 3단계)
// 단계 기준: 방 생성(created_at)부터 개화일(bloom_date)까지의 진행률로 판정한다.
//   진행률 < 1/3        -> 씨앗
//   1/3 <= 진행률 < 2/3 -> 새싹
//   진행률 >= 2/3       -> 꽃 (개화일 도달 포함)
// bloom_date가 없으면 진행률을 만들지 않고 씨앗 단계로만 표시한다(억지 생성 금지).

export interface SeedRoomInfo {
  id: string
  roomName?: string | null
  bloomDate?: string | null
  createdAt?: string | null
}

export type SeedStage = 'seed' | 'sprout' | 'flower' | 'fruit'

export function seedGrowth(room: SeedRoomInfo, now = Date.now()): {
  stage: SeedStage
  progress: number | null
  daysLeft: number | null
} {
  const bloom = room.bloomDate ? new Date(room.bloomDate).getTime() : NaN
  const created = room.createdAt ? new Date(room.createdAt).getTime() : NaN
  if (!Number.isFinite(bloom)) {
    return { stage: 'seed', progress: null, daysLeft: null }
  }
  const daysLeft = Math.ceil((bloom - now) / 86400000)
  // 기간 도달 = 열매가 열린 상태. 자리 선택 전까지 자라는 씨앗이 아니다.
  if (daysLeft < 0) return { stage: 'fruit', progress: 1, daysLeft }
  if (!Number.isFinite(created) || bloom <= created) {
    return { stage: daysLeft <= 0 ? 'flower' : 'sprout', progress: null, daysLeft }
  }
  const progress = Math.min(1, Math.max(0, (now - created) / (bloom - created)))
  const stage: SeedStage = progress < 1 / 3 ? 'seed' : progress < 2 / 3 ? 'sprout' : 'flower'
  return { stage, progress, daysLeft }
}

const STAGE_LABEL: Record<SeedStage, string> = {
  seed: '씨앗',
  sprout: '새싹',
  flower: '꽃',
  fruit: '열린 열매',
}

function SeedIllustration({ stage }: { stage: SeedStage }) {
  // 작은 SVG: 흙 언덕 위에 단계별 모습. 움직임은 globals.css의 cn-seed-sway가 담당한다.
  return (
    <svg
      className="cn-seed-illustration"
      data-stage={stage}
      width="64"
      height="56"
      viewBox="0 0 64 56"
      aria-hidden="true"
    >
      <ellipse cx="32" cy="50" rx="24" ry="5" fill="#8A6F52" opacity="0.55" />
      <ellipse cx="32" cy="48" rx="17" ry="4" fill="#5C4A35" opacity="0.7" />
      {stage === 'seed' && (
        <g>
          <ellipse cx="32" cy="44" rx="5" ry="6.5" fill="#C17F3C" />
          <path d="M32 38 q1.5 -3 4 -4" stroke="#7A8C6E" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}
      {stage !== 'seed' && (
        <g>
          <path d="M32 48 C32 40 32 34 32 28" stroke="#4A7C3F" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M32 38 C26 38 22 34 21 29 C27 29 31 32 32 38 Z" fill="#7A8C6E" />
          <path d="M32 34 C38 34 42 30 43 25 C37 25 33 28 32 34 Z" fill="#4A7C3F" />
        </g>
      )}
      {stage === 'fruit' && (
        <g>
          <circle cx="32" cy="26" r="10" fill="#D64545" />
          <path d="M32 17 q1 -5 5 -7" stroke="#5C4A35" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M37 11 C42 9 46 11 47 15 C42 17 38 15 37 11 Z" fill="#4A7C3F" />
        </g>
      )}
      {stage === 'flower' && (
        <g>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="15"
              rx="4.5"
              ry="7"
              fill="#E8A0B4"
              transform={`rotate(${deg} 32 22)`}
            />
          ))}
          <circle cx="32" cy="22" r="4" fill="#FFC95C" />
        </g>
      )}
    </svg>
  )
}

export default function SeedGrowthBlock({
  seedRooms,
  onRoomClick,
}: {
  seedRooms: SeedRoomInfo[]
  onRoomClick?: (roomId: string) => void
}) {
  if (!seedRooms.length) return null
  const hasFruit = seedRooms.some((r) => seedGrowth(r).stage === 'fruit')
  return (
    <section style={styles.section} aria-label="씨앗 방 성장">
      <div style={styles.title}>{hasFruit ? '🍎 열린 열매 · 🌱 자라는 씨앗' : '🌱 자라는 씨앗'}</div>
      <div style={styles.list}>
        {seedRooms.map((room) => {
          const { stage, progress, daysLeft } = seedGrowth(room)
          const caption =
            daysLeft === null
              ? '개화일을 기다리는 중이에요'
              : daysLeft > 0
                ? `꽃 피기까지 ${daysLeft}일`
                : stage === 'fruit'
                  ? '자리 정하기를 기다려요'
                  : '꽃이 피는 날이에요'
          return (
            <button
              key={room.id}
              type="button"
              style={styles.card}
              onClick={() => onRoomClick?.(room.id)}
            >
              <SeedIllustration stage={stage} />
              <span style={styles.cardBody}>
                <span style={styles.roomName}>{room.roomName || '씨앗 방'}</span>
                <span style={styles.caption}>
                  {STAGE_LABEL[stage]} 단계 · {caption}
                </span>
                {progress !== null && (
                  <span style={styles.track} aria-hidden="true">
                    <span
                      className="cn-seed-progress"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  section: { padding: '14px 16px 4px' },
  title: { fontSize: 13, fontWeight: 600, color: '#2C1810', marginBottom: 8 },
  list: { display: 'flex', flexDirection: 'column', gap: 8 },
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    textAlign: 'left',
    background: 'linear-gradient(135deg, rgba(122,140,110,0.12), rgba(255,243,196,0.25))',
    border: '1px solid rgba(74,124,63,0.22)',
    borderRadius: 14,
    padding: '10px 14px',
    cursor: 'pointer',
  },
  cardBody: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 },
  roomName: {
    fontSize: 13,
    fontWeight: 600,
    color: '#2C1810',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  caption: { fontSize: 11, color: '#5C4A35' },
  track: {
    display: 'block',
    height: 5,
    borderRadius: 999,
    background: 'rgba(92,61,46,0.12)',
    overflow: 'hidden',
    marginTop: 2,
  },
}
