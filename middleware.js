// 호스트 -> /tour, /pilgrim rewrite
// lib/service.js 랑 복붙. 같이 고칠 것
import { NextResponse } from 'next/server';

const SERVICES = ['tour', 'pilgrim'];
const PASS = ['/reader', '/admin', '/super', '/dev', '/api'];

const bare = (h) => (h || '').toLowerCase().split(':')[0];
const hostList = (v) => (v || '').split(',').map((s) => bare(s.trim())).filter(Boolean);

function serviceFromHost(hostHeader) {
  const host = bare(hostHeader);
  if (hostList(process.env.TOUR_HOSTS).includes(host)) return 'tour';
  if (hostList(process.env.PILGRIM_HOSTS).includes(host)) return 'pilgrim';
  if (host === 'pilgrim.localhost') return 'pilgrim';
  return SERVICES.includes(process.env.DEFAULT_SERVICE) ? process.env.DEFAULT_SERVICE : 'tour';
}

const SAFE = ['GET', 'HEAD', 'OPTIONS'];

// 다른 사이트에서 우리 API 로 POST/PUT/DELETE 쏘는 거 차단 (관리자 쿠키 CSRF)
// 브라우저는 이런 요청에 Origin 을 무조건 붙임. 우리 화면/리더는 같은 출처라 통과
function crossSite(request) {
  if (SAFE.includes(request.method)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') === 'cross-site';
  try {
    return new URL(origin).host !== request.headers.get('host');
  } catch {
    return true;
  }
}

export function middleware(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/') && crossSite(request)) {
    return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 403 });
  }
  const service = serviceFromHost(request.headers.get('host'));
  const headers = new Headers(request.headers);
  headers.set('x-chak-service', service);

  if (PASS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next({ request: { headers } });
  }
  const first = pathname.split('/')[1];
  // 없는 경로로 보내서 404 공짜로 얻기
  if (SERVICES.includes(first)) return NextResponse.rewrite(new URL('/__chak_not_found', request.url));

  const url = request.nextUrl.clone();
  url.pathname = `/${service}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|txt|woff2?)$).*)'],
};
