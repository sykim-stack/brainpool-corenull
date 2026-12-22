'use client'

import { useEffect, useRef, useState } from 'react'
import { setOwnerKey } from '@/lib/ownerKey'

export default function CoreHandoffPage() {
  const started = useRef(false)
  const [message, setMessage] = useState('연결 확인 중…')

  useEffect(() => {
    if (started.current) return
    started.current = true

    const ticket = new URLSearchParams(window.location.hash.slice(1)).get('ticket') || ''
    // 목적지는 허용목록만 받는다(오픈 리다이렉트 방지). 코어링 바로가기용.
    const nextParam = new URLSearchParams(window.location.search).get('next') || ''
    const ALLOWED_NEXT = ['/yard', '/me/mindworld?from=corering']
    const next = ALLOWED_NEXT.includes(nextParam) ? nextParam : '/'
    window.history.replaceState(null, '', window.location.pathname)
    if (!ticket) {
      setMessage('연결 정보가 없거나 이미 만료되었어요. 이전 Core에서 다시 시작해 주세요.')
      return
    }

    // 이 기기에 이미 있던 주인. 들어온 주인과 다르면 기록을 합치지 않고
    // alias로 이어져서 양쪽 기록을 함께 볼 수 있다.
    const currentOwnerKey = localStorage.getItem('corenull_owner_key') || ''

    fetch('/api/auth/core-session', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticket,
        ...(currentOwnerKey ? { current_owner_key: currentOwnerKey } : {}),
      }),
    })
      .then(async (response) => {
        const result = await response.json().catch(() => null)
        if (!response.ok || !result?.data?.owner_key) {
          if (result?._error === 'owner_link_required') {
            throw new Error(
              '이 인증 사용자와 연결된 기존 CoreNull Owner가 없어 연결을 거부했습니다. 새 Owner 생성이나 기존 데이터를 자동 병합하지 않았습니다.',
            )
          }
          throw new Error(
            '연결에 실패했거나 ticket이 만료·사용되었어요. 이전 Core에서 다시 시작해 주세요.',
          )
        }
        setOwnerKey(result.data.owner_key)
        setMessage('같은 주인으로 연결됐어요. CoreNull로 이동합니다…')
        window.location.replace(next)
      })
      .catch((error) => setMessage(error?.message || '연결에 실패했어요.'))
  }, [])

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#F5F0E8',
        padding: 24,
      }}
    >
      <section
        style={{
          maxWidth: 440,
          borderRadius: 18,
          background: '#FEFCF8',
          padding: 28,
          color: '#2C1810',
          textAlign: 'center',
        }}
      >
        <h1 style={{ marginTop: 0, fontSize: 20 }}>CoreNull 연결</h1>
        <p role="status" style={{ lineHeight: 1.6 }}>
          {message}
        </p>
      </section>
    </main>
  )
}
