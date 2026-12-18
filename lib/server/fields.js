import 'server-only';
import { HttpError } from '@/lib/server/http';

// 폼 입력 정리
export const text = (v, max = 5000) => {
  if (v == null) return null;
  const s = String(v).trim();
  if (s.length > max) throw new HttpError(400, 'TOO_LONG');
  return s || null;
};
export const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
export const int = (v) => (num(v) == null ? null : Math.round(Number(v)));
export const bool = (v) => v === true || v === 'true';
export const paths = (v, max = 5) =>
  Array.isArray(v) ? v.filter((p) => typeof p === 'string' && p.length < 500).slice(0, max) : [];
export const list = (v) =>
  (Array.isArray(v) ? v : String(v ?? '').split(','))
    .map((s) => String(s).trim())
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
