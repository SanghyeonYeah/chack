// 키링 확인 + 열람 기록
import { supabaseAdmin } from '@/lib/supabase/admin';
import { json, route, serviceOf } from '@/lib/server/http';
import { requireToken } from '@/lib/server/token';
import { verifySun } from '@/lib/server/sun';
import { hashUid } from '@/lib/server/chip';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = route(async (req, { params }) => {
  const { code } = await params;
  const service = serviceOf(req);
  const token = await requireToken(req, code, service);
  const sp = new URL(req.url).searchParams;
  let via = sp.get('via');
  // 424 칩이면 폰으로 댄 URL 에 picc/cmac 이 붙어 옴 -> 카운터 소모
  // 이 URL 이 브라우저 기록이나 카톡 미리보기로 새도 리더에선 이미 죽은 값
  if (sp.get('picc') && sp.get('cmac')) {
    const sun = verifySun({ picc: sp.get('picc'), cmac: sp.get('cmac') });
    const h = sun && hashUid(sun.uid);
    const r = h ? (await supabaseAdmin().rpc('sun_touch', { p_code: token.code, p_chip_uid_hash: h, p_ctr: sun.ctr })).data : null;
    if (r !== 'OK' && via === 'nfc') via = 'manual'; // 진짜 탭이 아니면 재태그 통계에서 뺌
  } else if (token.sdm_enabled && via === 'nfc') {
    via = 'manual';
  }
  if (['nfc', 'manual', 'menu'].includes(via)) {
    await supabaseAdmin().from('token_views').insert({ token_id: token.id, via });
  }
  return json({ ok: true, code: token.code, status: token.status, service });
});
