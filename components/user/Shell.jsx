'use client';
// 사용자 화면 틀: 가운데 430px + 하단 메뉴 (+ 순례: "공식 인증 아님" 문구)

import Link from 'next/link';
import TabBar from './TabBar';
import { useService } from './ServiceProvider';

export default function Shell({ children, tabbar = true, back, className = '' }) {
  const { service } = useService();
  return (
    <div className={tabbar ? 'has-tabbar' : ''}>
      <main className={`page ${tabbar ? '' : 'page-bare'} ${className}`}>
        {back && (
          <Link href={back.href} className="back icon-btn -ml-3 mb-1" aria-label={back.label ?? '뒤로'}>
            <span className="material-symbols-rounded" aria-hidden>
              arrow_back
            </span>
          </Link>
        )}
        {children}
        <footer className="mt-14 space-y-1 text-center caption muted">
          {service === 'pilgrim' && <p>착 순례 기록은 개인 기록용이며 교회의 공식 인증이 아닙니다</p>}
          <p>
            <Link href="/privacy" className="underline underline-offset-4">
              개인정보 안내
            </Link>
          </p>
        </footer>
      </main>
      {tabbar && <TabBar />}
    </div>
  );
}

// 빈 화면: 88px 회색 원 + 아이콘 + 제목 한 줄 + (있으면) 버튼 하나
export function EmptyState({ icon = 'inbox', title, tone, action }) {
  return (
    <div className={`empty ${tone ? `empty--${tone}` : ''}`} role={tone === 'error' ? 'alert' : tone === 'loading' ? 'status' : undefined}>
      <div className="empty-icon">
        <span className="material-symbols-rounded" aria-hidden>
          {icon}
        </span>
      </div>
      <p className="subtitle">{title}</p>
      {action}
    </div>
  );
}

export function Loading({ label = '불러오는 중' }) {
  return <EmptyState tone="loading" icon="progress_activity" title={label} />;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <EmptyState
      tone="error"
      icon="error"
      title={message}
      action={
        onRetry && (
          <button className="btn btn-secondary" onClick={onRetry}>
            다시 시도
          </button>
        )
      }
    />
  );
}

export function Progress({ done, total, label }) {
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="small font-semibold">{label}</span>
        <span className="small muted num">
          {done} / {total}
        </span>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
