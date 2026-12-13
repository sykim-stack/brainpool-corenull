import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabaseServer'
import LivingPageClient from './LivingPageClient'

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

function roomStatusLabel(rm: any): string {
  const parts: string[] = []
  if (rm.visibility === 'public') parts.push('공개')
  else if (rm.visibility === 'invite') parts.push('이웃공개')
  else if (rm.visibility === 'private') parts.push('비공개')
  if (rm.seed_mode || rm.room_type === 'seed') parts.push('씨드')
  return parts.filter((v, i, a) => a.indexOf(v) === i).join(' · ') || '방'
}

type LivingInitialData = {
  ownerKey: string
  house: any | null
  corridor: any[]
  roomViews: any[]
  roomCount: number
  bookmarks: any[]
}

export default async function LivingPage() {
  const cookieStore = await cookies()
  const ownerKey = cookieStore.get('corenull_owner_key')?.value || ''

  if (!ownerKey) {
    return <LivingPageClient initialData={null} />
  }

  const supabase = await createSupabaseServerClient()

  const [housesRes, bookmarksRes] = await Promise.all([
    supabase
      .from('corenull_houses')
      .select('*')
      .eq('owner_key', ownerKey)
      .order('created_at', { ascending: false }),
    supabase
      .from('corenull_bookmarks')
      .select('*')
      .eq('owner_key', ownerKey)
      .order('created_at', { ascending: false }),
  ])

  const houses = housesRes.data || []
  const bookmarks = bookmarksRes.data || []
  const house = houses[0] || null

  if (!house) {
    return (
      <LivingPageClient
        initialData={{
          ownerKey,
          house: null,
          corridor: [],
          roomViews: [],
          roomCount: 0,
          bookmarks,
        }}
      />
    )
  }

  const roomsRes = await supabase
    .from('corenull_rooms')
    .select('*')
    .eq('house_id', house.id)
  const rooms = roomsRes.data || []
  const roomCount = rooms.length

  const slots = await Promise.all(
    rooms.map(async (rm: any) => {
      const pd = await supabase
        .from('messages')
        .select('id, content, meta, created_at, room_id, type')
        .eq('room_id', rm.id)
        .in('type', ['post', 'fruit'])
        .not('meta', 'cs', '{"deleted":true}')
        .order('created_at', { ascending: false })
        .limit(20)
      const roomPosts = pd.data || []
      const latest = roomPosts[0]
      return {
        roomId: rm.id,
        roomName: rm.room_name,
        posts: roomPosts.map((post: any) => ({
          id: post.id,
          content: post.content,
          media: post.meta?.media,
          created_at: post.created_at,
          comment_count: post.meta?.comment_count ?? 0,
          room_id: rm.id,
          view_meta: {
            house_name: house.title,
            room_name: rm.room_name,
            status: roomStatusLabel(rm),
            stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
            relation: '나',
          },
        })),
        latestPost: latest
          ? {
              id: latest.id,
              content: latest.content,
              media: latest.meta?.media,
              created_at: latest.created_at,
              comment_count: latest.meta?.comment_count ?? 0,
              room_id: rm.id,
              view_meta: {
                house_name: house.title,
                room_name: rm.room_name,
                status: roomStatusLabel(rm),
                stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                relation: '나',
              },
            }
          : null,
      }
    })
  )

  const views = slots
    .flatMap((s: any) => s.posts)
    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  const corridor = [
    {
      neighborId: `living-${house.id}`,
      houseId: house.id,
      title: house.title,
      langFlag: LANG_FLAG[house.primary_language] || '🏡',
      avatarUrl: house.avatar_url || null,
      coverUrl: house.living_image_url || null,
      rooms: slots,
    },
  ]

  return (
    <LivingPageClient
      initialData={{
        ownerKey,
        house,
        corridor,
        roomViews: views,
        roomCount,
        bookmarks,
      }}
    />
  )
}
