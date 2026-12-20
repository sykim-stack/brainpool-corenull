'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getOwnerKey, setOwnerKey as persistOwnerKey } from '@/lib/ownerKey'
import { pickActiveHouse } from '@/lib/activeHouse'
import TopBar from '@/components/blocks/TopBar'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'
import OwnerGate from '@/components/corenull/OwnerGate'
import AppHandoffButtons from '@/components/corenull/AppHandoffButtons'
import { useGoogleLogin } from '@/hooks/useGoogleLogin'
import { useInAppBrowser, InAppBrowserNotice } from '@/components/corenull/InAppBrowserGate'

// /me — 현관으로 세우기 1단계: 진입·흐름 마감.
// 배지 숫자는 가는 곳과 맞춘다(서재=열매, 이웃=활성 집 기준 받은 신청).
// 로딩·실패를 조용히 0으로 숨기지 않는다.

type LoadState = 'loading' | 'ready' | 'error'

export default function MePage() {
  const [library, setLibrary] = useState<any>(null)
  const [ownerKey, setOwnerKeyState] = useState('')
  const [ownerReady, setOwnerReady] = useState(false)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [myHouses, setMyHouses] = useState<any[]>([])
  const [pendingReceived, setPendingReceived] = useState<number | null>(null)
  const [syncCode, setSyncCode] = useState('')
  const [syncExpiry, setSyncExpiry] = useState<Date | null>(null)
  const [inputCode, setInputCode] = useState('')
  const [syncMode, setSyncMode] = useState<'none' | 'show' | 'input'>('none')
  const [syncMsg, setSyncMsg] = useState('')
  const router = useRouter()

  const { googleRef, available: googleAvailable, error: googleError } = useGoogleLogin(handleGoogleConnect)
  const { isInApp, name: inAppName } = useInAppBrowser()

  const load = useCallback(async (key: string) => {
    setLoadState('loading')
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

      // 이웃 배지는 이웃 페이지와 같은 활성 집 기준.
      const activeHouse = pickActiveHouse(h.data)
      if (!activeHouse) {
        setPendingReceived(0)
        return
      }
      try {
        const nbRes = await fetch(`/api/corenull/houses?action=neighbors&house_id=${activeHouse.id}`)
        const nb = await nbRes.json().catch(() => null)
        if (!nbRes.ok || !Array.isArray(nb?.data)) throw new Error('neighbors_load_failed')
        setPendingReceived(
          nb.data.filter((n: any) => n.status === 'pending' && n.direction === 'incoming').length
        )
      } catch {
        setPendingReceived(null)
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
      setSyncExpiry(new Date(Date.now() + 10 * 60 * 1000))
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

  const activeHouse = pickActiveHouse(myHouses)
  const handleHouseManage = () => {
    if (activeHouse) router.push(`/me/house?house=${encodeURIComponent(activeHouse.id)}`)
    else router.push('/houses/create')
  }

  if (!ownerReady) return null
  if (!ownerKey) return <OwnerGate />

  const fruitCount = library?.harvested_fruits?.length || 0
  const postCount = library?.my_posts?.length || 0
  const badge = (count: number) =>
    loadState === 'loading' ? '…' : loadState === 'error' ? '—' : count

  return (
    <div>
      <TopBar logo={<CoreNullLogo size="sm" />} title="나" />
      {isInApp && <InAppBrowserNotice name={inAppName} />}

      <div style={{ padding: '16px 16px 40px' }}>
        {loadState === 'error' && (
          <div style={styles.errorBox} role="alert">
            <span>현관 정보를 불러오지 못했어요.</span>
            <button type="button" style={styles.retryBtn} onClick={() => void load(ownerKey)}>
              다시 불러오기
            </button>
          </div>
        )}

        <div style={styles.menuSection}>
          <button type="button" style={styles.menuItem} onClick={() => router.push('/me/library?tab=fruits')}>
            <span style={{ ...styles.menuIcon, background: 'rgba(74,124,63,0.12)' }}>📚</span>
            <span style={styles.menuLabel}>서재</span>
            <span style={styles.menuBadge}>열매 {badge(fruitCount)}</span>
            <span style={styles.menuArrow}>›</span>
          </button>
          <button type="button" style={styles.menuItem} onClick={() => router.push('/me/library?tab=posts')}>
            <span style={{ ...styles.menuIcon, background: 'rgba(58,82,120,0.12)' }}>📝</span>
            <span style={styles.menuLabel}>내 글</span>
            <span style={styles.menuBadge}>{badge(postCount)}</span>
            <span style={styles.menuArrow}>›</span>
          </button>
          <button type="button" style={styles.menuItem} onClick={() => router.push('/me/neighbors')}>
            <span style={{ ...styles.menuIcon, background: 'rgba(193,127,60,0.12)' }}>🤝</span>
            <span style={styles.menuLabel}>이웃</span>
            {pendingReceived !== null && pendingReceived > 0 && (
              <span style={styles.menuBadge}>받은 신청 {pendingReceived}</span>
            )}
            <span style={styles.menuArrow}>›</span>
          </button>
        </div>

        <div style={styles.menuSection}>
          <button type="button" style={styles.menuItem} onClick={handleHouseManage}>
            <span style={{ ...styles.menuIcon, background: 'rgba(193,127,60,0.12)' }}>🏡</span>
            <span style={styles.menuLabel}>
              {activeHouse ? `내 집 관리 · ${activeHouse.title}` : '집 만들기'}
            </span>
            <span style={styles.menuArrow}>›</span>
          </button>
        </div>

        <div style={styles.menuSection}>
          <div style={styles.syncHeader}>
            <span style={styles.syncTitle}>🔗 기기 연결</span>
            <span style={styles.syncDesc}>다른 기기에서 같은 Owner로 들어가려면</span>
          </div>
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

        <div style={styles.menuSection}>
          <div style={styles.syncHeader}>
            <span style={styles.syncTitle}>🔗 Google 계정 연결</span>
            <span style={styles.syncDesc}>Chrome/Edge/Safari에서 Google 로그인 후 계정 연결</span>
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

        <div style={styles.menuSection}>
          <div style={styles.syncHeader}>
            <span style={styles.syncTitle}>🔗 다른 앱으로 연결</span>
            <span style={styles.syncDesc}>같은 Owner로 다른 앱 열기</span>
          </div>
          <AppHandoffButtons />
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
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
  menuSection: {
    background: '#FEFCF8', borderRadius: 16, border: '1px solid rgba(92,61,46,0.12)',
    overflow: 'hidden', marginBottom: 12,
  },
  menuItem: {
    display: 'flex', alignItems: 'center', gap: 14, width: '100%',
    padding: '14px 16px', border: 'none', borderBottom: '1px solid rgba(92,61,46,0.08)',
    background: 'transparent', cursor: 'pointer', textAlign: 'left', font: 'inherit',
  },
  menuIcon: { width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 },
  menuLabel: { flex: 1, fontSize: 14, color: '#1C1208', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  menuBadge: { fontSize: 12, color: '#9A8470', fontWeight: 500, flexShrink: 0 },
  menuArrow: { fontSize: 16, color: '#9A8470', flexShrink: 0 },
  syncHeader: { padding: '16px 16px 8px', borderBottom: '1px solid rgba(92,61,46,0.08)' },
  syncTitle: { display: 'block', fontSize: 14, fontWeight: 600, color: '#1C1208', marginBottom: 2 },
  syncDesc: { display: 'block', fontSize: 11, color: '#9A8470' },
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
