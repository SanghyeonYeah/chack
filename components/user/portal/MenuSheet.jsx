'use client';
// 헤더 ☰ 메뉴. 아래에서 올라오는 시트, 바깥 누르거나 Esc 로 닫힘

import { useEffect } from 'react';
import Link from 'next/link';
import Icon from './Icon';

export default function MenuSheet({ open, onClose, items }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="전체 메뉴" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="heading">메뉴</p>
          <button type="button" className="icon-btn -mr-2" aria-label="닫기" onClick={onClose} autoFocus>
            <Icon name="close" />
          </button>
        </div>
        <nav className="menu-list">
          {items.map((it) => (
            <Link key={it.href} href={it.href} onClick={onClose}>
              <Icon name={it.icon} />
              {it.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
