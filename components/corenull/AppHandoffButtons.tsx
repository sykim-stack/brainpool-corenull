'use client'

// CoreNull → CoreRing/HajunAI handoff 발급 버튼 (hajuncore-app 패턴 복제).
// 자기 서버 프록시(/api/auth/handoffs/<target>)가 corehub_session 쿠키로
// CoreHub에서 ticket을 발급받고, ticket을 URL hash에 실어 상대 앱
// /auth/handoff로 이동한다. audience는 서버에서 대상별로 고정된다.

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

export default function AppHandoffButtons() {
  const [busy, setBusy] = useState<Target | null>(null)
  const [error, setError] = useState('')
  // HajunAI는 일반 공개 전이라 서버 허용 목록에 있는 소유자에게만 보인다.
  const [hajunaiVisible, setHajunaiVisible] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/handoffs/hajunai', {
      cache: 'no-store',
      credentials: 'include',
      headers: { 'x-owner-key': getOwnerKey() },
    })
      .then((res) => res.json().catch(() => null))
      .then((result) => {
        if (!cancelled) setHajunaiVisible(result?.data?.hajunaiVisible === true)
      })
      .catch(() => {
        if (!cancelled) setHajunaiVisible(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const targets = TARGETS.filter((t) => t.target !== 'hajunai' || hajunaiVisible)

  const openApp = async (target: Target, baseUrl: string, label: string) => {
    if (busy) return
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
        throw new Error(
          (result?._error === 'auth_required' || result?._error === 'invalid_bearer')
            ? '공유 인증 세션이 없어요. 다른 앱에서 로그인한 뒤 CoreNull로 한 번 연결해 주세요.'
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
      {error && (
        <div style={{ fontSize: 12, color: '#8A4B2A', textAlign: 'center', padding: '0 16px 12px' }}>
          {error}
        </div>
      )}
    </div>
  )
}
