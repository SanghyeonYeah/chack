// 0007 적용 후 한 번: 남아 있는 UID 원문을 HMAC 으로 바꾸고 원문은 지움
// npm run uid:hash   (여러 번 돌려도 안전)
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const key = process.env.CHIP_UID_KEY ?? '';
if (!url || !secret || key.length < 32) {
  console.error('.env 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, CHIP_UID_KEY(32자+) 필요');
  process.exit(1);
}
// lib/server/chip.js 랑 같은 규칙이어야 함. 고치면 둘 다
const hash = (raw) => {
  const uid = String(raw).replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return /^[0-9A-F]{8,20}$/.test(uid) ? createHmac('sha256', key).update(uid).digest('hex') : null;
};
const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

let tokens = 0;
for (;;) {
  const { data, error } = await sb.from('tokens').select('id, chip_uid').not('chip_uid', 'is', null).limit(500);
  if (error) throw error;
  if (!data.length) break;
  let pass = 0;
  for (const t of data) {
    const h = hash(t.chip_uid);
    const { error: e } = await sb.from('tokens').update({ chip_uid_hash: h, chip_uid: null }).eq('id', t.id);
    if (e) console.error(t.id, e.message); // 같은 UID 두 개면 여기 걸림. 손으로 정리할 것
    else pass++;
  }
  tokens += pass;
  if (pass === 0) break; // 남은 건 전부 실패한 것. 무한루프 방지
}
// 로그에 남은 UID 원문도 정리 (디버깅용이라 해시로 바꿔 둠)
let logs = 0;
for (;;) {
  const { data, error } = await sb.from('stamp_logs').select('id, chip_uid').not('chip_uid', 'is', null).limit(500);
  if (error) throw error;
  if (!data.length) break;
  for (const l of data) {
    await sb.from('stamp_logs').update({ chip_uid_hash: hash(l.chip_uid), chip_uid: null }).eq('id', l.id);
    logs++;
  }
}
console.log(`키링 ${tokens}개, 로그 ${logs}건 정리 완료`);
