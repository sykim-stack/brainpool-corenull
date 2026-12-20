// 옛 주소 — 서재 발자취 탭으로 모았다. 북마크가 서재로 닿게 한다.
import { redirect } from 'next/navigation'

export default function FootprintsPage() {
  redirect('/me/library?tab=footprints')
}
