'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getOwnerKey, createOwnerKey } from '@/lib/ownerKey'
import {
  getPostInterestState,
  findInterestBookmark,
  interestPostBody,
  type BookmarkRow as InterestBookmark,
} from '@/lib/interest'
import { pickActiveHouse } from '@/lib/activeHouse'
import TopBar from '@/components/blocks/TopBar'
import LivingBlock from '@/components/blocks/LivingBlock'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import { PostBlockData } from '@/components/blocks/PostBlock'
import { NeighborChip, NeighborRoomSlot } from '@/components/blocks/NeighborContentBlock'
import { buildHouseRingData } from '@/lib/houseRings'
import { houseHeroBackground, houseAvatarUrl } from '@/lib/houseImages'
import InlineHeroImageControls from '@/components/corenull/InlineHeroImageControls'
import { createLivingSampleView } from '@/lib/livingSamples'
import HouseCreateForm from '@/components/corenull/HouseCreateForm'

type BookmarkRow = InterestBookmark

interface LivingPageClientProps {
  initialData: {
    ownerKey: string
    house: any | null
    corridor: any[]
    roomViews: any[]
    roomCount: number
    bookmarks: any[]
  } | null
}


function formatSince(iso?: string) {
  if (!iso) return undefined
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 부터`
}

export default function LivingPageClient({ initialData }: LivingPageClientProps) {
  const router = useRouter()

  const [ownerKey, setOwnerKey] = useState(initialData?.ownerKey || '')
  const [house, setHouse] = useState<any>(initialData?.house || null)
  const [corridor, setCorridor] = useState<NeighborChip[]>(initialData?.corridor || [])
  const [roomViews, setRoomViews] = useState<PostBlockData[]>(initialData?.roomViews || [])
  const [roomCount, setRoomCount] = useState(initialData?.roomCount || 0)
  const [loading, setLoading] = useState(!initialData)
  const [showHouseCreate, setShowHouseCreate] = useState(false)

  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>(initialData?.bookmarks || [])
  const [interestLoadingId, setInterestLoadingId] = useState<string | null>(null)

  // 서버 데이터가 없을 때(쿠키 없음) localStorage에서 ownerKey를 복구하고
  // 쿠키를 심은 뒤 서버 데이터를 다시 받는다. 실패해도 무한 로딩은 끝낸다.
  const refreshedRef = useRef(false)
  useEffect(() => {
    if (initialData) {
      setOwnerKey(initialData.ownerKey || '')
      setHouse(initialData.house || null)
      setCorridor(initialData.corridor || [])
      setRoomViews(initialData.roomViews || [])
      setRoomCount(initialData.roomCount || 0)
      setBookmarks(initialData.bookmarks || [])
      setLoading(false)
      return
    }
    const key = getOwnerKey()
    if (key) {
      setOwnerKey(key)
      if (!refreshedRef.current) {
        refreshedRef.current = true
        router.refresh()
        return
      }
    }
    setLoading(false)
  }, [initialData, router])

  const getInterestState = (postId: string, roomId?: string): 'none' | 'active' | 'ended' => {
    return getPostInterestState(bookmarks, postId, roomId)
  }

  const handleInterestClick = async (postId: string, roomId?: string) => {
    if (!ownerKey || interestLoadingId) return
    setInterestLoadingId(postId)
    const existing = findInterestBookmark(bookmarks, postId, roomId)
    if (!existing) {
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(interestPostBody(ownerKey, postId, roomId)),
      })
      const data = await res.json()
      if (data.data) setBookmarks((prev) => [...prev, data.data])
      else if (data._error) console.error('[interest]', data._error)
    } else {
      const action = existing.ended_at ? 'resume' : 'end'
      const res = await fetch('/api/corenull/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: existing.id, owner_key: ownerKey, action }),
      })
      const data = await res.json()
      if (data.data) {
        setBookmarks((prev) => prev.map((bm) => (bm.id === existing.id ? data.data : bm)))
      }
    }
    setInterestLoadingId(null)
  }

  const langFlag = house?.primary_language ? (globalThis as any).LANG_FLAG?.[house.primary_language] || '🌐' : '🌐'

  const LANG_FLAG: Record<string, string> = {
    ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
  }
  const resolvedLangFlag = house?.primary_language ? LANG_FLAG[house.primary_language] || '🌐' : '🌐'

  // 내 글이 없을 때만 화면 전용 예시 글로 채운다(DB에 쓰지 않음).
  // 실제 글이 생기면 예시는 보이지 않는다. 예시 글에는 PostBlock이 '예시' 배지를 붙인다.
  const showSamplePosts = !loading && roomViews.length === 0
  const sampleView = showSamplePosts ? createLivingSampleView(ownerKey || 'living-sample') : null
  const displayRoomViews = sampleView ? sampleView.posts : roomViews
  const corridorRoomCount = corridor.reduce((sum, chip) => sum + (chip.rooms?.length || 0), 0)
  // 방이 하나도 없을 때만 복도도 예시로 채운다. 실제 방이 있으면 그 방을 그대로 보여준다.
  const displayCorridor = sampleView && corridorRoomCount === 0 ? sampleView.corridor : corridor
  const isSamplePostId = (postId: string) => postId.startsWith('sample-')

  return (
    <div>
      <TopBar
        logo={<CoreNullLogo size="sm" />}
        title="거실"
        actions={
          house
            ? [
                {
                  key: 'yard',
                  emoji: '🌿',
                  label: '마당',
                  onClick: () => router.push('/yard'),
                },
              ]
            : []
        }
      />

      <LivingBlock
        loading={loading}
        background={houseHeroBackground(house, 'living')}
        heroControls={
          house && ownerKey ? (
            <InlineHeroImageControls
              houseId={house.id}
              ownerKey={ownerKey}
              view="living"
              imageUrl={house.living_image_url}
              position={house.living_image_position}
              onSaved={(nextHouse) => setHouse(nextHouse)}
            />
          ) : undefined
        }
        avatarControls={
          house && ownerKey ? (
            <InlineHeroImageControls
              houseId={house.id}
              ownerKey={ownerKey}
              view="avatar"
              imageUrl={house.avatar_url}
              onSaved={(nextHouse) => setHouse(nextHouse)}
            />
          ) : undefined
        }
        ring={buildHouseRingData({ createdAt: house?.created_at, roomCount, neighborCount: corridor.length })}
        avatar={
          houseAvatarUrl(house) ? (
            <img
              src={houseAvatarUrl(house)!}
              alt=""
              style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <span style={{ fontSize: 28 }}>🏡</span>
          )
        }
        doorplate={{
          langFlag: resolvedLangFlag,
          title: house?.title || '',
          description: house?.description,
          since: formatSince(house?.created_at),
          roomCount,
          cta: house
            ? {
                label: '+ 방 만들기',
                onClick: () => router.push('/write?new_room=1'),
              }
            : ownerKey
              ? { label: '+ 집 만들기', onClick: () => setShowHouseCreate(true) }
              : undefined,
        }}
        corridor={displayCorridor}
        onCorridorHouseClick={() => router.push('/yard')}
        onCorridorRoomClick={(roomId) => {
          if (roomId.startsWith('sample-')) return
          router.push(`/write?room_id=${roomId}`)
        }}
        corridorQuietCtaLabel="이 방에 첫 글 쓰기"
        roomViews={displayRoomViews}
        onPostClick={(postId, roomId) => {
          if (isSamplePostId(postId)) return
          if (roomId) router.push(`/rooms/${roomId}`)
          else router.push(`/posts/${postId}`)
        }}
        onCommentClick={(postId) => {
          if (isSamplePostId(postId)) return
          router.push(`/posts/${postId}`)
        }}
        showInterest
        getInterestState={getInterestState}
        interestLoadingId={interestLoadingId}
        onInterestClick={handleInterestClick}
        onInterestGoLibrary={() => router.push('/me/library')}
        enableInlineComment
        ownerKey={ownerKey}
      />
      {showHouseCreate && ownerKey && (
        <HouseCreateForm
          variant="modal"
          ownerKey={ownerKey}
          onClose={() => setShowHouseCreate(false)}
        />
      )}
    </div>
  )
}
