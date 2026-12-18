import 'server-only';
import { createHmac } from 'node:crypto';

// 칩 UID 는 DB 에 원문으로 안 둠. HMAC-SHA256(CHIP_UID_KEY, UID) 만 저장
// 암호화(복호화 가능)가 아니라 해시인 이유: 서버가 UID 원문을 다시 볼 일이 없음. 찾기만 하면 됨
// 키가 DB 밖(env)에 있어서 DB 가 통째로 털려도 UID 는 못 뽑음. 7바이트라 키 없으면 무차별 대입도 의미 없음

export function normalizeUid(raw) {
  const hex = String(raw ?? '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return /^[0-9A-F]{8,20}$/.test(hex) ? hex : null;
}

let warned = false;

/** UID 원문 -> 해시. 키 없으면 null (UID 를 아예 안 쓴 걸로 취급) */
export function hashUid(raw) {
  const uid = normalizeUid(raw);
  if (!uid) return null;
  const k = process.env.CHIP_UID_KEY ?? '';
  if (k.length < 32) {
    if (!warned) console.error('[chip] CHIP_UID_KEY 없음(32자 이상). UID 는 무시됨');
    warned = true;
    return null;
  }
  return createHmac('sha256', k).update(uid).digest('hex');
}

export function uidKeyConfigured() {
  return (process.env.CHIP_UID_KEY ?? '').length >= 32;
}
