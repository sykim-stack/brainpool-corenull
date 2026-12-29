import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/metadata'

// 코어널은 집별로 검색에 걸리게 설계됐다. 단, 공개글(공개방)만 검색 대상이다.
// 개인 공간·초대·인증·API 경로는 크롤링 자체를 막는다.
// 홈(/)을 명시적으로 허용한다. 더 구체적인 Disallow 규칙이 개인 경로를 계속 막는다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/plaza', '/houses/', '/rooms/', '/posts/'],
        disallow: [
          '/api/',
          '/me/',
          '/me',
          '/write',
          '/invite/',
          '/auth/',
          '/s/',
          '/living',
          '/yard',
          '/mockup',
          '/houses/create',
          '/houses/*/living',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
