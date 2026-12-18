'use client';
// T-U-01 착 소개([사용법] 눌렀을 때만) + T-U-02 시작 화면 (관광 포털형)
// 헤더 → 배너 → 퀵 메뉴 → 추천 여행 코스 → 하단 메뉴

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Onboarding from './Onboarding';
import TabBar from './TabBar';
import { useService } from './ServiceProvider';
import { cachedApi, prefetchApi } from '@/lib/client/api';
import { mediaUrl } from '@/lib/media';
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
  const { t, primary, ready } = useService();
  const sp = useSearchParams();
  const router = useRouter();
  const [onboard, setOnboard] = useState(null);
  const [summary, setSummary] = useState(null);
  const [sites, setSites] = useState(null);
  const [regionName, setRegionName] = useState({});
  const [sitesFailed, setSitesFailed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [courseF, setCourseF] = useState('전체');

  // 첫 방문 자동 노출 안 함. 헤더/퀵 메뉴 [사용법] 으로만
  useEffect(() => {
    if (!ready) return;
    setOnboard(sp.get('intro') === '1');
  }, [ready, sp]);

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
    return [first, ...picks];
  }, [sites]);

  const quick = [
    { key: 'regions', label: '지역별 여행', icon: 'map', href: '/regions' },
    { key: 'sites', label: `${t.place} 찾기`, icon: 'travel_explore', href: '/sites' },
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
  // 끝나면 ?intro=1 을 지워야 [사용법] 다시 눌렀을 때 또 열림 (같은 주소면 아무 일도 안 일어남)
  if (onboard)
    return (
      <Onboarding
        onDone={() => {
          setOnboard(false);
          router.replace('/', { scroll: false });
        }}
      />
    );

  const courses = (sites ?? []).filter(courseMatch[courseF]);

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

        <div className="mt-10">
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
