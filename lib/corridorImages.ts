// lib/corridorImages.ts
// 거실 복도 블록 배경 — 광장/마당 골목과 같은 public/alley 폴더
// 방 커버('방 문') 우선순위: 방 고유 이미지(cover_image_url) > 공용 복도 이미지.
// 최신 글 사진은 커버로 쓰지 않는다(슬라이드 안 최신글 미리보기 몫).
// 공용 이미지는 순번이 아니라 방 id 해시로 고정해, 방 순서가 바뀌어도
// 같은 방은 늘 같은 커버를 쓴다.

export const CORRIDOR_COVER_COUNT = 5

/** 방 목록 순번(0-based) → 공용 복도 커버 URL (기존 호출 호환용) */
export function roomCorridorCoverUrl(roomIndex: number): string {
  const n =
    ((Math.floor(roomIndex) % CORRIDOR_COVER_COUNT) + CORRIDOR_COVER_COUNT) %
    CORRIDOR_COVER_COUNT
  return `/alley/corridor-${String(n + 1).padStart(2, '0')}.jpg`
}

/** 방 id → 공용 복도 커버 URL. 같은 방은 순서와 무관하게 늘 같은 이미지. */
export function roomCorridorCoverUrlForRoom(roomId: string): string {
  let hash = 2166136261
  for (let i = 0; i < roomId.length; i++) {
    hash ^= roomId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const n = (hash >>> 0) % CORRIDOR_COVER_COUNT
  return `/alley/corridor-${String(n + 1).padStart(2, '0')}.jpg`
}
