import type { Metadata } from 'next'
import { getSupabase } from '@/lib/supabase'

// 코어널 대표 주소. 검색엔진에는 이 도메인만 알린다.
// 설계: 집별로 검색에 걸리되, 공개글(공개방)만 검색 대상이다.
export const SITE_URL = 'https://corenull.meesomall.co.kr'

export const noindexMetadata: Metadata = {
  robots: { index: false, follow: false },
}

const indexMetadata: Metadata = {
  robots: { index: true, follow: true },
}

export async function getRoomMetadata(roomId: string): Promise<Metadata> {
  try {
    const supabase = getSupabase()
    if (!supabase) return noindexMetadata
    const { data } = await supabase
      .from('corenull_rooms')
      .select('room_name, visibility')
      .eq('id', roomId)
      .single()
    const room = data as { room_name: string | null; visibility: string } | null
    if (!room || room.visibility !== 'public') return noindexMetadata
    const url = `${SITE_URL}/rooms/${roomId}`
    return {
      ...indexMetadata,
      title: room.room_name ?? 'CoreNull',
      description: `${room.room_name} — CoreNull`,
      alternates: { canonical: url },
      openGraph: {
        title: room.room_name ?? 'CoreNull',
        description: `${room.room_name} — CoreNull`,
        url,
        type: 'website',
      },
    }
  } catch {
    return noindexMetadata
  }
}

export async function getPostMetadata(postId: string): Promise<Metadata> {
  try {
    const supabase = getSupabase()
    if (!supabase) return noindexMetadata
    const sc = supabase
    const { data: postData } = await sc
      .from('messages')
      .select('content, room_id, meta, type')
      .eq('id', postId)
      .single()
    const post = postData as {
      content: string
      room_id: string | null
      type: string | null
      meta: { media?: { type: string; url: string }[] }
    } | null
    // 댓글은 독립 글이 아니므로 검색 대상에서 제외한다.
    if (!post || post.type === 'comment') return noindexMetadata
    const { data: roomData } = await sc
      .from('corenull_rooms')
      .select('visibility')
      .eq('id', post.room_id ?? '')
      .single()
    const room = roomData as { visibility: string } | null
    if (!room || room.visibility !== 'public') return noindexMetadata
    const preview = post.content?.slice(0, 100) || ''
    const firstImage = post.meta?.media?.find((m) => m.type === 'image')
    const url = `${SITE_URL}/posts/${postId}`
    return {
      ...indexMetadata,
      title: preview || 'CoreNull 이야기',
      description: preview,
      alternates: { canonical: url },
      openGraph: {
        title: preview || 'CoreNull 이야기',
        description: preview,
        url,
        type: 'article',
        ...(firstImage ? { images: [{ url: firstImage.url }] } : {}),
      },
    }
  } catch {
    return noindexMetadata
  }
}

export async function getHouseMetadata(houseId: string): Promise<Metadata> {
  try {
    const supabase = getSupabase()
    if (!supabase) return noindexMetadata
    const { data } = await supabase
      .from('corenull_houses')
      .select('title, description')
      .eq('id', houseId)
      .single()
    const house = data as { title: string | null; description: string | null } | null
    if (!house) return noindexMetadata
    // 공개방이 하나도 없는 집은 검색에 올리지 않는다. 공개글만 검색 대상.
    const { data: publicRooms } = await supabase
      .from('corenull_rooms')
      .select('id')
      .eq('house_id', houseId)
      .eq('visibility', 'public')
      .limit(1)
    if (!publicRooms || publicRooms.length === 0) return noindexMetadata
    const url = `${SITE_URL}/houses/${houseId}/yard`
    return {
      ...indexMetadata,
      title: house.title ?? 'CoreNull',
      description: house.description || `${house.title} — CoreNull`,
      alternates: { canonical: url },
      openGraph: {
        title: house.title ?? 'CoreNull',
        description: house.description || `${house.title} — CoreNull`,
        url,
        type: 'website',
      },
    }
  } catch {
    return noindexMetadata
  }
}
