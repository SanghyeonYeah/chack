// 보안 헤더. CSP 는 카카오맵 SDK 가 인라인/외부 스크립트를 잔뜩 써서 전체 적용은 안 하고
// 깨질 일 없는 것만 (iframe 금지, base/object 금지)
const common = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // /k/코드 주소가 카카오맵 같은 외부로 Referer 타고 새면 남이 기록을 봄. 도메인까지만 보냄
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];
const noIndex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: common },
      ...['/admin/:path*', '/super/:path*', '/reader/:path*', '/k/:path*', '/me/:path*', '/api/:path*', '/dev/:path*'].map(
        (source) => ({ source, headers: noIndex }),
      ),
    ];
  },
};

export default nextConfig;
