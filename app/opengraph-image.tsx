import { ImageResponse } from 'next/og'

// 페이스북 등 공유 미리보기 기본 카드 (1200x630).
// 글에 사진이 있으면 그 사진이 og:image로 먼저 쓰이고, 없을 때 이 카드가 뜬다.
export const runtime = 'edge'
export const alt = 'CoreNull 코어널 — 마당과 골목이 있는 생활 공간'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#111629',
          color: '#F5F0E8',
        }}
      >
        <svg width="220" height="220" viewBox="0 0 512 512">
          <path
            d="M 422.2 152.1 A 196 196 0 1 0 422.2 359.9"
            fill="none"
            stroke="#6D7688"
            strokeWidth="79"
            strokeLinecap="round"
          />
          <rect x="200" y="234" width="87" height="44" rx="22" fill="#D4B445" />
          <circle cx="333" cy="256" r="22" fill="#D4B445" />
        </svg>
        <div style={{ fontSize: 72, fontWeight: 700, marginTop: 24 }}>CoreNull</div>
        <div style={{ fontSize: 34, color: '#D4B445', marginTop: 12 }}>
          마당과 골목이 있는 생활 공간
        </div>
      </div>
    ),
    { ...size }
  )
}
