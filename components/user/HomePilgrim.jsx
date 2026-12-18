'use client';
// P-U-01 첫 화면: 성경 구절(30초마다 0.8초 페이드, 왼쪽으로 밀면 다음) + 첫 방문 안내 3줄
// 관광 홈과 같은 틀(헤더 · 퀵 메뉴 · 가로 카드)인데 더 조용하게. 포인트·판매 요소 없음

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import TabBar from './TabBar';
import { useService } from './ServiceProvider';
import { getFlag, setFlag } from '@/lib/client/keyrings';
import { cachedApi, prefetchApi } from '@/lib/client/api';
import { mediaUrl } from '@/lib/media';
import PortalHeader from './portal/PortalHeader';
import QuickMenu from './portal/QuickMenu';
import ContentSection from './portal/ContentSection';
import MediaCard from './portal/MediaCard';
import MenuSheet from './portal/MenuSheet';
import Icon from './portal/Icon';

const INTERVAL = 30_000;
const FADE = 800;
const SITE_FILTERS = ['전체', '순례 전', '순례 중', '순례 완료'];
const siteMatch = {
  전체: () => true,
  '순례 전': (s) => !s.completed_at && !s.done,
  '순례 중': (s) => !s.completed_at && s.done > 0,
  '순례 완료': (s) => Boolean(s.completed_at),
};

export default function HomePilgrim() {
  const { service, t, primary, ready } = useService();
  const [intro, setIntro] = useState(false);
  const [count, setCount] = useState(null);
  const [sites, setSites] = useState(null);
  const [sitesFailed, setSitesFailed] = useState(false);
  const [filter, setFilter] = useState('전체');
  const [menu, setMenu] = useState(false);
  const guideRef = useRef(null);

  useEffect(() => {
    if (ready) setIntro(!getFlag(service, 'onboardingSeen'));
  }, [ready, service]);

  useEffect(() => {
    if (!primary) return;
    const apply = (d) => setCount(d.completed_count);
    cachedApi(`/api/tokens/${primary}/records`, { onCached: apply }).then(apply).catch(() => setCount(null));
  }, [primary]);

  const loadSites = () => {
    setSitesFailed(false);
    const apply = (d) => setSites(d.sites);
    cachedApi('/api/sites', { token: primary, onCached: apply }).then(apply).catch(() => setSitesFailed(true));
  };
  useEffect(() => {
    if (ready) loadSites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, primary]);

  // [사용법] 은 첫 방문 안내를 다시 펼침
  const showGuide = () => {
    setIntro(true);
    requestAnimationFrame(() => guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };

  const quick = [
    { key: 'regions', label: '지역별 순례', icon: 'map', href: '/regions' },
    { key: 'sites', label: '성지 목록', icon: 'church', href: '/sites' },
    { key: 'list', label: '순례 성지', icon: 'route', href: '#pilgrim-sites' },
    { key: 'help', label: '사용법', icon: 'help', onClick: showGuide },
  ];
  const menuItems = [
    { href: '/regions', label: '지역별 순례', icon: 'map' },
    { href: '/sites', label: '성지 목록', icon: 'church' },
    { href: '/me?via=menu', label: t.myRecordsBtn, icon: 'menu_book' },
    { href: '/me/profile', label: '내 기록', icon: 'person' },
    { href: '/privacy', label: '개인정보 안내', icon: 'shield' },
  ];

  const list = useMemo(() => (sites ?? []).filter(siteMatch[filter]), [sites, filter]);

  return (
    <div className="has-tabbar">
      <div className="portal">
        <PortalHeader onMenu={() => setMenu(true)} onHelp={showGuide} search={false} />

        <div className="portal-pad mt-8">
          <Verses />
        </div>

        {intro && (
          <div ref={guideRef} className="portal-pad mt-6 fade-up">
            <div className="pg-guide">
              <ul className="space-y-3 small">
                <li><Icon name="nfc" />키링을 성지의 착 리더에 대면 순례 인장이 찍혀요</li>
                <li><Icon name="smartphone" />키링을 폰에 대면 순례 수첩이 열려요</li>
                <li><Icon name="photo_camera" />사진과 메모로 순례를 간직하세요</li>
              </ul>
              <button
                className="btn btn-secondary btn-block mt-5"
                onClick={() => {
                  setFlag(service, 'onboardingSeen', true);
                  setIntro(false);
                }}
              >
                알겠어요
              </button>
            </div>
          </div>
        )}

        <section className="portal-pad mt-12 text-center">
          <p className="heading">
            하느님과 함께
            <br />
            거룩한 성지 순례를 떠나봅시다
          </p>
          {count != null && <p className="chip chip-done mt-4">지금까지 성지 {count}곳 순례</p>}
          <div className="mx-auto mt-8 max-w-[382px] space-y-2">
            <Link href="/regions" className="btn btn-primary btn-block">
              {t.start}
            </Link>
            {primary && (
              <Link href="/me?via=menu" className="btn btn-secondary btn-block">
                {t.myRecordsBtn}
              </Link>
            )}
          </div>
        </section>

        <div className="portal-pad mt-12">
          <QuickMenu items={quick} />
        </div>

        <div className="mt-12">
          <ContentSection
            id="pilgrim-sites"
            title="순례 성지"
            more={{ href: '/sites', label: '전체보기' }}
            filters={SITE_FILTERS}
            active={filter}
            onFilter={setFilter}
            empty={
              sitesFailed ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadSites}>
                  다시 시도
                </button>
              ) : sites ? (
                filter === '전체' ? t.noResult : '해당하는 성지가 없어요'
              ) : (
                '불러오는 중'
              )
            }
          >
            {list.map((s, i) => (
              <MediaCard
                key={s.id}
                size="wide"
                href={`/sites/${s.id}`}
                onWarm={() => prefetchApi(`/api/sites/${s.id}`, { token: primary })}
                image={mediaUrl(s.photo)}
                icon="church"
                tone={i % 2 ? 'deep' : undefined}
                title={s.name}
                desc={[s.diocese, `지점 ${s.total}곳`, s.done && !s.completed_at ? `${s.done}/${s.total} 순례` : null].filter(Boolean).join(' · ')}
                badges={s.completed_at ? [{ kind: 'done', label: t.completed }] : []}
              />
            ))}
          </ContentSection>
        </div>

        <footer className="portal-pad mt-16 space-y-1 text-center caption muted">
          <p>착 순례 기록은 개인 기록용이며 교회의 공식 인증이 아닙니다</p>
          <p>
            <Link href="/privacy" className="underline underline-offset-4">
              개인정보 안내
            </Link>
          </p>
        </footer>
      </div>
      <TabBar />
      <MenuSheet open={menu} onClose={() => setMenu(false)} items={menuItems} />
    </div>
  );
}

