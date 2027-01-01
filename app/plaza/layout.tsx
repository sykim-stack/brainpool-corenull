import type { Metadata } from 'next'
import { SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/metadata'

export const metadata: Metadata = {
  title: '광장 — CoreNull 코어널 이웃 공개방',
  description: 'CoreNull 광장에서 이웃들의 공개방과 공개글을 둘러봐요. 마당과 골목 너머 새 이웃을 만나는 자리예요.',
  robots: { index: true, follow: true },
  alternates: { canonical: `${SITE_URL}/plaza` },
  openGraph: {
    title: '광장 — CoreNull 코어널 이웃 공개방',
    description: 'CoreNull 광장에서 이웃들의 공개방과 공개글을 둘러봐요. 마당과 골목 너머 새 이웃을 만나는 자리예요.',
    url: `${SITE_URL}/plaza`,
    siteName: 'CoreNull',
    type: 'website',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image' },
}

export default function PlazaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
