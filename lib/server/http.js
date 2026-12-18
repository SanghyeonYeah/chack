import 'server-only';
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { resolveService } from '@/lib/service';

export class HttpError extends Error {
  constructor(status, code, extra) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// cache 는 공용 데이터만. 키링 데이터에 걸면 사고남
export function json(body, status = 200, { cache } = {}) {
  return NextResponse.json(body, { status, headers: { 'cache-control': cache ?? 'no-store' } });
}

// CDN 5분 + SWR 하루
export const PUBLIC_CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';

export function bearer(req) {
  const h = req.headers.get('authorization') ?? '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

export async function readJson(req) {
  try {
    return (await req.json()) ?? {};
  } catch {
    return {};
  }
}

// middleware 헤더 우선
export function serviceOf(req) {
  const h = req.headers.get('x-chak-service');
  if (h === 'tour' || h === 'pilgrim') return h;
  return resolveService(req.headers.get('host'));
}

// IP 는 해시로만
export function ipKey(req, scope) {
  // x-forwarded-for 는 클라가 아무 값이나 넣을 수 있음 -> 차단 우회됨
  // Vercel 이 직접 넣는 헤더 먼저, 그다음 x-real-ip, 마지막(로컬)에만 XFF
  const fwd = req.headers.get('x-forwarded-for') ?? '';
  const ip =
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    fwd.split(',').pop()?.trim() ||
    'unknown';
  const salt = process.env.IP_HASH_SALT ?? '';
  return `${scope}:${createHash('sha256').update(`${salt}:${ip}`).digest('hex')}`;
}

// 에러 상세는 로그에만
export function route(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ ok: false, error: e.code, ...(e.extra ?? {}) }, e.status);
      console.error('[api]', req.method, req.url, e, e?.cause ?? '');
      // 개발 중엔 원인을 응답에도 실어 줌. 브라우저 Network 탭에서 바로 보임. 운영에선 절대 X
      const detail = process.env.NODE_ENV !== 'production' ? String(e?.message ?? e) : undefined;
      return json({ ok: false, error: 'SERVER_ERROR', detail }, 500);
    }
  };
}

// supabase 는 throw 를 안 해줌
export function must({ data, error }, label = 'db') {
  if (error) {
    const e = new Error(`${label}: ${error.message}`);
    e.cause = error;
    throw e;
  }
  return data;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuidOrNull(v) {
  return typeof v === 'string' && UUID_RE.test(v) ? v : null;
}
