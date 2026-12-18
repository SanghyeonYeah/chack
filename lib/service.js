export const SERVICES = ['tour', 'pilgrim'];

export const SERVICE_LABEL = {
  tour: { name: '착 · 관광지', short: '관광지', place: '관광지' },
  pilgrim: { name: '착 · 순례', short: '순례', place: '성지' },
};

export function isService(v) {
  return typeof v === 'string' && SERVICES.includes(v);
}

function hostList(raw) {
  return (raw ?? '').split(',').map((s) => s.trim().toLowerCase().split(':')[0]).filter(Boolean);
}

function bareHost(hostHeader) {
  return (hostHeader ?? '').split(':')[0].toLowerCase();
}

// 환경변수에 적힌 호스트만. 추측 X
export function explicitHostService(hostHeader, env = process.env) {
  const host = bareHost(hostHeader);
  if (hostList(env.TOUR_HOSTS).includes(host)) return 'tour';
  if (hostList(env.PILGRIM_HOSTS).includes(host)) return 'pilgrim';
  return null;
}

// 호스트로 tour/pilgrim 판별
// 로컬: pilgrim.localhost:3000 (이게 그냥 됨)
export function resolveService(hostHeader, env = process.env) {
  const explicit = explicitHostService(hostHeader, env);
  if (explicit) return explicit;
  const host = bareHost(hostHeader);
  if (host.startsWith('tour.')) return 'tour';
  if (host.startsWith('pilgrim.')) return 'pilgrim';
  return isService(env.DEFAULT_SERVICE) ? env.DEFAULT_SERVICE : 'tour';
}

// 첫 번째 = 칩에 구운 주소. 순서 바꾸지 마
export function canonicalHost(service, env = process.env) {
  const list = hostList(service === 'pilgrim' ? env.PILGRIM_HOSTS : env.TOUR_HOSTS);
  return list[0] || null;
}

export function originFor(service, env = process.env) {
  const host = canonicalHost(service, env);
  if (!host) return null;
  const local = host === 'localhost' || host.endsWith('.localhost');
  return `${local ? 'http' : 'https'}://${host}${local ? ':3000' : ''}`;
}
