import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/metadata'

export const metadata: Metadata = {
  title: '광장 — CoreNull',
  description: '이웃들의 공개방을 둘러보는 CoreNull 광장',
  robots: { index: true, follow: true },
  alternates: { canonical: `${SITE_URL}/plaza` },
  openGraph: {
    title: '광장 — CoreNull',
    description: '이웃들의 공개방을 둘러보는 CoreNull 광장',
    url: `${SITE_URL}/plaza`,
    type: 'website',
  },
}

export default function PlazaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
