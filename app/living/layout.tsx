import type { Metadata } from 'next'
import { noindexMetadata } from '@/lib/metadata'

// 개인·초대·인증 공간은 검색 대상이 아니다. 공개글만 검색에 올린다.
export const metadata: Metadata = noindexMetadata

export default function NoindexLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
