import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabaseServer'
import LivingClient from './LivingClient'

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
  relation: any
  corridor: any[]
  roomViews: any[]
  roomCount: number
  bookmarks: any[]
  canEnterLiving: boolean
  isOwner: boolean
}

export default async function HouseLivingPage({
  params,
}: {
  params: Promise<{ houseId: string }>
}) {
  const { houseId } = await params
  const cookieStore = await cookies()
  const ownerKey = cookieStore.get('corenull_owner_key')?.value || ''

  if (!ownerKey || !houseId) {
    return (
      <LivingClient
        initialData={null}
      />
    )
  }

  const supabase = await createSupabaseServerClient()

  const [hRes, rRes, bRes] = await Promise.all([
    supabase.from('corenull_houses').select('*').eq('id', houseId).single(),
    supabase.from('corenull_rooms').select('*').eq('house_id', houseId),
    supabase.from('corenull_bookmarks').select('*').eq('owner_key', ownerKey),
  ])

  const h = hRes.data || null
  const roomList = rRes.data || []
  const bookmarks = bRes.data || []

  // 내 집 목록 조회로 관계 판단
  const myHousesRes = await supabase
    .from('corenull_houses')
    .select('*')
    .eq('owner_key', ownerKey)
  const myHouses = myHousesRes.data || []
  const myHouse = myHouses[0] || null

  let relation: any = { kind: 'none' }
  let canEnterLiving = false
  let isOwner = false

  if (myHouse && h) {
    if (myHouse.id === houseId) {
      relation = { kind: 'self' }
      canEnterLiving = true
      isOwner = true
    } else {
      // 이웃 관계 확인
      const nbRes = await supabase
        .from('corenull_neighbors')
        .select('*, corenull_houses!corenull_neighbors_house_b_id_fkey(id, title)')
        .or(`house_a_id.eq.${myHouse.id},house_b_id.eq.${myHouse.id}`)
      const neighbors = nbRes.data || []
      const match = neighbors.find((n: any) => {
        const houseA = n.corenull_houses
        return houseA && houseA.id === houseId
      })
      if (!match) {
        relation = { kind: 'none' }
      } else if (match.status === 'accepted') {
        relation = { kind: 'accepted', neighborId: match.id }
        canEnterLiving = true
      } else if (match.direction === 'outgoing') {
        relation = { kind: 'pending_outgoing', neighborId: match.id }
      } else {
        relation = { kind: 'pending_incoming', neighborId: match.id }
      }
    }
  }

  if (!canEnterLiving || !h) {
    return (
      <LivingClient
        initialData={{
          ownerKey,
          house: h || null,
          relation,
          corridor: [],
          roomViews: [],
          roomCount: 0,
          bookmarks,
          canEnterLiving: false,
          isOwner: false,
        }}
      />
    )
  }

  const list = roomList
  const slots = await Promise.all(
    list.map(async (rm: any) => {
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
            house_name: h.title,
            room_name: rm.room_name,
            status: roomStatusLabel(rm),
            stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
            relation: isOwner ? '나' : '이웃',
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
                house_name: h.title,
                room_name: rm.room_name,
                status: roomStatusLabel(rm),
                stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                relation: isOwner ? '나' : '이웃',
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
      neighborId: `living-${h.id}`,
      houseId: h.id,
      title: h.title,
      langFlag: LANG_FLAG[h.primary_language] || '🏡',
      avatarUrl: h.avatar_url || null,
      coverUrl: h.living_image_url || null,
      rooms: slots,
    },
  ]

  return (
    <LivingClient
      initialData={{
        ownerKey,
        house: h,
        relation,
        corridor,
        roomViews: views,
        roomCount: list.length,
        bookmarks,
        canEnterLiving: true,
        isOwner,
      }}
    />
  )
}
