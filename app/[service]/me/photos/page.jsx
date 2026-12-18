'use client';
// T-U-07 내 여행 기록 > 사진첩 / P-U-06 순례 수첩 > 사진첩
// 내가 올린 사진 전부를 갤러리로. 장소별로 거르기, 누르면 방문 상세(T-U-09 / P-U-08)

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TabBar from '@/components/user/TabBar';
import CodeEntry from '@/components/user/CodeEntry';
import { useService } from '@/components/user/ServiceProvider';
import { useUploads } from '@/components/user/UploadProvider';
import PhotoCard, { PhotoCardSkeleton } from '@/components/user/gallery/PhotoCard';
import { api, cachedApi, errorText } from '@/lib/client/api';
import { ymd } from '@/lib/format';

export default function PhotosPage() {
  const { t, primary, ready } = useService();
  const uploads = useUploads();
  const [photos, setPhotos] = useState(null);
  const [error, setError] = useState(null);
  const [site, setSite] = useState('all');

  const load = () => {
    if (!primary) return;
    setError(null);
    cachedApi(`/api/tokens/${primary}/photos`, { onCached: (d) => setPhotos(d.photos) })
      .then((d) => setPhotos(d.photos))
      .catch((e) => setError(errorText(e, t)));
  };
  useEffect(() => {
    if (ready) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, primary]);
  useEffect(() => {
    if (!uploads || !primary) return undefined;
    return uploads.onUploaded(() => api(`/api/tokens/${primary}/photos`).then((d) => setPhotos(d.photos)).catch(() => {}));
  }, [uploads, primary]);

  // 장소 칩: 사진 많은 순
  const sites = useMemo(() => {
    const m = new Map();
    for (const p of photos ?? []) m.set(p.site_id, { id: p.site_id, name: p.site, n: (m.get(p.site_id)?.n ?? 0) + 1 });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [photos]);
  const shown = (photos ?? []).filter((p) => site === 'all' || p.site_id === site);

  return (
    <div className="has-tabbar gallery-root">
      <main className="gallery">
        <Link href="/me" className="gback" aria-label={t.recordTitle}>
          <span className="material-symbols-rounded" aria-hidden>
            arrow_back
          </span>
        </Link>
        <header className="mt-2">
          <p className="gkicker">{t.recordTitle}</p>
          <h1 className="gtitle">{t.album}</h1>
          {photos && <p className="gsub num">사진 {photos.length}장 · {sites.length}곳</p>}
        </header>

        {ready && !primary && (
          <div className="mt-8 rounded-[var(--radius-lg)] bg-[var(--bg)] p-5 text-[var(--ink)]">
            <CodeEntry />
          </div>
        )}

        {sites.length > 1 && (
          <div className="gchips mt-6" role="group" aria-label="장소로 거르기">
            <button type="button" className="gchip" aria-pressed={site === 'all'} onClick={() => setSite('all')}>
              전체
            </button>
            {sites.map((s) => (
              <button key={s.id} type="button" className="gchip" aria-pressed={site === s.id} onClick={() => setSite(s.id)}>
                {s.name} <span className="num opacity-70">{s.n}</span>
              </button>
            ))}
          </div>
        )}

        {error ? (
          <div className="gempty" role="alert">
            <span className="material-symbols-rounded" aria-hidden>
              error
            </span>
            <p>{error}</p>
            <button type="button" className="gbtn" onClick={load}>
              다시 시도
            </button>
          </div>
        ) : primary && !photos ? (
          <div className="ggrid mt-6">
            {[0, 1, 2].map((i) => (
              <PhotoCardSkeleton key={i} />
            ))}
          </div>
        ) : photos && photos.length === 0 ? (
          <div className="gempty">
            <span className="material-symbols-rounded" aria-hidden>
              photo_library
            </span>
            <p>{t.albumEmpty}</p>
            <Link href="/me" className="gbtn">
              {t.recordTitle}로 가기
            </Link>
          </div>
        ) : (
          photos && (
            <div className="ggrid mt-6">
              {shown.map((p) => (
                <PhotoCard
                  key={p.id}
                  href={`/me/visits/${p.visit_id}`}
                  url={p.url}
                  title={p.checkpoint || p.site}
                  desc={p.site}
                  meta={p.tagged_at ? ymd(p.tagged_at) : null}
                />
              ))}
            </div>
          )
        )}
      </main>
      <TabBar />
    </div>
  );
}
