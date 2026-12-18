'use client';
// 하단 공통 메뉴 (58px + 홈 표시줄). 관광지 = 홈·관광지·내 기록·내 정보 / 순례 = 홈·성지·순례 수첩·내 기록

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useService } from './ServiceProvider';

// Material Symbols Rounded 이름. 지금 탭만 채움(FILL 1)은 CSS 가 처리
const ICONS = {
  home: 'home',
  places: 'location_on',
  records: 'book_2',
  profile: 'person',
};

export default function TabBar() {
  const { t } = useService();
  const path = usePathname();
  const items = [
    { href: '/', label: t.navHome, icon: 'home', match: (p) => p === '/' },
    { href: '/regions', label: t.navPlaces, icon: 'places', match: (p) => p.startsWith('/regions') || p.startsWith('/sites') },
    { href: '/me', label: t.navRecords, icon: 'records', match: (p) => p === '/me' || p.startsWith('/me/visits') || p.startsWith('/me/complete') || p.startsWith('/me/nearby') || p.startsWith('/me/photos') },
    { href: '/me/profile', label: t.navProfile, icon: 'profile', match: (p) => p.startsWith('/me/profile') },
  ];
  return (
    <nav className="tabbar" aria-label="하단 메뉴">
      <div className="tabbar-inner">
        {items.map((it) => (
          <Link key={it.href} href={it.href} className="tab" aria-current={it.match(path) ? 'page' : undefined}>
            <span className="material-symbols-rounded" aria-hidden>
              {ICONS[it.icon]}
            </span>
            {it.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
