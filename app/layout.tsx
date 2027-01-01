import type { Metadata } from 'next'
import './globals.css'
import TabBar from '@/components/blocks/TabBar'
import FloatingActions from '@/components/blocks/FloatingActions'

export const metadata: Metadata = {
  metadataBase: new URL('https://corenull.meesomall.co.kr'),
  title: 'CoreNull 코어널 — 마당과 골목이 있는 생활 공간',
  description: '한국어와 베트남어로 살아가는 사람들의 생활 공간. 마당에 글을 남기고 골목과 광장에서 이웃의 공개방을 둘러봐요.',
  manifest: '/manifest.json',
  verification: {
    other: {
      'naver-site-verification': '5df464d9a8f2b3c8edcc97a6caf74bbf33d157e5',
    },
  },
  openGraph: {
    title: 'CoreNull 코어널 — 마당과 골목이 있는 생활 공간',
    description: '한국어와 베트남어로 살아가는 사람들의 생활 공간. 마당에 글을 남기고 골목과 광장에서 이웃의 공개방을 둘러봐요.',
    siteName: 'CoreNull',
    type: 'website',
    locale: 'ko_KR',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image' },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CoreNull',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@300;400;600&family=Noto+Sans+KR:wght@300;400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <TabBar />
        <main className="app-shell-content" style={{
          paddingTop: '56px',
          paddingBottom: '80px',
          minHeight: '100vh',
        }}>
          {children}
        </main>
        <FloatingActions />
      </body>
    </html>
  )
}
