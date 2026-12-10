import { getRoomMetadata } from '@/lib/metadata'
import RoomClient from './RoomClient'
import { createSupabaseServerClient } from '@/lib/supabaseServer'
import { cookies } from 'next/headers'

type RoomInitialData = {
  room: any
  house: any | null
  members: any[]
  posts: any[]
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return getRoomMetadata(id)
}

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: roomId } = await params
  const cookieStore = await cookies()
  const supabase = await createSupabaseServerClient()

  // 서버에서 초기 데이터 미리 조회 (실패 시 빈 객체로 폴백, RoomClient가 API로 재시도)
  let roomData: any = null
  let houseData: any = null
  let membersData: any[] = []
  let postsData: any[] = []

  try {
    const roomRes = await supabase
      .from('corenull_rooms')
      .select('*')
      .eq('id', roomId)
      .single()
    roomData = roomRes.data || null
  } catch {
    roomData = null
  }

  if (roomData?.house_id) {
    try {
      const houseRes = await supabase
        .from('corenull_houses')
        .select('*')
        .eq('id', roomData.house_id)
        .single()
      houseData = houseRes.data || null
    } catch {
      houseData = null
    }
  }

  if (roomData?.owner_key) {
    try {
      const membersRes = await supabase
        .from('corenull_members')
        .select('*')
        .eq('house_id', roomData.house_id)
        .eq('room_id', roomId)
      membersData = membersRes.data || []
    } catch {
      membersData = []
    }

    try {
      const postsRes = await supabase
        .from('messages')
        .select('*')
        .eq('room_id', roomId)
        .in('type', ['post', 'comment', 'fruit'])
        .not('meta', 'cs', '{"deleted":true}')
        .order('created_at', { ascending: true })
      postsData = postsRes.data || []
    } catch {
      postsData = []
    }
  }

  const initialData: RoomInitialData | null = roomData
    ? {
        room: roomData,
        house: houseData,
        members: membersData,
        posts: postsData,
      }
    : null

  return <RoomClient initialData={initialData} />
}