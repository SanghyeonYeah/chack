'use client';
// 사진첩 카드: 큰 사진(4:3 고정) + 제목 + 설명 + [상세보기]
// 사진 비율이 제각각이어도 카드 크기는 같음 (object-fit: cover)

import { useState } from 'react';
import Link from 'next/link';

export default function PhotoCard({ href, url, title, desc, meta, compact = false }) {
  const [state, setState] = useState(url ? 'loading' : 'none');
  return (
    <Link href={href} className={`gcard ${compact ? 'gcard--compact' : ''}`}>
      <div className="gcard-media" data-state={state}>
        {url && state !== 'error' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={title} loading="lazy" decoding="async" onLoad={() => setState('ok')} onError={() => setState('error')} />
        )}
        {(state === 'none' || state === 'error') && (
          <div className="gcard-ph" aria-hidden>
            <span className="material-symbols-rounded">{state === 'error' ? 'broken_image' : 'image'}</span>
          </div>
        )}
      </div>
      {!compact && (
        <div className="gcard-body">
          <p className="gcard-title">{title}</p>
          {desc && <p className="gcard-desc">{desc}</p>}
          <div className="gcard-foot">
            {meta && <span className="gcard-meta">{meta}</span>}
            <span className="gbtn">
              상세보기
              <span className="material-symbols-rounded" aria-hidden>
                arrow_forward
              </span>
            </span>
          </div>
        </div>
      )}
    </Link>
  );
}

// 불러오는 동안 카드 자리
export function PhotoCardSkeleton() {
  return (
    <div className="gcard" aria-hidden>
      <div className="gcard-media" data-state="loading" />
      <div className="gcard-body">
        <p className="gsk gsk-line" style={{ width: '62%' }} />
        <p className="gsk gsk-line mt-2" style={{ width: '40%' }} />
        <div className="gcard-foot">
          <span className="gsk gsk-line" style={{ width: 64 }} />
          <span className="gsk" style={{ width: 92, height: 36, borderRadius: 12 }} />
        </div>
      </div>
    </div>
  );
}
