'use client';
// 홈 상단: 로고 | 포인트 · 사용법 · 검색 · 메뉴. 순례는 포인트·검색 없음

import Link from 'next/link';
import Icon from './Icon';

export default function PortalHeader({ points, onMenu, onHelp, search = true }) {
  return (
    <header className="portal-header portal-pad">
      <Link href="/" className="portal-logo" aria-label="착 홈">
        {/* 로고 이미지 오면 교체 */}
        <span className="portal-logo-mark" aria-hidden>착</span>
        CHAK
      </Link>
      {points != null && (
        <Link href="/me/profile" className="portal-point" aria-label={`내 포인트 ${points.toLocaleString()}P`}>
          <Icon name="paid" fill />
          {points.toLocaleString()}P
        </Link>
      )}
      {onHelp ? (
        <button type="button" className="portal-icon" aria-label="사용법" onClick={onHelp}>
          <Icon name="help" />
        </button>
      ) : (
        <Link href="/?intro=1" className="portal-icon" aria-label="사용법">
          <Icon name="help" />
        </Link>
      )}
      {search && (
        <Link href="/sites" className="portal-icon" aria-label="관광지 검색">
          <Icon name="search" />
        </Link>
      )}
      <button type="button" className="portal-icon -mr-2" aria-label="전체 메뉴" onClick={onMenu}>
        <Icon name="menu" />
      </button>
    </header>
  );
}
