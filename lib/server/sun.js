import 'server-only';
import { createDecipheriv, timingSafeEqual } from 'node:crypto';
import { aesCmac, diversifiedFileKey } from '@/lib/crypto/cmac.mjs';

export { aesCmac };

// NTAG 424 DNA SUN(Secure Unique NFC) 검증. NXP AN12196 그대로
// 태그가 탭될 때마다 URL 에 picc(암호화된 UID+카운터) 와 cmac 을 새로 찍어줌
//   -> URL 을 복사해 가도 카운터가 이미 지나서 못 씀, 키 없이는 cmac 못 만듦
//
// 키 (16바이트 hex)
//   SDM_META_KEY  picc 복호화용. 모든 태그 공통 (UID 를 알기 전에 풀어야 하니까)
//   SDM_FILE_KEY  cmac 용 마스터. SDM_FILE_KEY_DIVERSIFY=true 면 태그마다 파생키 씀
//                 칩 하나 털려도 나머지는 안전. 파생키는 npm run sdm:key

const ZERO = Buffer.alloc(16);

function key(name) {
  const hex = process.env[name] ?? '';
  return /^[0-9a-fA-F]{32}$/.test(hex) ? Buffer.from(hex, 'hex') : null;
}

export function sunConfigured() {
  return Boolean(key('SDM_META_KEY') && key('SDM_FILE_KEY'));
}

// { picc, cmac } -> { uid, ctr } 또는 null. 왜 틀렸는지는 안 알려줌
// keys 는 테스트에서 주입용
export function verifySun(p, keys = {}) {
  const metaKey = keys.metaKey ?? key('SDM_META_KEY');
  const master = keys.fileKey ?? key('SDM_FILE_KEY');
  const diversify = keys.diversify ?? process.env.SDM_FILE_KEY_DIVERSIFY === 'true';
  if (!metaKey || !master) return null;
  if (!/^[0-9a-fA-F]{32}$/.test(p?.picc ?? '') || !/^[0-9a-fA-F]{16}$/.test(p?.cmac ?? '')) return null;

  const dec = createDecipheriv('aes-128-cbc', metaKey, ZERO);
  dec.setAutoPadding(false);
  const plain = Buffer.concat([dec.update(Buffer.from(p.picc, 'hex')), dec.final()]);

  // 첫 바이트: UID 미러링(0x80) + 카운터 미러링(0x40) + UID 길이 7
  if (plain[0] !== 0xc7) return null;
  const uid = plain.subarray(1, 8);
  const ctrLe = plain.subarray(8, 11);
  const ctr = ctrLe[0] | (ctrLe[1] << 8) | (ctrLe[2] << 16);

  // 세션 키 SV2 = 3CC3 0001 0080 | UID | CTR(리틀엔디안)
  const sv2 = Buffer.concat([Buffer.from('3cc300010080', 'hex'), uid, ctrLe]);
  const fileKey = diversify ? diversifiedFileKey(master, uid) : master;
  const sesKey = aesCmac(fileKey, sv2);
  const full = aesCmac(sesKey, Buffer.alloc(0));
  // 홀수 자리 8바이트만. NXP 문서엔 even 이라 써 있음. 1부터 셈. 왜 그랬냐 NXP
  const mact = Buffer.from([1, 3, 5, 7, 9, 11, 13, 15].map((i) => full[i]));
  const given = Buffer.from(p.cmac, 'hex');
  if (!timingSafeEqual(mact, given)) return null;

  return { uid: uid.toString('hex').toUpperCase(), ctr };
}
