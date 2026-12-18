import { supabaseAdmin } from '@/lib/supabase/admin';
import { json } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 환경변수 체크용
// TODO 오픈 전에 지울 것
export async function GET(req) {
  // 운영에선 없는 척. 환경변수 상태는 공격자한테도 좋은 정보
  if (process.env.ENABLE_DEV_TOOLS !== 'true') return json({ ok: false, error: 'NOT_FOUND' }, 404);
  const env = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    secretKey: Boolean(process.env.SUPABASE_SECRET_KEY),
    kakaoJsKey: Boolean(process.env.NEXT_PUBLIC_KAKAO_MAP_JS_KEY),
    ipHashSalt: Boolean(process.env.IP_HASH_SALT),
    chipUidKey: (process.env.CHIP_UID_KEY ?? '').length >= 32,
    sdmKeys: Boolean(process.env.SDM_META_KEY && process.env.SDM_FILE_KEY),
  };
  let db = 'skipped (secret key 없음)';
  if (env.supabaseUrl && env.secretKey) {
    const { error } = await supabaseAdmin().from('settings').select('key', { count: 'exact', head: true });
    db = error ? 'error (SQL 0001~0004 실행 여부 확인)' : 'ok';
  }
  return json({ host: req.headers.get('host'), service: req.headers.get('x-chak-service'), env, db, time: new Date().toISOString() });
}