// 성경 구절 카드. 본문은 관리자 입력값만 (코드에 넣지 않음)
function Verses() {
  const [verses, setVerses] = useState([]);
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const touch = useRef(null);

  useEffect(() => {
    cachedApi('/api/verses', { onCached: (d) => setVerses(d.verses) })
      .then((d) => setVerses(d.verses))
      .catch(() => setVerses([]));
  }, []);

  const next = useCallback(() => {
    if (verses.length < 2) return;
    setVisible(false);
    setTimeout(() => {
      setIdx((i) => (i + 1) % verses.length);
      setVisible(true);
    }, FADE);
  }, [verses.length]);

  // idx 가 바뀔 때마다 타이머 새로: 손으로 넘긴 직후 바로 또 넘어가지 않게
  useEffect(() => {
    const id = setInterval(next, INTERVAL);
    return () => clearInterval(id);
  }, [next, idx]);

  const v = verses[idx];
  return (
    <section
      className="verse"
      aria-label="성경 구절"
      aria-live="polite"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current != null && touch.current - e.changedTouches[0].clientX > 50) next();
        touch.current = null;
      }}
    >
      <span className="verse-mark" aria-hidden>
        <Icon name="format_quote" fill />
      </span>
      {v ? (
        <figure className="fade" style={{ opacity: visible ? 1 : 0 }}>
          <blockquote className="verse-text">{v.text}</blockquote>
          {v.source && <figcaption className="verse-source">{v.source}</figcaption>}
        </figure>
      ) : (
        <div className="verse-text" />
      )}
      {verses.length > 1 && (
        <div className="dots" aria-hidden>
          {verses.map((_, n) => (
            <i key={n} data-on={n === idx} />
          ))}
        </div>
      )}
    </section>
  );
}
