'use client';
import { createBrowserClient } from '@supabase/ssr';

let cached = null;

// 관리자 로그인 전용. 데이터 조회 금지
export function supabaseBrowser() {
  if (cached) return cached;
  cached = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return cached;
}
