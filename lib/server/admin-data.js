import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HttpError, must } from '@/lib/server/http';

// ?period= -> { from, to }
export function periodOf(sp) {
  // 문자열 갔다 다시 Date. 이거 왜 됨
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  // 스웨덴이 YYYY-MM-DD 씀.
  const fmt = (d) => d.toLocaleDateString('sv-SE');
  const p = sp.get('period') || '7d';
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (p === 'custom' && re.test(sp.get('from') ?? '') && re.test(sp.get('to') ?? '')) {
    let from = sp.get('from');
    let to = sp.get('to');
    if (from > to) [from, to] = [to, from];
    const days = (new Date(to) - new Date(from)) / 86400000;
    if (days > 366) throw new HttpError(400, 'PERIOD_TOO_LONG');
    return { from, to };
  }
  const n = p === 'today' ? 0 : p === '30d' ? 29 : 6;
  const start = new Date(today);
  start.setDate(start.getDate() - n);
  return { from: fmt(start), to: fmt(today) };
}

// 3분 조용하면 down
export function readerState(r) {
  if (!r.is_active) return 'inactive';
  if (!r.registered_at) return 'unregistered';
  const fresh = r.last_seen_at && Date.now() - new Date(r.last_seen_at).getTime() < 3 * 60 * 1000;
  return fresh ? 'ok' : 'down';
}

export async function listReaders(service, orgId) {
  let q = supabaseAdmin()
    .from('readers')
    .select('id, name, organization_id, checkpoint_id, reg_code, reg_code_expires_at, pin_hash, is_active, registered_at, last_seen_at, pending_count, organizations!inner(service, name), checkpoints(name, sites(name))')
    .eq('organizations.service', service)
    .order('created_at');
  if (orgId) q = q.eq('organization_id', orgId);
  const rows = must(await q, 'readers');
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    organization_id: r.organization_id,
    org_name: r.organizations?.name,
    checkpoint_id: r.checkpoint_id,
    checkpoint_name: r.checkpoints?.name ?? null,
    site_name: r.checkpoints?.sites?.name ?? null,
    reg_code: r.reg_code_expires_at && new Date(r.reg_code_expires_at) > new Date() ? r.reg_code : null,
    reg_code_expires_at: r.reg_code_expires_at,
    has_pin: Boolean(r.pin_hash),
    is_active: r.is_active,
    registered_at: r.registered_at,
    last_seen_at: r.last_seen_at,
    pending_count: r.pending_count,
    state: readerState(r),
  }));
}

// BOM 빼면 엑셀에서 한글 깨짐
export function csv(rows, header) {
  const esc = (v) => {
    let s = v == null ? '' : String(v);
    // 엑셀이 =HYPERLINK(...) 를 수식으로 실행함. 숫자 칸(음수 포인트)은 그대로
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [header.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function csvResponse(body, filename) {
  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'cache-control': 'no-store',
    },
  });
}

// ****2PQA
export function maskFront(code) {
  return code ? `****${code.slice(4)}` : '';
}
