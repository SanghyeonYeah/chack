// [T-U-04] 관광지 목록 + 검색
import { supabaseAdmin } from '@/lib/supabase/admin';
import { json, must, route, serviceOf, uuidOrNull } from '@/lib/server/http';
import { optionalToken } from '@/lib/server/optional-token';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const service = serviceOf(req);
  const sp = new URL(req.url).searchParams;
  const token = await optionalToken(req, service);
  let sites = must(
    await supabaseAdmin().rpc('user_sites', {
      p_service: service,
      p_region: uuidOrNull(sp.get('region')),
      p_token: token?.id ?? null,
    }),
    'sites',
  );
  // 아이폰 한글 자모 분리(NFD) 대응
  // 이거 빼면 검색 안 됨. 눈으론 똑같음
  const fold = (s) => s.normalize('NFC').toLowerCase().replace(/\s+/g, '');
  const q = fold(sp.get('q') ?? '');
  if (q.length >= 2) {
    sites = sites.filter((s) => [s.name, ...(s.aliases ?? [])].some((n) => fold(n).includes(q)));
  }
  return json({ ok: true, sites });
});
