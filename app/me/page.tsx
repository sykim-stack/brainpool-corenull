'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getOwnerKey, setOwnerKey as persistOwnerKey } from '@/lib/ownerKey'
import { pickActiveHouse, setActiveHouseId } from '@/lib/activeHouse'
import { buildHouseRingData } from '@/lib/houseRings'
import { houseHeroBackground, houseAvatarUrl } from '@/lib/houseImages'
import TopBar from '@/components/blocks/TopBar'
import HeroBlock from '@/components/blocks/HeroBlock'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import OwnerGate from '@/components/corenull/OwnerGate'
import AppHandoffButtons from '@/components/corenull/AppHandoffButtons'
import { mapOpportunities } from '@/lib/discoveries'
import type { DiscoveryItem } from '@/components/blocks/DiscoveryBlock'
import { useGoogleLogin } from '@/hooks/useGoogleLogin'
import { useInAppBrowser, InAppBrowserNotice } from '@/components/corenull/InAppBrowserGate'

// /me — 현관. 대문 안쪽, 집으로 들어가는 길목.
// 문패(집 이름·커버·나이테·날씨) → 방으로 가는 문(서재·내 글·이웃·집 손보기)
// → 열쇠걸이(기기 연결·Google 복구 열쇠·다른 앱 연결).
// 로그인리스가 기본이고 Google은 집을 잃었을 때 되찾는 열쇠다.

type LoadState = 'loading' | 'ready' | 'error'

const LANG_FLAG: Record<string, string> = {
  ko: '🇰🇷', vi: '🇻🇳', en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳',
}

