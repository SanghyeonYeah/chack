// [T-U-07] 내 사진첩: 이 키링으로 올린 사진 전부 (최근 순)
// 본인 키링 코드로만 열림. 관리자 쪽에서는 이 API 안 씀
import { supabaseAdmin } from '@/lib/supabase/admin';
import { json, must, route, serviceOf } from '@/lib/server/http';
import { requireToken } from '@/lib/server/token';
import { signPhotos } from '@/lib/server/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX = 500;

export const GET = route(async (req, { params }) => {
  const { code } = await params;
  const service = serviceOf(req);
  const token = await requireToken(req, code, service);
  const rows = must(
    await supabaseAdmin()
      .from('photos')
      .select('id, storage_path, width, height, created_at, visit_id, visits(visit_date, tagged_at, site_id, sites(name), checkpoints(name))')
      .eq('token_id', token.id)
      .order('created_at', { ascending: false })
      .limit(MAX),
    'photos',
  );
  const urls = await signPhotos(rows.map((p) => p.storage_path));
  const photos = rows.map((p) => ({
    id: p.id,
    url: urls[p.storage_path] ?? null,
    width: p.width,
    height: p.height,
    visit_id: p.visit_id,
    visit_date: p.visits?.visit_date ?? null,
    tagged_at: p.visits?.tagged_at ?? null,
    site_id: p.visits?.site_id ?? null,
    site: p.visits?.sites?.name ?? '',
    checkpoint: p.visits?.checkpoints?.name ?? '',
  }));
  return json({ ok: true, photos });
});
