'use client';
// 이미지 카드: 사진 + 어두운 그라데이션 + 아래 제목/설명 + 왼쪽 위 배지
// badges: ['new' | 'hot' | 'sale' | 'done' | { kind, label }]

import Link from 'next/link';
import Icon from './Icon';

const BADGE_LABEL = { new: 'NEW', hot: 'HOT', sale: '할인', done: '완주' };

export default function MediaCard({ title, desc, image, badges = [], href, onClick, onWarm, size, icon = 'image', tone }) {
  const body = (
    <>
      <div className="mcard-media">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" />
        ) : (
          <div className="mcard-ph ph-art" data-tone={tone}>
            <Icon name={icon} />
          </div>
        )}
      </div>
      {badges.length > 0 && (
        <div className="mcard-badges">
          {badges.map((b) => {
            const kind = typeof b === 'string' ? b : b.kind;
            const label = typeof b === 'string' ? BADGE_LABEL[b] : b.label;
            return (
              <span key={kind} className="mbadge" data-kind={kind}>
                {label}
              </span>
            );
          })}
        </div>
      )}
      <div className="mcard-body">
        <p className="mcard-title">{title}</p>
        {desc && <p className="mcard-desc">{desc}</p>}
      </div>
    </>
  );
  const common = { className: 'mcard', 'data-size': size, onPointerDown: onWarm, onMouseEnter: onWarm };
  if (href) return <Link href={href} {...common}>{body}</Link>;
  return (
    <button type="button" {...common} onClick={onClick}>
      {body}
    </button>
  );
}
