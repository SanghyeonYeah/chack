import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HttpError } from '@/lib/server/http';

// 확장자·content-type 은 클라가 정하는 거라 안 믿음. 파일 앞 바이트(매직 넘버)만 봄
const ascii = (b, s, e) => String.fromCharCode(...b.subarray(s, e));

export function sniffImage(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b[0] === 0x89 && ascii(b, 1, 4) === 'PNG' && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
  return null;
}

// 저장소에 올라간 파일 앞 32바이트만 받아서 검사. 아니면 지우고 415
// 확인 못 하면(네트워크 등) 통과 아니고 실패로 침
export async function assertStoredImage(bucket, path, allowed) {
  const sb = supabaseAdmin();
  let head = null;
  try {
    const { data } = await sb.storage.from(bucket).createSignedUrl(path, 60);
    if (data?.signedUrl) {
      const r = await fetch(data.signedUrl, { headers: { range: 'bytes=0-31' }, cache: 'no-store' });
      if (r.ok) head = new Uint8Array(await r.arrayBuffer()).subarray(0, 32);
    }
  } catch {
    head = null;
  }
  const kind = sniffImage(head);
  if (!kind || !allowed.includes(kind)) {
    await sb.storage.from(bucket).remove([path]);
    throw new HttpError(415, 'BAD_IMAGE');
  }
  return kind;
}

// 픽셀로 풀었다가 새로 굽기. 원본 바이트는 하나도 안 따라감
// -> 끝에 붙인 HTML/ZIP, EXIF 에 숨긴 것, GPS 전부 날아감
// 매직 넘버 검사는 이거 전에 (싼 검사 먼저)
const MAX_PIXELS = 40_000_000; // 압축 폭탄 방지. 8000x5000 정도
const OUT = {
  jpg: { type: 'image/jpeg', fmt: (img) => img.jpeg({ quality: 85, mozjpeg: true }) },
  png: { type: 'image/png', fmt: (img) => img.png({ compressionLevel: 9 }) },
  webp: { type: 'image/webp', fmt: (img) => img.webp({ quality: 85 }) },
};

export async function reencodeStoredImage(bucket, path, kind, { maxSide = 2400 } = {}) {
  const { default: sharp } = await import('sharp');
  const sb = supabaseAdmin();
  const fail = async () => {
    await sb.storage.from(bucket).remove([path]);
    throw new HttpError(415, 'BAD_IMAGE');
  };
  const { data: blob, error } = await sb.storage.from(bucket).download(path);
  if (error || !blob) return fail();
  let out;
  try {
    const img = sharp(Buffer.from(await blob.arrayBuffer()), { failOn: 'error', limitInputPixels: MAX_PIXELS })
      .rotate() // EXIF 방향 먼저 적용. 안 하면 메타데이터 지울 때 사진이 눕음
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true });
    out = await OUT[kind].fmt(img).toBuffer({ resolveWithObject: true }); // withMetadata 안 부르면 메타데이터 다 빠짐
  } catch {
    return fail();
  }
  const { error: upErr } = await sb.storage
    .from(bucket)
    .upload(path, out.data, { contentType: OUT[kind].type, upsert: true, cacheControl: '31536000' });
  if (upErr) return fail();
  return { bytes: out.data.length, width: out.info.width, height: out.info.height };
}
