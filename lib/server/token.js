import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HttpError, ipKey, must } from '@/lib/server/http';
import { normalizeKeyringCode, isKeyringCodeFormat } from '@/lib/keyring-code';
import { originFor } from '@/lib/service';

// 키링 코드 확인 + 찍어보기 차단
// 다른 서비스 키링이면 409 + 그쪽 주소
export async function requireToken(req, rawCode, service) {
  const sb = supabaseAdmin();
  const key = ipKey(req, 'code');
  const blocked = must(await sb.rpc('code_lookup_blocked', { p_ip_hash: key }), 'blocked');
  if (blocked) throw new HttpError(429, 'BLOCKED', { until: blocked });

  const code = normalizeKeyringCode(rawCode);
  let token = null;
  if (isKeyringCodeFormat(code)) {
    token = must(
      await sb
        .from('tokens')
        .select('id, code, service, status, replaced_by_token_id, first_used_at, sdm_enabled')
        .eq('code', code)
        .maybeSingle(),
      'token',
    );
  }
  if (!token) {
    const until = must(await sb.rpc('code_lookup_failed', { p_ip_hash: key }), 'failed');
    if (until && new Date(until) > new Date()) throw new HttpError(429, 'BLOCKED', { until });
    throw new HttpError(404, 'UNKNOWN_TOKEN');
  }
  if (token.service !== service) {
    const origin = originFor(token.service);
    throw new HttpError(409, 'OTHER_SERVICE', { redirect: origin ? `${origin}/k/${token.code}` : null });
  }
  if (token.status === 'lost') throw new HttpError(410, 'LOST_TOKEN');
  return token;
}

// 남의 visit 이면 404
export async function requireOwnVisit(tokenId, visitId) {
  const v = must(
    await supabaseAdmin()
      .from('visits')
      .select('id, token_id, site_id, checkpoint_id, tagged_at, visit_date')
      .eq('id', visitId)
      .maybeSingle(),
    'visit',
  );
  if (!v || v.token_id !== tokenId) throw new HttpError(404, 'VISIT_NOT_FOUND');
  return v;
}

// 헤더 우선 (쿼리는 로그에 남음)
export function tokenCodeFrom(req) {
  return req.headers.get('x-chak-token') || new URL(req.url).searchParams.get('token') || '';
}
