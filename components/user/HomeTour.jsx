'use client';
// T-U-01 착 소개(첫 방문 1회) + T-U-02 시작 화면 (관광 포털형)
// 헤더 → 배너 → 퀵 메뉴 → 섹션(여행 코스 · 축제·행사 · 할인 가맹점) → 하단 메뉴

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Onboarding from './Onboarding';
import TabBar from './TabBar';
import { useService } from './ServiceProvider';
import { getFlag } from '@/lib/client/keyrings';
import { cachedApi, prefetchApi } from '@/lib/client/api';
import { mediaUrl } from '@/lib/media';
import { DEALS, DEAL_FILTERS, FESTIVALS, FESTIVAL_FILTERS } from '@/lib/home-content';
import PortalHeader from './portal/PortalHeader';
import HeroSlider from './portal/HeroSlider';
import QuickMenu from './portal/QuickMenu';
import ContentSection from './portal/ContentSection';
import MediaCard from './portal/MediaCard';
import MenuSheet from './portal/MenuSheet';

const COURSE_FILTERS = ['전체', '안 가본 곳', '진행 중', '완주'];
const courseMatch = {
  전체: () => true,
  '안 가본 곳': (s) => !s.completed_at && !s.done,
  '진행 중': (s) => !s.completed_at && s.done > 0,
  완주: (s) => Boolean(s.completed_at),
};