export default function MePage() {
  const [library, setLibrary] = useState<any>(null)
  const [ownerKey, setOwnerKeyState] = useState('')
  const [ownerReady, setOwnerReady] = useState(false)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [myHouses, setMyHouses] = useState<any[]>([])
  const [pendingReceived, setPendingReceived] = useState<number | null>(null)
  const [discoveryItems, setDiscoveryItems] = useState<DiscoveryItem[]>([])
  const [discoveryState, setDiscoveryState] = useState<LoadState>('loading')
  const [acceptedNeighbors, setAcceptedNeighbors] = useState(0)
  const [syncCode, setSyncCode] = useState('')
  const [inputCode, setInputCode] = useState('')
  const [syncMode, setSyncMode] = useState<'none' | 'show' | 'input'>('none')
  const [syncMsg, setSyncMsg] = useState('')
  const router = useRouter()

  const { googleRef, available: googleAvailable, error: googleError } = useGoogleLogin(handleGoogleConnect)
  const { isInApp, name: inAppName } = useInAppBrowser()

  const load = useCallback(async (key: string) => {
    setLoadState('loading')
    setDiscoveryState('loading')
    try {
      const [libRes, houseRes] = await Promise.all([
        fetch(`/api/corenull/library?owner_key=${encodeURIComponent(key)}`),
        fetch(`/api/corenull/houses?owner_key=${encodeURIComponent(key)}`),
      ])
      const lib = await libRes.json().catch(() => null)
      const h = await houseRes.json().catch(() => null)
      if (!libRes.ok || !lib?.data || !houseRes.ok || !Array.isArray(h?.data)) {
        throw new Error('me_load_failed')
      }
      setLibrary(lib.data)
      setMyHouses(h.data)
      setLoadState('ready')

      // 이웃 숫자는 이웃 페이지와 같은 활성 집 기준.
      const activeHouse = pickActiveHouse(h.data)
      if (!activeHouse) {
        setPendingReceived(0)
        setAcceptedNeighbors(0)
      } else {
        try {
          const nbRes = await fetch(`/api/corenull/houses?action=neighbors&house_id=${activeHouse.id}`)
          const nb = await nbRes.json().catch(() => null)
          if (!nbRes.ok || !Array.isArray(nb?.data)) throw new Error('neighbors_load_failed')
          setPendingReceived(
            nb.data.filter((n: any) => n.status === 'pending' && n.direction === 'incoming').length
          )
          setAcceptedNeighbors(nb.data.filter((n: any) => n.status === 'accepted').length)
        } catch {
          setPendingReceived(null)
        }
      }

      // 오늘의 발견 — 조회만 하고 소비하지 않는다. 현관을 봐도 카드는 남는다.
      try {
        const oppRes = await fetch('/api/corenull/opportunities')
        const opp = await oppRes.json().catch(() => null)
        if (!oppRes.ok || !Array.isArray(opp?.data)) throw new Error('opportunities_load_failed')
        setDiscoveryItems(mapOpportunities(opp.data))
        setDiscoveryState('ready')
      } catch {
        setDiscoveryItems([])
        setDiscoveryState('error')
      }
    } catch {
      setLoadState('error')
    }
  }, [])

  useEffect(() => {
    const key = getOwnerKey()
    setOwnerKeyState(key)
    setOwnerReady(true)
    if (!key) {
      setLoadState('ready')
      return
    }
    void load(key)
  }, [load])

  function handleGoogleConnect(ownerKey: string) {
    persistOwnerKey(ownerKey)
    setSyncMsg('✅ 기존 집 복구 완료. Google 계정으로 기존 주인을 찾았습니다.')
    void load(ownerKey)
  }

  const handleGenerateCode = async () => {
    if (!ownerKey) return
    const res = await fetch('/api/identity?action=link-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ owner_key: ownerKey }),
    })
    const data = await res.json()
    if (data.data?.code) {
      setSyncCode(data.data.code)
      setSyncMode('show')
      setSyncMsg('')
    } else {
      setSyncMsg(data._error || '코드 생성 실패')
    }
  }

  const handleRedeemCode = async () => {
    if (!inputCode.trim()) return
    const res = await fetch('/api/identity?action=redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: inputCode.trim(), owner_key: ownerKey }),
    })
    const data = await res.json()
    if (data.data?.owner_key) {
      persistOwnerKey(data.data.owner_key)
      setOwnerKeyState(data.data.owner_key)
      setSyncMsg('✅ 기기 연결 완료')
      setSyncMode('none')
      setInputCode('')
      void load(data.data.owner_key)
    } else {
      setSyncMsg(data._error || '코드가 유효하지 않아요')
    }
  }

  const handleUnlink = async () => {
    const ok = window.confirm(
      'Google 연결을 해제할까요?\n집과 글은 그대로 남아요. 다른 기기에서 Google로 되찾는 열쇠만 끊어져요. 다시 연결하면 이어져요.',
    )
    if (!ok) return
    const res = await fetch('/api/identity/unlink', { method: 'POST' }).catch(() => null)
    const data = res ? await res.json().catch(() => null) : null
    if (res?.ok && data?.data?.unlinked) {
      setSyncMsg('연결을 해제했어요. 집과 글은 그대로예요.')
    } else {
      setSyncMsg(data?.message || '해제하지 못했어요. 먼저 Google 복구 열쇠로 연결해 주세요.')
    }
  }

  const activeHouse = pickActiveHouse(myHouses)
  const roomCount = activeHouse?.corenull_rooms?.length || 0
  const fruitCount = library?.harvested_fruits?.length || 0
  const postCount = library?.my_posts?.length || 0
  const badge = (count: number) =>
    loadState === 'loading' ? '…' : loadState === 'error' ? '—' : String(count)

  const switchHouse = (house: any) => {
    setActiveHouseId(house.id)
    setMyHouses((prev) => [...prev])
    void load(ownerKey)
  }

  if (!ownerReady) return null
  if (!ownerKey) return <OwnerGate />

  const doors = [
    {
      icon: '📚',
      label: '서재',
      desc: '열매와 기억이 머무는 방',
      count: `열매 ${badge(fruitCount)}`,
      onClick: () => router.push('/me/library?tab=fruits'),
    },
    {
      icon: '📝',
      label: '내 글',
      desc: '내가 남긴 이야기',
      count: badge(postCount),
      onClick: () => router.push('/me/library?tab=posts'),
    },
    {
      icon: '🤝',
      label: '이웃',
      desc: pendingReceived && pendingReceived > 0 ? `받은 신청 ${pendingReceived}건이 기다려요` : '골목에서 맺은 인연',
      count: badge(acceptedNeighbors),
      onClick: () => router.push('/me/neighbors'),
    },
    {
      icon: '🌌',
      label: '마인드월드',
      desc: '오늘 발견한 나 · 주인만 보는 방',
      count: '',
      onClick: () => router.push('/me/mindworld'),
    },
    {
      icon: '🏡',
      label: activeHouse ? '집 손보기' : '집 만들기',
      desc: activeHouse ? '마당·거실 배경 바꾸기' : '아직 내 집이 없어요',
      count: '',
      onClick: () =>
        activeHouse
          ? router.push(`/me/house?house=${encodeURIComponent(activeHouse.id)}`)
          : router.push('/houses/create'),
    },
  ]

  // 생활 신호 — 실제 데이터만, 현관에 남겨진 메모처럼 조용히.
  const seedRooms = (activeHouse?.corenull_rooms || []).filter((r: any) => r.seed_mode)
  const dueSeedRooms = seedRooms.filter(
    (r: any) => r.bloom_date && new Date(r.bloom_date).getTime() <= Date.now()
  )
  const growingSeedCount = seedRooms.length - dueSeedRooms.length
  const signals: { icon: string; text: string; onClick: () => void }[] = []
  if (pendingReceived && pendingReceived > 0) {
    signals.push({
      icon: '🤝',
      text: `받은 이웃 신청 ${pendingReceived}건이 기다려요`,
      onClick: () => router.push('/me/neighbors'),
    })
  }
  for (const d of discoveryItems) {
    signals.push({
      icon: '📌',
      text: d.label,
      onClick: () =>
        d.roomId
          ? router.push(`/rooms/${d.roomId}`)
          : d.houseId
            ? router.push(`/houses/${d.houseId}/living`)
            : router.push('/yard'),
    })
  }
  if (dueSeedRooms.length > 0) {
    signals.push({
      icon: '🍎',
      text: `🍎 열린 열매 ${dueSeedRooms.length}곳이 자리 정하기를 기다려요`,
      onClick: () =>
        dueSeedRooms.length === 1
          ? router.push(`/rooms/${dueSeedRooms[0].id}`)
          : router.push('/living'),
    })
  }
  if (growingSeedCount > 0) {
    signals.push({
      icon: '🌱',
      text: `씨앗방 ${growingSeedCount}곳이 자라고 있어요`,
      onClick: () => router.push('/living'),
    })
  }
  const signalsPartialError =
    loadState === 'ready' && (pendingReceived === null || discoveryState === 'error')

  return (
    <div>
      <TopBar logo={<CoreNullLogo size="sm" />} title="현관" />
      {isInApp && <InAppBrowserNotice name={inAppName} />}

      {/* 문패 — 실내 변형이라 비·눈 입자 대신 창가 빛·램프 온기로 날씨를 읽는다 */}
      <div className="cn-library-section" style={{ animationDelay: '0ms' }}>
        <HeroBlock
          variant="living"
          background={houseHeroBackground(activeHouse, 'living')}
          ring={buildHouseRingData({
            createdAt: activeHouse?.created_at,
            roomCount,
            neighborCount: acceptedNeighbors,
          })}
          avatar={
            houseAvatarUrl(activeHouse) ? (
              <img loading="lazy" decoding="async"
                src={houseAvatarUrl(activeHouse)!}
                alt=""
                style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              <span style={{ fontSize: 42 }}>🏡</span>
            )
          }
          doorplate={{
            langFlag: activeHouse ? LANG_FLAG[activeHouse.primary_language] : undefined,
            title: activeHouse?.title || '현관',
            description: activeHouse
              ? '대문 안쪽, 집으로 들어가는 길목'
              : '아직 집이 없어요. 집을 만들면 이곳이 내 현관이 돼요',
            roomCount: activeHouse ? roomCount : undefined,
            neighborCount: activeHouse ? acceptedNeighbors : undefined,
            cta: activeHouse
              ? undefined
              : { label: '집 만들기', onClick: () => router.push('/houses/create') },
          }}
          doorplateHandles={
            myHouses.length > 1 ? (
              <div style={styles.houseChips} role="group" aria-label="집 전환">
                {myHouses.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={h.id === activeHouse?.id}
                    style={{ ...styles.houseChip, ...(h.id === activeHouse?.id ? styles.houseChipActive : {}) }}
                    onClick={() => switchHouse(h)}
                  >
                    🏡 {h.title}
                  </button>
                ))}
              </div>
            ) : undefined
          }
        />
      </div>

      <div style={styles.body}>
        {loadState === 'error' && (
          <div style={styles.errorBox} role="alert">
            <span>현관 정보를 불러오지 못했어요.</span>
            <button type="button" style={styles.retryBtn} onClick={() => void load(ownerKey)}>
              다시 불러오기
            </button>
          </div>
        )}

        {/* 방으로 가는 문들 */}
        <div className="cn-library-section" style={{ ...styles.doors, animationDelay: '90ms' }}>
          {doors.map((door) => (
            <button key={door.label} type="button" style={styles.door} onClick={door.onClick}>
              <span style={styles.doorIcon}>{door.icon}</span>
              <span style={styles.doorLabel}>{door.label}</span>
              <span style={styles.doorDesc}>{door.desc}</span>
              {door.count && <span style={styles.doorCount}>{door.count}</span>}
            </button>
          ))}
        </div>

        {/* 생활 신호 — 소식이 없으면 조용한 현관 그대로 */}
        {loadState !== 'error' && (
          <div className="cn-library-section" style={{ ...styles.signals, animationDelay: '120ms' }}>
            <div style={styles.signalsTitle}>📌 현관에 남겨진 소식</div>
            {signals.length > 0 ? (
              signals.map((signal, i) => (
                <button
                  key={`${signal.text}-${i}`}
                  type="button"
                  style={styles.signalNote}
                  onClick={signal.onClick}
                >
                  <span aria-hidden>{signal.icon}</span>
                  <span style={styles.signalText}>{signal.text}</span>
                  <span aria-hidden style={styles.signalArrow}>›</span>
                </button>
              ))
            ) : loadState === 'loading' || discoveryState === 'loading' ? (
              <p style={styles.signalCalm}>소식을 확인하고 있어요…</p>
            ) : signalsPartialError ? (
              <p style={styles.signalCalm}>
                일부 소식을 불러오지 못했어요.{' '}
                <button type="button" style={styles.signalRetry} onClick={() => void load(ownerKey)}>
                  다시 불러오기
                </button>
              </p>
            ) : (
              <p style={styles.signalCalm}>오늘은 현관이 조용해요.</p>
            )}
            {signals.length > 0 && signalsPartialError && (
              <p style={styles.signalCalm}>일부 소식은 불러오지 못했어요.</p>
            )}
          </div>
        )}

        {loadState === 'ready' && activeHouse && acceptedNeighbors === 0 && (
          <div className="cn-library-section" style={{ ...styles.emptyScene, animationDelay: '140ms' }}>
            <div style={styles.emptyEmoji}>🌱</div>
            <p style={styles.emptyTitle}>아직 이웃이 없어요</p>
            <p style={styles.emptyText}>광장 골목을 걸어보면 마음에 드는 집을 만날 수 있어요.</p>
            <button type="button" style={styles.emptyCta} onClick={() => router.push('/plaza')}>
              광장에서 발견하기
            </button>
          </div>
        )}

        {/* 열쇠걸이 — 연결은 현관 구석에 접어 둔다 */}
        <details className="cn-library-section" style={{ ...styles.keyRack, animationDelay: '180ms' }}>
          <summary style={styles.keyRackSummary}>
            <span>🗝️ 열쇠걸이</span>
            <span style={styles.keyRackHint}>기기 연결 · Google 복구 열쇠 · 다른 앱 연결</span>
          </summary>

          <div style={styles.keySection}>
            <div style={styles.keyTitle}>기기 연결</div>
            <div style={styles.keyDesc}>다른 기기에서 같은 집으로 들어가려면</div>
            <div style={{ display: 'flex', gap: 8, padding: '0 16px 12px' }}>
              <button
                type="button"
                style={{ ...styles.syncBtn, ...(syncMode === 'show' ? styles.syncBtnActive : {}) }}
                onClick={handleGenerateCode}
              >
                코드 만들기
              </button>
              <button
                type="button"
                style={{ ...styles.syncBtn, ...(syncMode === 'input' ? styles.syncBtnActive : {}) }}
                onClick={() => { setSyncMode('input'); setSyncMsg('') }}
              >
                코드 입력
              </button>
            </div>
            {syncMode === 'show' && syncCode && (
              <div style={styles.syncBox}>
                <div style={styles.syncCode}>{syncCode}</div>
                <div style={styles.syncExpiry}>10분 안에 입력하세요</div>
              </div>
            )}
            {syncMode === 'input' && (
              <div style={styles.syncBox}>
                <input
                  style={styles.syncInput}
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  placeholder="코드"
                />
                <button type="button" style={styles.syncConfirmBtn} onClick={handleRedeemCode}>연결</button>
              </div>
            )}
            {syncMsg && <div style={styles.syncMsg}>{syncMsg}</div>}
          </div>

          <div style={styles.keySection}>
            <div style={styles.keyTitle}>Google 복구 열쇠</div>
            <div style={styles.keyDesc}>
              평소에는 로그인 없이 지내요. 기기를 바꾸거나 집을 잃어버렸을 때 되찾는 열쇠예요.
            </div>
            <div style={styles.googleConnectBox}>
              {googleAvailable ? (
                <div ref={googleRef} style={styles.googleBtnWrap} />
              ) : googleError ? (
                <div style={styles.syncHint}>Google 버튼을 불러오지 못했어요.</div>
              ) : (
                <div style={styles.syncHint}>Google 연결은 관리자 설정 중입니다.</div>
              )}
            </div>
          </div>

          <div style={styles.keySection}>
            <div style={styles.keyTitle}>연결 해제</div>
            <div style={styles.keyDesc}>
              Google 복구 열쇠를 끊어요. 집과 글은 그대로 남고, 다시 연결하면 이어져요.
            </div>
            <div style={{ padding: '0 16px 12px' }}>
              <button type="button" style={styles.syncBtn} onClick={handleUnlink}>
                Google 연결 해제
              </button>
            </div>
          </div>

          <div style={styles.keySection}>
            <div style={styles.keyTitle}>다른 앱으로 연결</div>
            <div style={styles.keyDesc}>같은 주인으로 다른 앱 열기</div>
            <AppHandoffButtons />
          </div>
        </details>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  body: {
    width: 'min(680px, calc(100% - 32px))',
    margin: '0 auto',
    padding: '16px 0 40px',
    boxSizing: 'border-box',
  },
  errorBox: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    background: 'rgba(138,75,42,0.08)', border: '1px solid rgba(138,75,42,0.2)',
    borderRadius: 12, padding: '12px 14px', marginBottom: 12,
    fontSize: 13, color: '#8A4B2A',
  },
  retryBtn: {
    flexShrink: 0, padding: '6px 12px', borderRadius: 999,
    background: '#FEFCF8', border: '1px solid rgba(138,75,42,0.3)',
    fontSize: 12, color: '#8A4B2A', cursor: 'pointer',
  },
  houseChips: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10,
  },
  houseChip: {
    padding: '6px 12px', borderRadius: 999, background: 'rgba(254,252,248,0.75)',
    border: '1px solid rgba(92,61,46,0.2)', fontSize: 12, color: '#5C4A35', cursor: 'pointer',
  },
  houseChipActive: { background: '#2C1810', color: '#FEFCF8', border: '1px solid #2C1810' },
  doors: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: 10,
    marginBottom: 12,
  },
  door: {
    display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4,
    padding: '16px 14px', borderRadius: 16, textAlign: 'left', font: 'inherit',
    background: 'linear-gradient(180deg, #FEFCF8 0%, #F7EFE0 100%)',
    border: '1px solid rgba(92,61,46,0.14)',
    boxShadow: 'inset 0 0 0 3px rgba(254,252,248,0.6), 0 2px 8px rgba(92,61,46,0.06)',
    cursor: 'pointer', minWidth: 0,
  },
  doorIcon: { fontSize: 24, marginBottom: 2 },
  doorLabel: { fontSize: 15, fontWeight: 600, color: '#1C1208' },
  doorDesc: { fontSize: 11, color: '#9A8470', lineHeight: 1.45 },
  doorCount: {
    marginTop: 4, fontSize: 11, fontWeight: 600, color: '#8A5A22',
    background: 'rgba(193,127,60,0.12)', borderRadius: 999, padding: '2px 8px',
  },
  signals: {
    background: '#FEFCF8', borderRadius: 16,
    border: '1px solid rgba(92,61,46,0.12)',
    padding: '14px 16px 10px', marginBottom: 12,
  },
  signalsTitle: { fontSize: 13, fontWeight: 600, color: '#5C4A35', marginBottom: 8 },
  signalNote: {
    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
    padding: '10px 12px', marginBottom: 6, borderRadius: 12, textAlign: 'left',
    background: 'linear-gradient(180deg, #FBF4E6 0%, #F7EFE0 100%)',
    border: '1px solid rgba(92,61,46,0.1)', cursor: 'pointer', font: 'inherit',
    boxSizing: 'border-box',
  },
  signalText: { flex: 1, fontSize: 13, color: '#2C1810', lineHeight: 1.5, minWidth: 0 },
  signalArrow: { color: '#9A8470', flexShrink: 0 },
  signalCalm: { fontSize: 12, color: '#9A8470', margin: '2px 0 6px', lineHeight: 1.5 },
  signalRetry: {
    font: 'inherit', fontSize: 12, color: '#8A5A22', background: 'none',
    border: 'none', padding: 0, cursor: 'pointer', textDecoration: 'underline',
  },
  emptyScene: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
    padding: '30px 24px 26px', borderRadius: 16, marginBottom: 12,
    border: '1px solid rgba(92,61,46,0.12)',
    background:
      'radial-gradient(ellipse 72% 58% at 50% 8%, rgba(255,226,170,0.62) 0%, rgba(255,226,170,0) 68%), linear-gradient(180deg, #FBF4E6 0%, #F3E8D2 58%, #EADCC2 100%)',
  },
  emptyEmoji: { fontSize: 34, marginBottom: 8 },
  emptyTitle: { fontSize: 14, fontWeight: 600, color: '#2C1810', margin: '0 0 4px' },
  emptyText: { fontSize: 12, color: '#7A6650', margin: '0 0 14px', lineHeight: 1.5 },
  emptyCta: {
    padding: '9px 18px', borderRadius: 999, background: '#2C1810', color: '#FEFCF8',
    border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  },
  keyRack: {
    background: '#FEFCF8', borderRadius: 16, border: '1px solid rgba(92,61,46,0.12)',
    overflow: 'hidden',
  },
  keyRackSummary: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    padding: '14px 16px', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#5C4A35',
    listStyle: 'none',
  },
  keyRackHint: { fontSize: 11, fontWeight: 400, color: '#9A8470', textAlign: 'right' },
  keySection: { borderTop: '1px solid rgba(92,61,46,0.08)', paddingTop: 12 },
  keyTitle: { fontSize: 13, fontWeight: 600, color: '#1C1208', padding: '0 16px 2px' },
  keyDesc: { fontSize: 11, color: '#9A8470', padding: '0 16px 10px', lineHeight: 1.5 },
  syncBtn: {
    flex: 1, padding: '10px', borderRadius: 10,
    background: '#F5F0E8', border: '1px solid rgba(92,61,46,0.12)',
    fontSize: 13, color: '#5C4A35', cursor: 'pointer',
  },
  syncBtnActive: { background: '#2C1810', color: 'white', border: '1px solid #2C1810' },
  syncBox: { padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 },
  syncCode: {
    fontSize: 36, fontWeight: 700, color: '#2C1810',
    letterSpacing: 8, textAlign: 'center', padding: '16px', background: '#F5F0E8', borderRadius: 12,
  },
  syncExpiry: { fontSize: 11, color: '#9A8470', textAlign: 'center' },
  syncHint: { fontSize: 12, color: '#5C4A35', textAlign: 'center' },
  syncInput: {
    width: '100%', height: 48, textAlign: 'center',
    background: '#F5F0E8', border: '1px solid rgba(92,61,46,0.12)',
    borderRadius: 12, fontSize: 24, fontWeight: 700,
    letterSpacing: 8, color: '#2C1810', outline: 'none', boxSizing: 'border-box',
  },
  syncConfirmBtn: {
    width: '100%', padding: '12px', background: '#2C1810', color: 'white',
    border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer',
  },
  syncMsg: { fontSize: 13, color: '#5C4A35', textAlign: 'center', padding: '0 16px 12px' },
  googleConnectBox: { padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 },
  googleBtnWrap: { width: '100%', display: 'flex', justifyContent: 'center' },
}
