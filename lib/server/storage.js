import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';

// 서명 URL 한 번에
export async function signPhotos(paths, seconds = 3600) {
  if (!paths.length) return {};
  const { data } = await supabaseAdmin().storage.from('photos').createSignedUrls(paths, seconds);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}