export default function HomeTour() {
  const { service, t, primary, ready, showToast } = useService();
  const sp = useSearchParams();
  const [onboard, setOnboard] = useState(null);
  const [summary, setSummary] = useState(null);
  const [sites, setSites] = useState(null);
  const [regionName, setRegionName] = useState({});
  const [sitesFailed, setSitesFailed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [courseF, setCourseF] = useState('전체');
  const [festF, setFestF] = useState('전체');
  const [dealF, setDealF] = useState('전체');

  useEffect(() => {
    if (!ready) return;
    setOnboard(sp.get('intro') === '1' || !getFlag(service, 'onboardingSeen'));
  }, [ready, service, sp]);

  useEffect(() => {
    if (!primary) {
      setSummary(null);
      return;
    }
    const apply = (d) => setSummary({ completed: d.completed_count, points: d.points });
    cachedApi(`/api/tokens/${primary}/records`, { onCached: apply })
      .then(apply)
      .catch(() => setSummary(null));
  }, [primary]);

  const loadSites = () => {
    setSitesFailed(false);
    const apply = (d) => setSites(d.sites);
    cachedApi('/api/sites', { token: primary, onCached: apply })
      .then(apply)
      .catch(() => setSitesFailed(true));
    const applyR = (d) => setRegionName(Object.fromEntries(d.regions.map((r) => [r.id, r.name])));
    cachedApi('/api/regions', { token: primary, onCached: applyR }).then(applyR).catch(() => {});
  };
  useEffect(() => {
    if (ready) loadSites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, primary]);

  const soon = () => showToast('곧 열려요');

  const slides = useMemo(() => {
    const first = {
      key: 'start',
      eyebrow: 'CHAK · 착',
      title: '여행을 시작해볼까요?',
      desc: '키링 하나로 도장을 모으고 그날의 기억을 간직하세요',
      href: '/regions',
      icon: 'approval',
    };
    const picks = (sites ?? [])
      .filter((s) => !s.completed_at)
      .slice(0, 3)
      .map((s, i) => ({
        key: s.id,
        eyebrow: '추천 관광지',
        title: s.name,
        desc: `지점 ${s.total}곳 · 도장 모으러 가요`,
        image: mediaUrl(s.photo),
        href: `/sites/${s.id}`,
        icon: 'landscape',
        tone: i % 2 ? 'deep' : undefined,
      }));
    const fest = FESTIVALS[0];
    return [first, ...picks, { key: fest.id, eyebrow: '축제·행사', title: fest.title, desc: fest.desc, onClick: soon, icon: fest.icon, tone: 'point' }];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites]);

  const quick = [
    { key: 'regions', label: '지역별 여행', icon: 'map', href: '/regions' },
    { key: 'sites', label: `${t.place} 찾기`, icon: 'travel_explore', href: '/sites' },
    { key: 'me', label: '내 도장', icon: 'approval', href: '/me?via=menu' },
    { key: 'profile', label: '내 정보', icon: 'person', href: '/me/profile' },
    { key: 'fest', label: '축제·행사', icon: 'celebration', href: '#festivals', tone: 'point' },
    { key: 'deals', label: '할인 가맹점', icon: 'sell', href: '#deals', tone: 'point' },
    { key: 'courses', label: '여행 코스', icon: 'route', href: '#courses' },
    { key: 'help', label: '사용법', icon: 'help', href: '/?intro=1' },
  ];

  const menuItems = [
    { href: '/regions', label: '지역별 여행', icon: 'map' },
    { href: '/sites', label: `${t.place} 찾기`, icon: 'travel_explore' },
    { href: '/me?via=menu', label: t.myRecordsBtn, icon: 'approval' },
    { href: '/me/profile', label: '내 정보 · 포인트', icon: 'person' },
    { href: '/?intro=1', label: '착 사용법', icon: 'help' },
    { href: '/privacy', label: '개인정보 안내', icon: 'shield' },
  ];

  if (onboard === null) return <div className="min-h-dvh" />;
  if (onboard) return <Onboarding onDone={() => setOnboard(false)} />;

  const courses = (sites ?? []).filter(courseMatch[courseF]);
  const fests = FESTIVALS.filter((f) => festF === '전체' || f.category === festF);
  const deals = DEALS.filter((d) => dealF === '전체' || d.category === dealF);

  return (
    <div className="has-tabbar">
      <div className="portal">
        <PortalHeader points={summary?.points ?? null} onMenu={() => setMenu(true)} />

        <div className="portal-pad mt-1">
          <HeroSlider slides={slides} />
          {summary && (
            <p className="chip chip-done mt-3">{t.summaryLine(summary.completed, summary.points)}</p>
          )}
        </div>

        <div className="portal-pad mt-7">
          <QuickMenu items={quick} />
        </div>

        <div className="mt-10 space-y-10">
          <ContentSection
            id="courses"
            title="추천 여행 코스"
            more={{ href: '/sites', label: '전체보기' }}
            filters={COURSE_FILTERS}
            active={courseF}
            onFilter={setCourseF}
            empty={
              sitesFailed ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={loadSites}>
                  다시 시도
                </button>
              ) : sites ? (
                '해당하는 곳이 없어요'
              ) : (
                '불러오는 중'
              )
            }
          >
            {courses.map((s, i) => (
              <MediaCard
                key={s.id}
                size="wide"
                href={`/sites/${s.id}`}
                onWarm={() => prefetchApi(`/api/sites/${s.id}`, { token: primary })}
                image={mediaUrl(s.photo)}
                icon="landscape"
                tone={i % 2 ? 'deep' : undefined}
                title={s.name}
                desc={[regionName[s.region_id], `지점 ${s.total}곳`, s.done && !s.completed_at ? `진행 ${s.done}/${s.total}` : null]
                  .filter(Boolean)
                  .join(' · ')}
                badges={s.completed_at ? ['done'] : []}
              />
            ))}
          </ContentSection>

          <ContentSection
            id="festivals"
            title="축제·행사"
            more={{ onClick: soon }}
            filters={FESTIVAL_FILTERS}
            active={festF}
            onFilter={setFestF}
          >
            {fests.map((f) => (
              <MediaCard key={f.id} title={f.title} desc={f.desc} image={f.image} icon={f.icon} tone="point" badges={f.badges} onClick={soon} />
            ))}
          </ContentSection>

          <ContentSection
            id="deals"
            title="할인 가맹점"
            more={{ onClick: soon }}
            filters={DEAL_FILTERS}
            active={dealF}
            onFilter={setDealF}
          >
            {deals.map((d) => (
              <MediaCard key={d.id} title={d.title} desc={d.desc} image={d.image} icon={d.icon} tone="deep" badges={d.badges} onClick={soon} />
            ))}
          </ContentSection>
        </div>

        <footer className="portal-pad mt-14 text-center caption muted">
          <Link href="/privacy" className="underline underline-offset-4">
            개인정보 안내
          </Link>
        </footer>
      </div>
      <TabBar />
      <MenuSheet open={menu} onClose={() => setMenu(false)} items={menuItems} />
    </div>
  );
}
