// 관리자 이미지 업로드: 주소 받기(기본) -> 브라우저가 PUT -> verify 로 진짜 이미지인지 확인
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HttpError, json, must, readJson, route } from '@/lib/server/http';
import { requireAdmin } from '@/lib/server/auth';
import { MEDIA_PATH_RE } from '@/lib/server/fields';
import { assertStoredImage, reencodeStoredImage } from '@/lib/server/image-check';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs'; // sharp
export const maxDuration = 30; // 다시 굽는 데 큰 사진은 1~2초
const KINDS = ['sites', 'checkpoints', 'stamps', 'badges', 'priests'];

export const POST = route(async (req) => {
  const a = await requireAdmin();
  const b = await readJson(req);
  if (b.step === 'verify') {
    // 자기 기관 폴더의 파일만. 확장자랑 실제 내용이 다르면 지움
    const path = typeof b.path === 'string' ? b.path : '';
    const m = path.match(MEDIA_PATH_RE);
    if (!m || !path.startsWith(`${m[1]}/${a.orgId ?? 'super'}/`)) throw new HttpError(400, 'BAD_PATH');
    await assertStoredImage('media', path, [m[2]]);
    await reencodeStoredImage('media', path, m[2]);
    return json({ ok: true, path });
  }
  if (!KINDS.includes(b.kind)) throw new HttpError(400, 'BAD_KIND');
  if (b.kind === 'badges' && a.role !== 'super') throw new HttpError(403, 'FORBIDDEN');
  const ext = ['jpg', 'png', 'webp'].includes(b.ext) ? b.ext : 'jpg';
  const path = `${b.kind}/${a.orgId ?? 'super'}/${randomUUID()}.${ext}`;
  const d = must(await supabaseAdmin().storage.from('media').createSignedUploadUrl(path), 'sign');
  return json({ ok: true, path, upload_url: d.signedUrl });
});
