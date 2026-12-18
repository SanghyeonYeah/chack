// AES-CMAC (RFC 4493) + 칩별 파생키. scripts/ 에서도 써야 해서 server-only 없이 .mjs 로 분리
import { createCipheriv } from 'node:crypto';

const ZERO = Buffer.alloc(16);

function aesEcb(k, block) {
  const c = createCipheriv('aes-128-ecb', k, null);
  c.setAutoPadding(false);
  return Buffer.concat([c.update(block), c.final()]);
}

// GF(2^128) 에서 x2. 상위 비트 넘치면 0x87 xor. RFC 4493 의 그 이상한 상수
function dbl(b) {
  const out = Buffer.alloc(16);
  let carry = 0;
  for (let i = 15; i >= 0; i--) {
    out[i] = ((b[i] << 1) | carry) & 0xff;
    carry = b[i] >> 7;
  }
  if (carry) out[15] ^= 0x87;
  return out;
}

// AES-CMAC (RFC 4493). node 에 내장이 없어서 직접
export function aesCmac(k, msg) {
  const L = aesEcb(k, ZERO);
  const k1 = dbl(L);
  const k2 = dbl(k1);
  const n = Math.max(1, Math.ceil(msg.length / 16));
  const full = msg.length > 0 && msg.length % 16 === 0;
  const last = Buffer.alloc(16);
  msg.copy(last, 0, (n - 1) * 16);
  if (!full) last[msg.length - (n - 1) * 16] = 0x80;
  const sub = full ? k1 : k2;
  for (let i = 0; i < 16; i++) last[i] ^= sub[i];
  let x = ZERO;
  for (let i = 0; i < n - 1; i++) {
    const blk = Buffer.from(msg.subarray(i * 16, i * 16 + 16));
    for (let j = 0; j < 16; j++) blk[j] ^= x[j];
    x = aesEcb(k, blk);
  }
  for (let j = 0; j < 16; j++) last[j] ^= x[j];
  return aesEcb(k, last);
}

export function diversifiedFileKey(master, uid) {
  return aesCmac(master, Buffer.concat([Buffer.from([0x01]), uid, Buffer.from('CHAK')]));
}
