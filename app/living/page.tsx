import { cookies } from 'next/headers'
import { createSupabaseServerClient, resolveOwnerKeysFromUser } from '@/lib/supabaseServer'
import { getSupabase } from '@/lib/supabase'
import LivingPageClient from './LivingPageClient'
import { corridorRoomMeta, sortRoomsByCreated } from '@/lib/livingCorridor'
import { countAcceptedNeighbors } from '@/lib/houseNeighbors'
import { mapSeedRooms } from '@/lib/seedRooms'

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
  /** 1인 N집 전환 손잡이용 내 집 목록 */
  houses: any[]
  corridor: any[]
  roomViews: any[]
  roomCount: number
  /** 마당과 같은 기준의 수락 이웃 수 (나이테·문패) */
  neighborCount: number
  /** 내 거실 씨앗 성장 표시용 (seed_mode 방만) */
  seedRooms: any[]
  bookmarks: any[]
}

export default async function LivingPage() {
  const cookieStore = await cookies()
  const cookieOwnerKey = cookieStore.get('corenull_owner_key')?.value || ''
  const cookieActiveHouseId = cookieStore.get('corenull_active_house_id')?.value || ''

  // 마당(ServerYardPage)과 동일하게 로그인 세션 → owner_key 집합을 해석하고,
  // 쿠키 값을 집합에 합친다. 쿠키 단일 값만 보면 매핑 쪽 owner_key로 만든
  // 집을 못 찾아 방 0개가 된다.
  const supabaseServer = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabaseServer.auth.getUser()

  let ownerKeys: string[] = []
  if (!authError && user) {
    ownerKeys = await resolveOwnerKeysFromUser(user)
  }
  if (cookieOwnerKey && !ownerKeys.includes(cookieOwnerKey)) {
    ownerKeys = [...ownerKeys, cookieOwnerKey]
  }

  if (!ownerKeys.length) {
    return <LivingPageClient initialData={null} />
  }

  const ownerKey = cookieOwnerKey || ownerKeys[0]

  // 마당과 동일하게 service role 클라이언트로 조회한다.
  // anon 클라이언트는 RLS에 걸려 에러 없이 0행이 돌아올 수 있다.
  // 기존 거실 코드는 any 기반이라 타입 없는 클라이언트로 취급한다 (마당도 any[] 사용)
  const supabase: any = getSupabase()
  if (!supabase) {
    console.error('[living] supabase service client unavailable')
    return <LivingPageClient initialData={null} />
  }

  const [housesRes, bookmarksRes] = await Promise.all([
    supabase
      .from('corenull_houses')
      .select('*')
      .in('owner_key', ownerKeys)
      .order('created_at', { ascending: false }),
    supabase
      .from('corenull_bookmarks')
      .select('*')
      .in('owner_key', ownerKeys)
      .order('created_at', { ascending: false }),
  ])

  if (housesRes.error) console.error('[living] houses query error:', housesRes.error.message)
  if (bookmarksRes.error) console.error('[living] bookmarks query error:', bookmarksRes.error.message)

  const houses = housesRes.data || []
  const bookmarks = bookmarksRes.data || []
  // 마당에서 선택한 집(corenull_active_house_id 쿠키)을 거실에서도 같은 기준으로 본다.
  // houses(내 집 목록) 안에서만 찾으므로 남의 집 ID로는 열리지 않는다.
  const house = houses.find((h: any) => h.id === cookieActiveHouseId) || houses[0] || null

  if (!house) {
    return (
      <LivingPageClient
        initialData={{
          ownerKey,
          house: null,
          houses: [],
          corridor: [],
          roomViews: [],
          roomCount: 0,
          neighborCount: 0,
          seedRooms: [],
          bookmarks,
        }}
      />
    )
  }

  const roomsRes = await supabase
    .from('corenull_rooms')
    .select('*')
    .eq('house_id', house.id)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (roomsRes.error) console.error('[living] rooms query error:', roomsRes.error.message)
  // 방 정렬 기준 고정: 만든 순서 (복도 자리 흔들림 방지)
  const rooms = sortRoomsByCreated(roomsRes.data || [])
  const roomCount = rooms.length
  // 나이테·문패 이웃 수는 마당과 같은 기준(수락 이웃 수)으로 센다.
  const neighborCount = await countAcceptedNeighbors(supabase, house.id)

  const slots = await Promise.all(
    rooms.map(async (rm: any) => {
      const pd = await supabase
        .from('messages')
        .select('id, content, meta, created_at, room_id, type, harvested_at')
        .eq('room_id', rm.id)
        .in('type', ['post', 'fruit'])
        .not('meta', 'cs', '{"deleted":true}')
        .order('created_at', { ascending: false })
        .limit(20)
      const roomPosts = (pd.data || []).filter(
        (p: any) => !(p.type === 'fruit' && (p.harvested_at || p.meta?.place === 'study' || p.meta?.archived))
      )
      const latest = roomPosts[0]
      // 복도 방 신호: 글/댓글 수와 최근 활동(글·댓글 중 최신)
      const [postCountRes, commentRes] = await Promise.all([
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('room_id', rm.id)
          .in('type', ['post', 'fruit'])
          .not('meta', 'cs', '{"deleted":true}'),
        supabase
          .from('messages')
          .select('created_at', { count: 'exact' })
          .eq('room_id', rm.id)
          .eq('type', 'comment')
          .not('meta', 'cs', '{"deleted":true}')
          .order('created_at', { ascending: false })
          .limit(1),
      ])
      const lastActivityAt =
        [latest?.created_at, commentRes.data?.[0]?.created_at]
          .filter(Boolean)
          .sort()
          .reverse()[0] || null
      return {
        roomId: rm.id,
        roomName: rm.room_name,
        ...corridorRoomMeta(rm, {
          postCount: postCountRes.count ?? roomPosts.length,
          commentCount: commentRes.count ?? 0,
          lastActivityAt,
          latestPostMedia: latest?.meta?.media,
        }),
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
        houses: houses.map((h: any) => ({
          id: h.id,
          title: h.title,
          primary_language: h.primary_language,
        })),
        corridor,
        roomViews: views,
        roomCount,
        neighborCount,
        seedRooms: mapSeedRooms(rooms),
        bookmarks,
      }}
    />
  )
}
