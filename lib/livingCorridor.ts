// lib/livingCorridor.ts
// 거실 복도 방 슬롯 메타 — 내 거실/이웃 거실(서버·클라이언트 폴백)이 공유한다.
// 복도는 방마다 등불(최근 활동)·씨앗 단계·공개 범위·글/댓글 수를 보여주므로,
// 슬롯을 만드는 쪽이 이 메타를 함께 실어 보낸다.

export interface CorridorRoomStats {
  postCount?: number
  commentCount?: number
  /** 최신 글/댓글 중 더 최근 시각 (ISO). 없으면 null = 조용한 방 */
  lastActivityAt?: string | null
  /** (미사용) 과거 커버 폴백용 최신 글 meta.media — 커버는 이제 '방 문'이라 글 사진을 쓰지 않는다 */
  latestPostMedia?: unknown
}

/** 최신 글 미디어에서 첫 이미지 URL. 없으면 null */
export function latestPostImageUrl(media: unknown): string | null {
  if (!Array.isArray(media)) return null
  for (const item of media) {
    if (item && typeof item === 'object') {
      const m = item as { type?: unknown; url?: unknown }
      if (m.type === 'image' && typeof m.url === 'string' && m.url) return m.url
    }
  }
  return null
}

/**
 * 방 정렬 기준 고정: 만든 순서(created_at 오름차순), 같으면 id 순.
 * 복도에서 방 자리가 조회 순서에 따라 흔들리지 않게 한다.
 */
export function sortRoomsByCreated<T extends { id?: string; created_at?: string | null }>(
  rooms: T[],
): T[] {
  return rooms.slice().sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    if (ta !== tb) return ta - tb
    return String(a.id || '').localeCompare(String(b.id || ''))
  })
}

/**
 * 방 행 + 활동 통계 → 복도 슬롯 메타.
 * 커버는 '방 문'이다: 방 고유 이미지(cover_image_url)만 쓰고, 없으면 null
 * (컴포넌트가 방 id 고정 공용 복도 이미지로 채움). 최신 글 사진은 커버로
 * 쓰지 않는다 — 그 사진은 슬라이드 안 최신글 미리보기에서 발견한다.
 */
export function corridorRoomMeta(rm: any, stats: CorridorRoomStats) {
  return {
    coverUrl: rm.cover_image_url || null,
    visibility: (rm.visibility as string) || null,
    isSeed: !!(rm.seed_mode || rm.room_type === 'seed'),
    roomCreatedAt: (rm.created_at as string) || null,
    bloomDate: (rm.bloom_date as string) || null,
    postCount: stats.postCount ?? 0,
    commentCount: stats.commentCount ?? 0,
    lastActivityAt: stats.lastActivityAt || null,
  }
}
