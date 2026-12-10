/**
 * Retrieves room slots for a given house ID, including the latest post in each room.
 * @param supabase - Supabase client instance.
 * @param houseId - The ID of the house for which to retrieve room slots.
 * @returns An array of room objects, each containing room details and the latest post.
 */
export async function loadHouseRoomSlotsOptimized(supabase: any, houseId: string): Promise<any[]> {
  const { data: rooms } = await supabase
    .from('corenull_rooms')
    .select('id, room_name')
    .eq('house_id', houseId)
    .in('visibility', ['public', 'invite'])
    .order('created_at', { ascending: true })
    .limit(6);

  if (!rooms?.length) return [];

  const roomIds = rooms.map((r: any) => r.id);

  const { data: posts } = await supabase
    .from('messages')
    .select('room_id, id, content, meta, created_at, type')
    .in('room_id', roomIds)
    .in('type', ['post', 'fruit'])
    .not('meta', 'cs', '{"deleted":true}')
    .order('created_at', { ascending: false });

  const latestByRoom: Record<string, any> = {};

  for (const p of posts || []) {
    if (!latestByRoom[p.room_id]) latestByRoom[p.room_id] = p;
  }

  return rooms.map((rm: any) => ({
    roomId: rm.id,
    roomName: rm.room_name,
    latestPost: latestByRoom[rm.id] ? {
      id: latestByRoom[rm.id].id,
      content: latestByRoom[rm.id].content,
      media: latestByRoom[rm.id].meta?.media,
      created_at: latestByRoom[rm.id].created_at,
      comment_count: latestByRoom[rm.id].meta?.comment_count ?? 0,
      room_id: rm.id,
    } : null,
  }));
}