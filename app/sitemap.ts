import type { MetadataRoute } from 'next'
import { getSupabase } from '@/lib/supabase'
import { SITE_URL } from '@/lib/metadata'

// 공개글만 검색 대상이다.
// - 광장(공개방 둘러보기 입구)
// - 공개방이 있는 집의 마당
// - 공개방 자체
// - 공개방 안의 글(댓글 제외)
// 비공개·이웃공개·가족 방과 그 안의 글, 개인 공간은 넣지 않는다.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${SITE_URL}/plaza`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
  ]

  const supabase = getSupabase()
  if (!supabase) return entries

  try {
    const { data: roomsData } = await supabase
      .from('corenull_rooms')
      .select('id, house_id, updated_at')
      .eq('visibility', 'public')
    const rooms = (roomsData ?? []) as {
      id: string
      house_id: string
      updated_at: string | null
    }[]
    if (rooms.length === 0) return entries

    const houseIds = [...new Set(rooms.map((r) => r.house_id).filter(Boolean))]
    for (const houseId of houseIds) {
      entries.push({
        url: `${SITE_URL}/houses/${houseId}/yard`,
        changeFrequency: 'weekly',
        priority: 0.7,
      })
    }

    for (const room of rooms) {
      entries.push({
        url: `${SITE_URL}/rooms/${room.id}`,
        lastModified: room.updated_at ? new Date(room.updated_at) : undefined,
        changeFrequency: 'weekly',
        priority: 0.6,
      })
    }

    const roomIds = rooms.map((r) => r.id)
    const { data: postsData } = await supabase
      .from('messages')
      .select('id, created_at, type')
      .in('room_id', roomIds)
      .neq('type', 'comment')
      .order('created_at', { ascending: false })
      .limit(5000)
    const posts = (postsData ?? []) as {
      id: string
      created_at: string | null
      type: string | null
    }[]
    for (const post of posts) {
      entries.push({
        url: `${SITE_URL}/posts/${post.id}`,
        lastModified: post.created_at ? new Date(post.created_at) : undefined,
        changeFrequency: 'monthly',
        priority: 0.5,
      })
    }
  } catch {
    // 조회 실패 시 광장만 반환한다. 비공개가 섞이는 것보다 낫다.
    return entries
  }

  return entries
}
