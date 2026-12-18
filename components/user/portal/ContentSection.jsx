'use client';
// 섹션 틀: 제목 + 더보기 / 필터 칩 / 가로 카드 줄
// 필터 상태는 부모가 가짐 (어떤 걸로 거를지는 섹션마다 다름)

import Link from 'next/link';
import Icon from './Icon';

export default function ContentSection({ id, title, more, filters, active, onFilter, empty = '아직 없어요', children }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className="portal-pad scroll-mt-16">
      <div className="psec-head">
        <h2 id={headingId} className="psec-title">
          {title}
        </h2>
        {more && <More {...more} />}
      </div>
      {filters?.length > 1 && (
        <div className="pfilters mt-3" role="group" aria-label={`${title} 분류`}>
          {filters.map((f) => (
            <button key={f} type="button" className="pfilter" aria-pressed={f === active} onClick={() => onFilter?.(f)}>
              {f}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3">
        {items.length ? <div className="prow">{items}</div> : <div className="prow-empty">{empty}</div>}
      </div>
    </section>
  );
}

function More({ href, onClick, label = '더보기' }) {
  const inner = (
    <>
      {label}
      <Icon name="chevron_right" />
    </>
  );
  return href ? (
    <Link href={href} className="psec-more">
      {inner}
    </Link>
  ) : (
    <button type="button" className="psec-more" onClick={onClick}>
      {inner}
    </button>
  );
}
