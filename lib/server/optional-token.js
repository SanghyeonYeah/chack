import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { normalizeKeyringCode, isKeyringCodeFormat } from '@/lib/keyring-code';
import { tokenCodeFrom } from '@/lib/server/token';

// 틀려도 null. 에러 안 냄
// 여기서 카운트 올리면 새로고침만 해도 차단됨
export async function optionalToken(req, service) {
  const code = normalizeKeyringCode(tokenCodeFrom(req));
  if (!isKeyringCodeFormat(code)) return null;
  const { data } = await supabaseAdmin()
    .from('tokens')
    .select('id, code, service, status')
    .eq('code', code)
    .maybeSingle();
  if (!data || data.service !== service || data.status === 'lost') return null;
  return data;
}
