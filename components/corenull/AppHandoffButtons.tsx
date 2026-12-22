'use client'

// CoreNull → CoreRing/HajunAI 이동 버튼.
// CoreRing은 로그인 없이 바로 열린다. 버튼은 언제나 먼저 자기 서버
// 프록시(/api/auth/handoffs/corering)로 ticket 발급을 시도한다 — 공유
// 세션이 있으면 auth handoff, 없으면 로그인리스 owner_key로 link
// ticket이 발급돼 같은 주인으로 이어진다. 발급이 안 되면 그냥 CoreRing
// 주소로 이동해 로그인 없이 시작한다. Google 연결은 사용 조건이 아니라
// 복구 열쇠다.
// HajunAI는 허용 목록 소유자에게만 보이고, 세션 전용 경로를 유지한다.

import { useEffect, useState } from 'react'
import { getOwnerKey } from '@/lib/ownerKey'

type Target = 'corering' | 'hajunai'

const TARGETS: { target: Target; label: string; icon: string; baseUrl: string }[] = [
  {
    target: 'corering',
    label: 'CoreRing 열기',
    icon: '💍',
    baseUrl: process.env.NEXT_PUBLIC_CORERING_URL || 'https://corering.vercel.app',
  },
  {
    target: 'hajunai',
    label: 'HajunAI 열기',
    icon: '🤖',
    baseUrl: process.env.NEXT_PUBLIC_HAJUNAI_URL || 'https://hajuncore-app.vercel.app',
  },
]

const CORERING_GUIDE =
  '로그인 없이 같은 주인으로 이어져요. Google 연결은 복구 열쇠예요.'

const HAJUNAI_GUIDE =
  'HajunAI 연결은 Google 계정을 연결한 뒤에 열려요.'

export default function AppHandoffButtons() {
  const [busy, setBusy] = useState<Target | null>(null)
  const [error, setError] = useState('')
  // HajunAI는 일반 공개 전이라 서버 허용 목록에 있는 소유자에게만 보인다.
  const [hajunaiVisible, setHajunaiVisible] = useState(false)
  // handoff 가능 여부(공유 세션 또는 로그인리스 owner_key 보유).
  // CoreRing은 이 값과 무관하게 언제나 ticket 발급을 먼저 시도하고,
  // HajunAI만 세션 없으면 안내로 막는다.
  const [handoffReady, setHandoffReady] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/handoffs/hajunai', {
      cache: 'no-store',
      credentials: 'include',
      headers: { 'x-owner-key': getOwnerKey() },
    })
      .then((res) => res.json().catch(() => null))
      .then((result) => {
        if (cancelled) return
        setHajunaiVisible(result?.data?.hajunaiVisible === true)
        setHandoffReady(result?.data?.handoffReady === true)
      })
      .catch(() => {
        if (!cancelled) {
          setHajunaiVisible(false)
          setHandoffReady(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const targets = TARGETS.filter((t) => t.target !== 'hajunai' || hajunaiVisible)

  const openApp = async (target: Target, baseUrl: string, label: string) => {
    if (busy) return
    // HajunAI만 세션 전용. CoreRing은 세션이 없어도 owner_key link
    // ticket으로 같은 주인 연결을 시도한다(실패하면 그냥 주소로).
    if (target === 'hajunai' && handoffReady === false) {
      setError(HAJUNAI_GUIDE)
      return
    }
    setBusy(target)
    setError('')
    try {
      const response = await fetch(`/api/auth/handoffs/${target}`, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'include',
        headers: { 'x-owner-key': getOwnerKey() },
      })
      const result = await response.json().catch(() => null)
      const ticket = result?.data?.ticket

      if (!response.ok || typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(ticket)) {
        // 발급이 안 돼도 CoreRing 자체는 로그인 없이 열린다.
        if (target === 'corering') {
          window.location.assign(baseUrl)
          return
        }
        throw new Error(
          (result?._error === 'auth_required' || result?._error === 'invalid_bearer')
            ? HAJUNAI_GUIDE
            : '인증 전달에 실패했어요. 잠시 후 다시 시도해 주세요.',
        )
      }

      const destination = new URL('/auth/handoff', baseUrl)
      if (destination.protocol !== 'https:' && destination.hostname !== 'localhost') {
        throw new Error(`${label} 주소는 HTTPS여야 합니다.`)
      }
      destination.hash = new URLSearchParams({ ticket }).toString()
      window.location.assign(destination.toString())
    } catch (e) {
      if (target === 'corering') {
        window.location.assign(baseUrl)
        return
      }
      setError(e instanceof Error ? e.message : '연결에 실패했어요.')
      setBusy(null)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, padding: '0 16px 12px' }}>
        {targets.map(({ target, label, icon, baseUrl }) => (
          <button
            key={target}
            type="button"
            disabled={busy !== null}
            onClick={() => openApp(target, baseUrl, label)}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: 10,
              background: '#F5F0E8',
              border: '1px solid rgba(92,61,46,0.12)',
              fontSize: 13,
              color: '#5C4A35',
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            {icon} {busy === target ? '연결 중…' : label}
          </button>
        ))}
      </div>
      {!error && (
        <div style={{ fontSize: 12, color: '#9A8470', textAlign: 'center', padding: '0 16px 12px', lineHeight: 1.5 }}>
          {CORERING_GUIDE}
        </div>
      )}
      {error && (
        <div style={{ fontSize: 12, color: '#8A4B2A', textAlign: 'center', padding: '0 16px 12px', lineHeight: 1.5 }}>
          {error}
        </div>
      )}
    </div>
  )
}
