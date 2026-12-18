'use client';
// 관광지 카드 (T-U-04 / T-U-11 / P-U-03 공통)

import Link from 'next/link';
import { mediaUrl } from '@/lib/media';
import { md } from '@/lib/format';
import { PhotoPlaceholder } from './Stamp';
import { useService } from './ServiceProvider';
import { prefetchApi } from '@/lib/client/api';

export default function SiteCard({ site, distance }) {
  const { t, service, primary } = useService();
  const warm = () => prefetchApi(`/api/sites/${site.id}`, { token: primary });
  const photo = mediaUrl(site.photo);
  let status;
  if (site.completed_at) status = <span className="chip chip-done">{t.completed} {md(site.completed_at)}</span>;
  else if (site.done > 0) status = <span className="chip chip-progress">진행 {site.done}/{site.total}</span>;
  else status = <span className="chip">{t.unvisited}</span>;

  return (
    <Link href={`/sites/${site.id}`} onPointerDown={warm} onMouseEnter={warm} className="card card-link press-row flex items-center gap-4 p-3">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" loading="lazy" className="h-[88px] w-[88px] shrink-0 rounded-[var(--radius-sm)] object-cover" />
      ) : (
        <PhotoPlaceholder className="h-[88px] w-[88px] shrink-0 rounded-[var(--radius-sm)]" />
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <p className="truncate text-[17px] leading-6 font-[550]">{site.name}</p>
        <p className="caption muted">
          {service === 'pilgrim' && site.diocese ? `${site.diocese} · ` : ''}지점 {site.total}곳
          {distance != null && <span className="num">{` · ${distance.toFixed(1)}km`}</span>}
        </p>
        <div className="mt-1">{status}</div>
      </div>
      <span className="material-symbols-rounded shrink-0 text-muted" aria-hidden>
        chevron_right
      </span>
    </Link>
  );
}
