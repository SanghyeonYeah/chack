import 'server-only';
import { HttpError } from '@/lib/server/http';

// 보이지 않는 문자 제거: 제어문자(줄바꿈·탭은 남김), 방향 뒤집기(RLO 등). 이름이 "gpj.exe" 처럼 보이는 장난 방지
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
export const clean = (v) => String(v).normalize('NFC').replace(INVISIBLE, '');

// 우리 저장소 경로만. 외부 URL 은 안 받음 (추적 이미지·혼합 콘텐츠 막기)
export const MEDIA_PATH_RE = /^(sites|checkpoints|stamps|badges|priests)\/[\w-]{1,64}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

// 폼 입력 정리
export const text = (v, max = 5000) => {
  if (v == null) return null;
  const s = clean(v).trim();
  if (s.length > max) throw new HttpError(400, 'TOO_LONG');
  return s || null;
};
export const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
export const int = (v) => (num(v) == null ? null : Math.round(Number(v)));
export const bool = (v) => v === true || v === 'true';
export const mediaPath = (v) => {
  if (v == null || v === '') return null;
  if (typeof v !== 'string' || !MEDIA_PATH_RE.test(v)) throw new HttpError(400, 'BAD_PATH');
  return v;
};
export const paths = (v, max = 5) => {
  if (!Array.isArray(v)) return [];
  return v.slice(0, max).map((p) => mediaPath(p)).filter(Boolean);
};
export const list = (v) =>
  (Array.isArray(v) ? v : String(v ?? '').split(','))
    .map((s) => clean(s).trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 30);

// spec 에 있는 키만
export function pick(body, spec) {
  const out = {};
  for (const [k, fn] of Object.entries(spec)) if (k in body) out[k] = fn(body[k]);
  return out;
}

export function lat(v) {
  const n = num(v);
  if (n != null && (n < -90 || n > 90)) throw new HttpError(400, 'BAD_COORD');
  return n;
}
export function lng(v) {
  const n = num(v);
  if (n != null && (n < -180 || n > 180)) throw new HttpError(400, 'BAD_COORD');
  return n;
}

// 지도에 그린 경로. 비우면 null (점선으로 돌아감)
export function routePath(v) {
  if (v == null || (Array.isArray(v) && v.length === 0)) return null;
  if (!Array.isArray(v) || v.length < 2 || v.length > 500) throw new HttpError(400, 'BAD_ROUTE');
  return v.map((p) => {
    if (!Array.isArray(p) || p.length !== 2) throw new HttpError(400, 'BAD_ROUTE');
    const la = Number(p[0]);
    const ln = Number(p[1]);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || la < -90 || la > 90 || ln < -180 || ln > 180) throw new HttpError(400, 'BAD_ROUTE');
    return [Math.round(la * 1e6) / 1e6, Math.round(ln * 1e6) / 1e6]; // 6자리 = 약 10cm. 더 있어도 의미 없음
  });
}
