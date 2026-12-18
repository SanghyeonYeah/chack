// [P-U-01] 홈 성경 구절
import { supabaseAdmin } from '@/lib/supabase/admin';
import { PUBLIC_CACHE, json, must, route } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const verses = must(
    await supabaseAdmin()
      .from('verses')
      .select('id, text, source')
      .eq('is_visible', true)
      .order('sort_order')
      .order('created_at'),
    'verses',
  );
  // CDN 5분
  return json({ ok: true, verses }, 200, { cache: PUBLIC_CACHE });
});
