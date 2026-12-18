// [T-U-08] 사진
// prepare -> 브라우저가 Storage 로 직접 PUT (Vercel 4.5MB 제한)
// commit -> 진짜 올라갔는지 보고 insert
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HttpError, json, must, readJson, route, serviceOf, uuidOrNull } from '@/lib/server/http';
import { requireOwnVisit, requireToken, tokenCodeFrom } from '@/lib/server/token';
import { getSettings } from '@/lib/server/settings';
import { assertStoredImage, reencodeStoredImage } from '@/lib/server/image-check';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30; // 다시 굽는 데 큰 사진은 1~2초

const MAX_BYTES = 5 * 1024 * 1024;

async function ctx(req, params) {
  const { id } = await params;
  const vid = uuidOrNull(id);
  if (!vid) throw new HttpError(404, 'VISIT_NOT_FOUND');
  const token = await requireToken(req, tokenCodeFrom(req), serviceOf(req));
  const visit = await requireOwnVisit(token.id, vid);
  return { token, visit };
}

async function photoCount(visitId) {
  const { count } = await supabaseAdmin()
    .from('photos')
    .select('id', { count: 'exact', head: true })
    .eq('visit_id', visitId);
  return count ?? 0;
}

export const POST = route(async (req, { params }) => {
  const { token, visit } = await ctx(req, params);
  const body = await readJson(req);
  const sb = supabaseAdmin();
  const limit = (await getSettings()).photo_limit_per_visit;

  if (body.step === 'prepare') {
    if ((await photoCount(visit.id)) >= limit) throw new HttpError(409, 'PHOTO_LIMIT', { limit });
    const path = `${token.id}/${visit.id}/${randomUUID()}.jpg`;
    const d = must(await sb.storage.from('photos').createSignedUploadUrl(path), 'sign');
    return json({ ok: true, path, upload_url: d.signedUrl });
  }

  if (body.step === 'commit') {
    const path = typeof body.path === 'string' ? body.path : '';
    if (!path.startsWith(`${token.id}/${visit.id}/`) || !/^[\w/-]+\.jpg$/.test(path)) {
      throw new HttpError(400, 'BAD_PATH');
    }
    const folder = path.slice(0, path.lastIndexOf('/'));
    const name = path.slice(path.lastIndexOf('/') + 1);
    const files = must(await sb.storage.from('photos').list(folder, { search: name }), 'list');
    const file = files.find((f) => f.name === name);
    if (!file) throw new HttpError(400, 'NOT_UPLOADED');
    const bytes = file.metadata?.size ?? null;
    if (bytes && bytes > MAX_BYTES) {
      await sb.storage.from('photos').remove([path]);
      throw new HttpError(413, 'TOO_LARGE');
    }
    // 진짜 JPEG 인지 보고, 서버에서 다시 구움 (브라우저에서도 다시 그리지만 그건 클라 얘기)
    await assertStoredImage('photos', path, ['jpg']);
    const clean = await reencodeStoredImage('photos', path, 'jpg', { maxSide: 1600 });
    const { data, error } = await sb
      .from('photos')
      .insert({
        token_id: token.id,
        visit_id: visit.id,
        storage_path: path,
        // 크기는 클라가 보낸 값 말고 서버가 구운 결과로
        width: clean.width,
        height: clean.height,
        bytes: clean.bytes,
      })
      .select('id')
      .single();
    if (error) {
      await sb.storage.from('photos').remove([path]);
      if (/PHOTO_LIMIT/.test(error.message)) throw new HttpError(409, 'PHOTO_LIMIT', { limit });
      throw error;
    }
    return json({ ok: true, id: data.id });
  }

  throw new HttpError(400, 'BAD_REQUEST');
});

export const DELETE = route(async (req, { params }) => {
  const { token, visit } = await ctx(req, params);
  const pid = uuidOrNull(new URL(req.url).searchParams.get('photo'));
  if (!pid) throw new HttpError(400, 'BAD_REQUEST');
  const sb = supabaseAdmin();
  const photo = must(
    await sb.from('photos').select('id, storage_path').eq('id', pid).eq('visit_id', visit.id).eq('token_id', token.id).maybeSingle(),
    'photo',
  );
  if (!photo) throw new HttpError(404, 'NOT_FOUND');
  must(await sb.from('photos').delete().eq('id', photo.id), 'delete');
  await sb.storage.from('photos').remove([photo.storage_path]);
  return json({ ok: true });
});
