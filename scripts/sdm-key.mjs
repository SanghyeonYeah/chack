// 424 칩에 구울 SDMFileReadKey 뽑기: npm run sdm:key -- 04DE5F1EACC040
// SDM_FILE_KEY_DIVERSIFY=true 일 때만 의미 있음 (false 면 SDM_FILE_KEY 를 그대로 구우면 됨)
import { diversifiedFileKey } from '../lib/crypto/cmac.mjs';

const uid = (process.argv[2] ?? '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
const master = process.env.SDM_FILE_KEY ?? '';
if (!/^[0-9A-F]{14}$/.test(uid) || !/^[0-9a-fA-F]{32}$/.test(master)) {
  console.error('사용법: npm run sdm:key -- <UID 7바이트 hex>  (.env 에 SDM_FILE_KEY 필요)');
  process.exit(1);
}
console.log(diversifiedFileKey(Buffer.from(master, 'hex'), Buffer.from(uid, 'hex')).toString('hex').toUpperCase());
