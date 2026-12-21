'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getOwnerKey } from '@/lib/ownerKey'
import OwnerGate from '@/components/corenull/OwnerGate'
import TopBar from '@/components/blocks/TopBar'
import CoreNullLogo from '@/components/corenull/CoreNullLogo'

// /me/mindworld — 마인드월드 2단계. 주인만 보는 방 + 수정 반응.
// 오늘 발견한 나(최대 3장) → 근거 보기 → 원본. 발견이 없으면 조용한 방 그대로.
// 맞아요 / 조금 달라요(고친 문장이 앞면 중심) / 아니에요 / 보여주지 마세요.

type Evidence = { label: string; href: string; date: string }
type Reaction = 'yes' | 'different' | 'no' | 'hide'
type Card = {
  id: string
  card_key: string
  topic_key: string
  room_id: string | null
  reaction: Reaction | null
  original_sentence?: string
  kind: string
  sentence: string
  state: string
  strength: string
  footprints: string
  inference: boolean
  evidence: Evidence[]
}
type ShelfItem = { id: string; title: string; room_name: string | null; date: string; href: string }

export default function MindWorldPage() {
  const [ownerKey, setOwnerKey] = useState('')
  const [ownerReady, setOwnerReady] = useState(false)
  const [today, setToday] = useState<Card[]>([])
  const [growing, setGrowing] = useState<Card[]>([])
  const [shelf, setShelf] = useState<ShelfItem[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [editingKey, setEditingKey] = useState('')
  const [draft, setDraft] = useState('')
  const [savingKey, setSavingKey] = useState('')
  const [notice, setNotice] = useState('')
  const [fromCorering, setFromCorering] = useState(false)
  const router = useRouter()

  const load = useCallback(async (key: string, languageFirst = false) => {
    setLoadState('loading')
    try {
      const params = new URLSearchParams({ owner_key: key })
      if (languageFirst) params.set('from', 'corering')
      const res = await fetch(`/api/corenull/mindworld?${params.toString()}`)
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.data) throw new Error('mindworld_load_failed')
      setToday(Array.isArray(data.data.today) ? data.data.today : [])
      setGrowing(Array.isArray(data.data.growing) ? data.data.growing : [])
      setShelf(Array.isArray(data.data.shelf) ? data.data.shelf : [])
      setLoadState('ready')
    } catch {
      setLoadState('error')
    }
  }, [])

  const react = useCallback(async (card: Card, reaction: Reaction, corrected = '') => {
    setSavingKey(card.card_key)
    setNotice('')
    try {
      const res = await fetch('/api/corenull/mindworld', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner_key: ownerKey,
          card_key: card.card_key,
          topic_key: card.topic_key,
          room_id: card.room_id,
          reaction,
          corrected_sentence: corrected,
          original_sentence: card.original_sentence || card.sentence,
        }),
      })
      if (!res.ok) throw new Error('reaction_failed')
      setEditingKey('')
      setDraft('')
      if (reaction === 'no') setNotice('카드를 물렸어요. 같은 해석은 다시 올리지 않아요.')
      if (reaction === 'hide') setNotice('이 주제는 조용히 숨겼어요.')
      if (reaction === 'yes') setNotice('맞다고 확인했어요. 카드가 단단해져요.')
      if (reaction === 'different') setNotice('고친 문장이 카드 앞면이 됐어요.')
      await load(ownerKey, fromCorering)
    } catch {
      setNotice('반응을 저장하지 못했어요. 다시 눌러주세요.')
    } finally {
      setSavingKey('')
    }
  }, [ownerKey, load, fromCorering])

  useEffect(() => {
    const key = getOwnerKey()
    const languageFirst =
      new URLSearchParams(window.location.search).get('from') === 'corering'
    setFromCorering(languageFirst)
    setOwnerKey(key)
    setOwnerReady(true)
    if (key) void load(key, languageFirst)
  }, [load])

  if (!ownerReady) return null
  if (!ownerKey) return <OwnerGate />

  const renderCard = (card: Card) => (
    <article key={card.id} style={styles.card}>
      <div style={styles.cardTop}>
        <span style={styles.kind}>{card.kind}</span>
        <span style={styles.state}>{card.state}</span>
      </div>
      <p style={styles.sentence}>{card.sentence}</p>
      <p style={styles.footprints}>
        근거 발자국 · {card.footprints} · {card.strength}
      </p>
      {card.inference && (
        <p style={styles.inference}>이 연결은 기록에서 추론한 것이에요.</p>
      )}
      {card.reaction === 'different' && card.original_sentence && (
        <p style={styles.originalSentence}>처음 추론: {card.original_sentence}</p>
      )}
      {card.reaction === 'yes' && <p style={styles.confirmed}>내 확인 · 맞아요</p>}
      <div style={styles.reactionRow}>
        {([
          ['yes', '맞아요'],
          ['different', '조금 달라요'],
          ['no', '아니에요'],
          ['hide', '보여주지 마세요'],
        ] as [Reaction, string][]).map(([value, label]) => (
          <button
            key={value}
            type="button"
            disabled={savingKey === card.card_key}
            style={card.reaction === value ? styles.reactionBtnActive : styles.reactionBtn}
            onClick={() => {
              if (value === 'different') {
                setEditingKey(editingKey === card.card_key ? '' : card.card_key)
                setDraft(card.reaction === 'different' ? card.sentence : '')
              } else {
                void react(card, value)
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {editingKey === card.card_key && (
        <div style={styles.editBox}>
          <textarea
            style={styles.textarea}
            value={draft}
            maxLength={300}
            rows={3}
            placeholder="내 문장으로 고쳐주세요. 예: 자격증 때문이 아니라, 아내에게 해주고 싶어서 요리하는 거예요."
            onChange={(e) => setDraft(e.target.value)}
          />
          <div style={styles.editActions}>
            <button
              type="button"
              style={styles.saveBtn}
              disabled={!draft.trim() || savingKey === card.card_key}
              onClick={() => void react(card, 'different', draft.trim())}
            >
              이 문장으로 바꾸기
            </button>
            <button type="button" style={styles.cancelBtn} onClick={() => setEditingKey('')}>
              취소
            </button>
          </div>
        </div>
      )}
      <details style={styles.evidenceBox}>
        <summary style={styles.evidenceSummary}>근거 보기</summary>
        <div style={styles.evidenceList}>
          {card.evidence.map((ev, i) => (
            <button
              key={`${ev.href}-${i}`}
              type="button"
              style={styles.evidenceItem}
              onClick={() => router.push(ev.href)}
            >
              <span style={styles.evidenceLabel}>{ev.label}</span>
              {ev.date && <span style={styles.evidenceDate}>{ev.date}</span>}
              <span aria-hidden style={styles.arrow}>›</span>
            </button>
          ))}
        </div>
      </details>
    </article>
  )

  return (
    <div>
      <TopBar logo={<CoreNullLogo size="sm" />} title="마인드월드" />
      <div style={styles.body}>
        <div className="cn-library-section" style={styles.intro}>
          <h1 style={styles.title}>오늘 발견한 나</h1>
          <p style={styles.subtitle}>
            흩어진 내 발자국 사이에 길이 생겼을 때, 그 길을 다시 걸어볼 수 있게 보여주는 방이에요.
            이 방은 주인만 봐요.
          </p>
          {fromCorering && (
            <p style={styles.viewpoint}>코어링에서 들어왔어요 · 언어 발견 먼저</p>
          )}
        </div>

        {notice && <p style={styles.notice} role="status">{notice}</p>}

        {loadState === 'loading' && <p style={styles.calm}>기록 사이의 길을 확인하고 있어요…</p>}

        {loadState === 'error' && (
          <div style={styles.errorBox} role="alert">
            <span>마인드월드를 불러오지 못했어요.</span>
            <button type="button" style={styles.retryBtn} onClick={() => void load(ownerKey, fromCorering)}>
              다시 불러오기
            </button>
          </div>
        )}

        {loadState === 'ready' && today.length === 0 && (
          <div className="cn-library-section" style={styles.emptyScene}>
            <div style={styles.emptyEmoji}>🪟</div>
            <p style={styles.emptyTitle}>오늘은 새로 발견한 게 없어요.</p>
            <p style={styles.emptyText}>기록은 조용히 쌓이고 있어요. 길이 생기면 여기에 카드가 놓여요.</p>
            <div style={styles.emptyActions}>
              <button type="button" style={styles.emptyCta} onClick={() => router.push('/yard')}>
                마당에 글 남기기
              </button>
              <button type="button" style={styles.emptyCtaAlt} onClick={() => router.push('/me/library?tab=fruits')}>
                서재 열매 보기
              </button>
            </div>
          </div>
        )}

        {loadState === 'ready' && today.length > 0 && (
          <div className="cn-library-section" style={styles.section}>
            {today.map(renderCard)}
          </div>
        )}

        {loadState === 'ready' && growing.length > 0 && (
          <div className="cn-library-section" style={styles.section}>
            <h2 style={styles.sectionTitle}>자라는 카드</h2>
            {growing.map(renderCard)}
          </div>
        )}

        {loadState === 'ready' && shelf.length > 0 && (
          <div className="cn-library-section" style={styles.section}>
            <h2 style={styles.sectionTitle}>서재 선반</h2>
            <div style={styles.shelf}>
              {shelf.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  style={styles.shelfItem}
                  onClick={() => router.push(item.href)}
                >
                  <span style={styles.shelfTitle}>🍎 {item.title}</span>
                  <span style={styles.shelfMeta}>
                    {[item.room_name, item.date].filter(Boolean).join(' · ')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <button type="button" style={styles.backBtn} onClick={() => router.push('/me')}>
          ← 현관으로 돌아가기
        </button>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  body: { maxWidth: 720, margin: '0 auto', padding: '16px 16px 40px', boxSizing: 'border-box' },
  intro: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: 700, color: '#1C1208', margin: '4px 0 6px', wordBreak: 'keep-all' },
  subtitle: { fontSize: 13, color: '#7A6650', lineHeight: 1.6, margin: 0, wordBreak: 'keep-all' },
  viewpoint: {
    display: 'inline-block', fontSize: 11, fontWeight: 600, color: '#8A5A22',
    background: 'rgba(193,127,60,0.12)', borderRadius: 999, padding: '3px 10px',
    margin: '8px 0 0', lineHeight: 1.4,
  },
  calm: { fontSize: 13, color: '#9A8470', lineHeight: 1.6 },
  errorBox: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    background: 'rgba(138,75,42,0.08)', border: '1px solid rgba(138,75,42,0.2)',
    borderRadius: 12, padding: '12px 14px', fontSize: 13, color: '#8A4B2A',
  },
  retryBtn: {
    flexShrink: 0, padding: '6px 12px', borderRadius: 999, background: '#FEFCF8',
    border: '1px solid rgba(138,75,42,0.3)', fontSize: 12, color: '#8A4B2A', cursor: 'pointer',
  },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 15, fontWeight: 700, color: '#2C1810', margin: '0 0 10px' },
  card: {
    background: 'linear-gradient(180deg, #FEFCF8 0%, #F7EFE0 100%)',
    border: '1px solid rgba(92,61,46,0.14)', borderRadius: 18,
    padding: '18px 18px 14px', marginBottom: 12, boxSizing: 'border-box',
    boxShadow: '0 2px 10px rgba(92,61,46,0.06)',
  },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 },
  kind: {
    fontSize: 11, fontWeight: 700, color: '#8A5A22',
    background: 'rgba(193,127,60,0.14)', borderRadius: 999, padding: '3px 10px',
  },
  state: { fontSize: 11, fontWeight: 600, color: '#7A6650' },
  sentence: {
    fontSize: 17, fontWeight: 600, color: '#1C1208', lineHeight: 1.55,
    margin: '0 0 10px', wordBreak: 'keep-all',
  },
  footprints: { fontSize: 12, color: '#9A8470', lineHeight: 1.5, margin: '0 0 4px', wordBreak: 'keep-all' },
  inference: { fontSize: 12, color: '#B08A5A', lineHeight: 1.5, margin: '0 0 4px' },
  evidenceBox: { marginTop: 8, borderTop: '1px solid rgba(92,61,46,0.1)', paddingTop: 10 },
  evidenceSummary: { fontSize: 13, fontWeight: 600, color: '#8A5A22', cursor: 'pointer', padding: '4px 0' },
  evidenceList: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 },
  evidenceItem: {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
    padding: '10px 12px', borderRadius: 12, font: 'inherit', cursor: 'pointer',
    background: '#FEFCF8', border: '1px solid rgba(92,61,46,0.1)', boxSizing: 'border-box',
  },
  evidenceLabel: { flex: 1, minWidth: 0, fontSize: 13, color: '#2C1810', lineHeight: 1.45, wordBreak: 'keep-all' },
  evidenceDate: { flexShrink: 0, fontSize: 11, color: '#9A8470' },
  arrow: { flexShrink: 0, color: '#9A8470' },
  emptyScene: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
    padding: '36px 24px 30px', borderRadius: 18, marginBottom: 16,
    border: '1px solid rgba(92,61,46,0.12)',
    background:
      'radial-gradient(ellipse 72% 58% at 50% 8%, rgba(255,226,170,0.62) 0%, rgba(255,226,170,0) 68%), linear-gradient(180deg, #FBF4E6 0%, #F3E8D2 58%, #EADCC2 100%)',
  },
  emptyEmoji: { fontSize: 36, marginBottom: 10 },
  emptyTitle: { fontSize: 15, fontWeight: 600, color: '#2C1810', margin: '0 0 6px', wordBreak: 'keep-all' },
  emptyText: { fontSize: 13, color: '#7A6650', margin: '0 0 16px', lineHeight: 1.6, wordBreak: 'keep-all' },
  emptyActions: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  emptyCta: {
    padding: '10px 18px', borderRadius: 999, background: '#2C1810', color: '#FEFCF8',
    border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  },
  emptyCtaAlt: {
    padding: '10px 18px', borderRadius: 999, background: '#FEFCF8', color: '#5C4A35',
    border: '1px solid rgba(92,61,46,0.25)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
  },
  shelf: { display: 'flex', flexDirection: 'column', gap: 6 },
  shelfItem: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
    width: '100%', textAlign: 'left', padding: '12px 14px', borderRadius: 12, font: 'inherit',
    background: '#FEFCF8', border: '1px solid rgba(92,61,46,0.1)', cursor: 'pointer', boxSizing: 'border-box',
  },
  shelfTitle: { flex: 1, minWidth: 0, fontSize: 13, color: '#2C1810', wordBreak: 'keep-all' },
  shelfMeta: { flexShrink: 0, fontSize: 11, color: '#9A8470' },
  originalSentence: { fontSize: 12, color: '#9A8470', lineHeight: 1.5, margin: '0 0 4px', wordBreak: 'keep-all' },
  confirmed: { fontSize: 12, fontWeight: 600, color: '#5C7A3A', margin: '0 0 4px' },
  notice: {
    fontSize: 13, color: '#5C4A35', background: 'rgba(193,127,60,0.1)',
    border: '1px solid rgba(193,127,60,0.22)', borderRadius: 12,
    padding: '10px 14px', margin: '0 0 14px', lineHeight: 1.5, wordBreak: 'keep-all',
  },
  reactionRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  reactionBtn: {
    padding: '7px 12px', borderRadius: 999, font: 'inherit', fontSize: 12, fontWeight: 600,
    background: '#FEFCF8', color: '#5C4A35', border: '1px solid rgba(92,61,46,0.22)', cursor: 'pointer',
  },
  reactionBtnActive: {
    padding: '7px 12px', borderRadius: 999, font: 'inherit', fontSize: 12, fontWeight: 700,
    background: '#2C1810', color: '#FEFCF8', border: '1px solid #2C1810', cursor: 'pointer',
  },
  editBox: { marginTop: 10 },
  textarea: {
    width: '100%', boxSizing: 'border-box', font: 'inherit', fontSize: 14, lineHeight: 1.55,
    color: '#1C1208', background: '#FEFCF8', border: '1px solid rgba(92,61,46,0.25)',
    borderRadius: 12, padding: '10px 12px', resize: 'vertical',
  },
  editActions: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  saveBtn: {
    padding: '9px 16px', borderRadius: 999, font: 'inherit', fontSize: 13, fontWeight: 700,
    background: '#2C1810', color: '#FEFCF8', border: 'none', cursor: 'pointer',
  },
  cancelBtn: {
    padding: '9px 14px', borderRadius: 999, font: 'inherit', fontSize: 13, fontWeight: 600,
    background: 'none', color: '#7A6650', border: '1px solid rgba(92,61,46,0.2)', cursor: 'pointer',
  },
  backBtn: {
    marginTop: 8, padding: '10px 4px', background: 'none', border: 'none',
    fontSize: 13, fontWeight: 600, color: '#8A5A22', cursor: 'pointer',
  },
}
