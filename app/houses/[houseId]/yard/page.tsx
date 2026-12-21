import { getHouseMetadata } from '@/lib/metadata'
import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@/lib/supabaseServer'
import YardClient from './YardClient'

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

function isYardVisibleRoom(rm: any) {
  return rm.visibility === 'public' || rm.visibility === 'invite'
}

export async function generateMetadata({ params }: { params: Promise<{ houseId: string }> }) {
  const { houseId } = await params
  return getHouseMetadata(houseId)
}

type YardInitialData = {
  ownerKey: string
  house: any | null
  rooms: any[]
  publicPosts: any[]
  relations: any[]
  alleyNeighbors: any[]
  neighborCount: number
  bookmarks: any[]
  myHouseId: string | null
  relation: any
  isOwner: boolean
}

export default async function HouseYardPage({
  params,
}: {
  params: Promise<{ houseId: string }>
}) {
  const { houseId } = await params
  const cookieStore = await cookies()
  const ownerKey = cookieStore.get('corenull_owner_key')?.value || ''

  if (!ownerKey || !houseId) {
    return <YardClient initialData={null} />
  }

  const supabase = await createSupabaseServerClient()

  const [hRes, rRes, bRes, nbRes, myHousesRes] = await Promise.all([
    supabase.from('corenull_houses').select('*').eq('id', houseId).single(),
    supabase.from('corenull_rooms').select('*').eq('house_id', houseId),
    supabase.from('corenull_bookmarks').select('*').eq('owner_key', ownerKey),
    supabase
      .from('corenull_neighbors')
      .select('*, corenull_houses!corenull_neighbors_house_b_id_fkey(id, title, primary_language, avatar_url, yard_image_url)')
      .or(`house_a_id.eq.${houseId},house_b_id.eq.${houseId}`),
    supabase.from('corenull_houses').select('*').eq('owner_key', ownerKey),
  ])

  const h = hRes.data || null
  const roomList = rRes.data || []
  const bookmarks = bRes.data || []
  const neighbors = nbRes.data || []
  const myHouses = myHousesRes.data || []
  const myHouse = myHouses[0] || null
  const myHouseId = myHouse?.id || null

  const acceptedRows = neighbors.filter((n: any) => n.status === 'accepted' && n.house)
  // 문패·나이테 이웃 수는 거실과 같은 기준(수락 행 수)으로 센다.
  // join 별칭이 없어 n.house가 비는 서버 조회에서도 수가 0으로 떨어지지 않게 한다.
  const neighborCount = neighbors.filter((n: any) => n.status === 'accepted').length

  const relations = neighbors
    .filter((n: any) => n.house)
    .map((n: any) => ({
      id: n.id,
      status: n.status,
      direction: n.direction,
      title: n.house.title,
      houseId: n.house.id,
    }))

  // 골목 = accepted 이웃 우선
  const alley: any[] = await Promise.all(
    acceptedRows.map(async (n: any) => {
      const roomSlots = await loadHouseRoomSlots(supabase, n.house)
      return {
        neighborId: n.id,
        houseId: n.house.id,
        title: n.house.title,
        langFlag: LANG_FLAG[n.house.primary_language] || '🏡',
        avatarUrl: n.house.avatar_url || null,
        coverUrl: n.house.yard_image_url || null,
        rooms: roomSlots,
      }
    })
  )

  // 이웃이 부족하면 광장(discover) 집으로 채움
  const ALLEY_NEIGHBOR_THRESHOLD = 5
  const ALLEY_MAX_SLOTS = 6
  if (acceptedRows.length < ALLEY_NEIGHBOR_THRESHOLD) {
    try {
      const discRes = await supabase
        .from('corenull_houses')
        .select('id, title, primary_language, avatar_url, yard_image_url')
        .neq('id', houseId)
        .order('created_at', { ascending: false })
        .limit(40)
      const candidates = (discRes.data || [])
        .filter((h: any) => h?.id)
        .slice(0, Math.max(0, ALLEY_MAX_SLOTS - alley.length))

      const extras = await Promise.all(
        candidates.map(async (h: any) => {
          const roomSlots = await loadHouseRoomSlots(supabase, h)
          return {
            neighborId: `discover:${h.id}`,
            houseId: h.id,
            title: h.title,
            langFlag: LANG_FLAG[h.primary_language] || '🏡',
            avatarUrl: h.avatar_url || null,
            coverUrl: h.yard_image_url || null,
            rooms: roomSlots,
          }
        })
      )
      alley.push(...extras)
    } catch {
      /* discover 실패 시 이웃만 유지 */
    }
  }

  // 관계 상태 판단
  let relation: any = { kind: 'none' }
  let isOwner = false

  if (myHouse && h) {
    if (myHouse.id === houseId) {
      relation = { kind: 'self' }
      isOwner = true
    } else {
      const match = relations.find((r: any) => r.houseId === houseId)
      if (!match) {
        relation = { kind: 'none' }
      } else if (match.status === 'accepted') {
        relation = { kind: 'accepted', neighborId: match.id }
      } else if (match.direction === 'outgoing') {
        relation = { kind: 'pending_outgoing', neighborId: match.id }
      } else {
        relation = { kind: 'pending_incoming', neighborId: match.id }
      }
    }
  }

  // 공개 방의 최신 글 (마당 피드)
  const visibleRooms = roomList.filter(isYardVisibleRoom)
  let publicPosts: any[] = []
  if (visibleRooms.length > 0) {
    const perRoom = await Promise.all(
      visibleRooms.map(async (rm: any) => {
        const res = await supabase
          .from('messages')
          .select('*')
          .eq('room_id', rm.id)
          .in('type', ['post', 'comment', 'fruit'])
          .not('meta', 'cs', '{"deleted":true}')
          .order('created_at', { ascending: false })
          .limit(20)
        const latest = (res.data || []).find(
          (p: any) => p.type !== 'comment' && !(p.type === 'fruit' && (p.harvested_at || p.meta?.place === 'study' || p.meta?.archived))
        )
        if (!latest) return null
        return {
          id: latest.id,
          content: latest.content,
          media: latest.meta?.media,
          created_at: latest.created_at,
          comment_count: latest.comment_count ?? 0,
          room_id: rm.id,
          view_meta: {
            house_name: h?.title,
            room_name: rm.room_name,
            status: roomStatusLabel(rm),
            stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
          },
        }
      })
    )
    publicPosts = perRoom.filter(Boolean).sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
  }

  return (
    <YardClient
      initialData={{
        ownerKey,
        house: h,
        rooms: roomList,
        publicPosts,
        relations,
        alleyNeighbors: alley,
        neighborCount,
        bookmarks,
        myHouseId,
        relation,
        isOwner,
      }}
    />
  )
}

