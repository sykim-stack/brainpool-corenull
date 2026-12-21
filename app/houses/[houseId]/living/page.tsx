import { cookies } from 'next/headers'
import { createSupabaseServerClient, resolveOwnerKeysFromUser } from '@/lib/supabaseServer'
import { getSupabase } from '@/lib/supabase'
import LivingClient from './LivingClient'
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
  relation: any
  corridor: any[]
  roomViews: any[]
  roomCount: number
  /** 나이테·문패용 전체 방 수 (이웃 거실은 복도 표시 방 수와 다를 수 있다) */
  totalRoomCount: number
  /** 마당과 같은 기준의 수락 이웃 수 (나이테·문패) */
  neighborCount: number
  /** 내 집일 때 집 전환 손잡이용 내 집 목록 */
  myHouses: any[]
  /** 내 집일 때만 씨앗 성장 표시용 (이웃 거실은 빈 배열) */
  seedRooms: any[]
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
  const cookieOwnerKey = cookieStore.get('corenull_owner_key')?.value || ''

  // 마당/내 거실과 동일하게 로그인 세션 → owner_key 집합 + 쿠키 합집합
  const supabaseServer = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabaseServer.auth.getUser()

  let ownerKeys: string[] = []
  if (!authError && user) {
    ownerKeys = await resolveOwnerKeysFromUser(user)
  }
  if (cookieOwnerKey && !ownerKeys.includes(cookieOwnerKey)) {
    ownerKeys = [...ownerKeys, cookieOwnerKey]
  }

  if (!ownerKeys.length || !houseId) {
    return (
      <LivingClient
        initialData={null}
      />
    )
  }

  const ownerKey = cookieOwnerKey || ownerKeys[0]

  // service role 조회(RLS 우회). 입장 권한은 아래 canEnterLiving 검사가
  // 기존 그대로 판단하므로, 조회 클라이언트 교체가 권한을 넓히지 않는다.
  // 기존 거실 코드는 any 기반이라 타입 없는 클라이언트로 취급한다 (마당도 any[] 사용)
  const supabase: any = getSupabase()
  if (!supabase) {
    console.error('[house-living] supabase service client unavailable')
    return <LivingClient initialData={null} />
  }

  const [hRes, rRes, bRes] = await Promise.all([
    supabase.from('corenull_houses').select('*').eq('id', houseId).single(),
    supabase
      .from('corenull_rooms')
      .select('*')
      .eq('house_id', houseId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }),
    supabase.from('corenull_bookmarks').select('*').in('owner_key', ownerKeys),
  ])

  if (hRes.error) console.error('[house-living] house query error:', hRes.error.message)
  if (rRes.error) console.error('[house-living] rooms query error:', rRes.error.message)
  if (bRes.error) console.error('[house-living] bookmarks query error:', bRes.error.message)

  const h = hRes.data || null
  const roomList = rRes.data || []
  const bookmarks = bRes.data || []

  // 내 집 목록 조회로 관계 판단
  const myHousesRes = await supabase
    .from('corenull_houses')
    .select('*')
    .in('owner_key', ownerKeys)
  if (myHousesRes.error) console.error('[house-living] my houses query error:', myHousesRes.error.message)
  const myHouses = myHousesRes.data || []
  const myHouse = myHouses.find((mh: any) => mh.id === houseId) || myHouses[0] || null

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
          totalRoomCount: 0,
          neighborCount: 0,
          seedRooms: [],
          myHouses: [],
          bookmarks,
          canEnterLiving: false,
          isOwner: false,
        }}
      />
    )
  }

  // 이웃 거실은 공개/이웃공개 방만 (클라이언트 폴백과 동일 기준), 정렬은 만든 순서 고정
  const list = sortRoomsByCreated(
    isOwner
      ? roomList
      : roomList.filter((rm: any) => rm.visibility === 'public' || rm.visibility === 'invite')
  )
  const slots = await Promise.all(
    list.map(async (rm: any) => {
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

  // 나이테·문패는 이 집 마당과 같은 기준: 전체 방 수 + 수락 이웃 수.
  // 복도·최신글 표시는 이웃에게 보이는 방만으로 유지한다.
  const neighborCount = await countAcceptedNeighbors(supabase, h.id)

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
        totalRoomCount: roomList.length,
        neighborCount,
        seedRooms: isOwner ? mapSeedRooms(roomList) : [],
        myHouses: isOwner
          ? myHouses.map((mh: any) => ({
              id: mh.id,
              title: mh.title,
              primary_language: mh.primary_language,
            }))
          : [],
        bookmarks,
        canEnterLiving: true,
        isOwner,
      }}
    />
  )
}
