import type { SeedRoomInfo } from '@/components/blocks/SeedGrowthBlock'

/**
 * 씨앗 방 추출 공용 기준 (마당·내 거실 동일).
 * seed_mode 방이 있을 때만 SeedGrowthBlock이 그려진다.
 */
export function mapSeedRooms(rooms: any[]): SeedRoomInfo[] {
  return (rooms || [])
    .filter((rm: any) => rm.seed_mode || rm.room_type === 'seed')
    .map((rm: any) => ({
      id: rm.id,
      roomName: rm.room_name,
      bloomDate: rm.bloom_date,
      createdAt: rm.created_at,
    }))
}