async function loadHouseRoomSlots(supabase: any, h: { id: string; title?: string }) {
  try {
    const rd = await supabase
      .from('corenull_rooms')
      .select('*')
      .eq('house_id', h.id)
    const list = (rd.data || []).filter(isYardVisibleRoom).slice(0, 6)
    return await Promise.all(
      list.map(async (rm: any) => {
        const pd = await supabase
          .from('messages')
          .select('*')
          .eq('room_id', rm.id)
          .in('type', ['post', 'comment', 'fruit'])
          .not('meta', 'cs', '{"deleted":true}')
          .order('created_at', { ascending: false })
          .limit(20)
        const latest = (pd.data || []).find(
          (p: any) => p.type !== 'comment' && !(p.type === 'fruit' && (p.harvested_at || p.meta?.place === 'study' || p.meta?.archived))
        )
        return {
          roomId: rm.id,
          roomName: rm.room_name,
          latestPost: latest
            ? {
                id: latest.id,
                content: latest.content,
                media: latest.meta?.media,
                created_at: latest.created_at,
                comment_count: latest.comment_count ?? 0,
                room_id: rm.id,
                view_meta: {
                  room_name: rm.room_name,
                  house_name: h.title,
                  status: roomStatusLabel(rm),
                  stage_emoji: rm.seed_mode || rm.room_type === 'seed' ? '🌱' : undefined,
                },
              }
            : null,
        }
      })
    )
  } catch {
    return []
  }
}