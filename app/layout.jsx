import { headers } from 'next/headers';
import { SERVICE_LABEL } from '@/lib/service';
import './globals.css';

async function currentService() {
  return (await headers()).get('x-chak-service') === 'pilgrim' ? 'pilgrim' : 'tour';
}

export async function generateMetadata() {
  const s = await currentService();
  return { title: SERVICE_LABEL[s].name, description: '키링을 대면 그날의 기록이 다시 열립니다.' };
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1e1e1e' },
  ],
};

export default async function RootLayout({ children }) {
  const service = await currentService();
  return (
    <html lang="ko" data-service={service}>
      <head>
        {/* Wanted Sans 가변 (SIL OFL 1.1). 실패하면 Apple SD Gothic Neo / 시스템 글꼴 */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css"
        />
        {/* Material Symbols Rounded. block: 글꼴 오기 전에 'home' 같은 글자가 잠깐 보이는 것 방지 */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0&display=block"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
