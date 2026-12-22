'use client'

import { useRouter } from 'next/navigation'

// 글쓰기 버튼 — 상단 공유 버튼 바로 아래, 오른쪽 끝 정렬.
// 큰 FAB가 콘텐츠를 가리지 않도록 상단 아이콘과 비슷한 크기로 둔다.
// zIndex 90: 상단바·탭바(100)와 사진 모달·각종 모달보다 아래,
// 히어로(40)보다는 위라 스크롤 중에도 보인다.
export default function FloatingActions() {
  const router = useRouter()

  return (
    <div
      className="app-shell-content"
      style={{
        position: 'fixed',
        top: '64px',
        left: 0,
        right: 0,
        height: 0,
        zIndex: 90,
        pointerEvents: 'none',
      }}
    >
      <button
        type="button"
        onClick={() => router.push('/write')}
        aria-label="글쓰기"
        title="글쓰기"
        style={{
          position: 'absolute',
          top: 0,
          right: '16px',
          width: '44px',
          height: '44px',
          borderRadius: '14px',
          background: '#2C1810',
          border: 'none',
          fontSize: '20px',
          lineHeight: 1,
          color: '#FBF8F2',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 14px rgba(44, 24, 16, 0.28)',
          pointerEvents: 'auto',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        ✏️
      </button>
    </div>
  )
}
