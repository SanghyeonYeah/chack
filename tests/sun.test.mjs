// NTAG 424 SUN 검증: 공식 벡터, 칩별 파생키, record_stamp 의 카운터·칩 고정·멱등 처리
import { execFileSync } from 'node:child_process';
import { createCipheriv, randomUUID } from 'node:crypto';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { aesCmac, diversifiedFileKey } from '../lib/crypto/cmac.mjs';
import { verifySun } from '../lib/server/sun.js';
import { freshDb, one } from './pg.js';

const hex = (s) => Buffer.from(s, 'hex');
const RFC_KEY = hex('2b7e151628aed2a6abf7158809cf4f3c');

describe('AES-CMAC: RFC 4493 테스트 벡터', () => {
  const M = hex(
    '6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e51' +
      '30c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710',
  );
  it.each([
    [0, 'bb1d6929e95937287fa37d129b756746'],
    [16, '070a16b46b4d4144f79bdd9dd04a287c'],
    [40, 'dfa66747de9ae63030ca32611497c827'],
    [64, '51f0bebf7e3b9d92fc49741779363cfe'],
  ])('%i바이트', (len, mac) => {
    expect(aesCmac(RFC_KEY, M.subarray(0, len)).toString('hex')).toBe(mac);
  });
});

describe('verifySun: NXP AN12196 예제', () => {
  const zero = Buffer.alloc(16);
  const keys = { metaKey: zero, fileKey: zero, diversify: false };
  const picc = 'EF963FF7828658A599F3041510671E88';
  const cmac = '94EED9EE65337086';

  it('UID 와 카운터를 꺼낸다', () => {
    expect(verifySun({ picc, cmac }, keys)).toEqual({ uid: '04DE5F1EACC040', ctr: 61 });
  });
  it('cmac 변조 거부', () => {
    expect(verifySun({ picc, cmac: '94EED9EE65337087' }, keys)).toBeNull();
  });
  it('picc 변조 거부', () => {
    expect(verifySun({ picc: 'EF963FF7828658A599F3041510671E89', cmac }, keys)).toBeNull();
  });
  it('잘못된 파일 키 거부', () => {
    expect(verifySun({ picc, cmac }, { ...keys, fileKey: RFC_KEY })).toBeNull();
  });
});

// 칩이 하는 일 흉내. 위 벡터로 확인된 규칙 그대로 picc/cmac 을 만든다
function makeSun({ metaKey, fileKey, uid, ctr }) {
  const ctrLe = Buffer.from([ctr & 0xff, (ctr >> 8) & 0xff, (ctr >> 16) & 0xff]);
  const c = createCipheriv('aes-128-cbc', metaKey, Buffer.alloc(16));
  c.setAutoPadding(false);
  const plain = Buffer.concat([Buffer.from([0xc7]), hex(uid), ctrLe, hex('0102030405')]);
  const picc = Buffer.concat([c.update(plain), c.final()]).toString('hex');
  const ses = aesCmac(fileKey, Buffer.concat([hex('3cc300010080'), hex(uid), ctrLe]));
  const cmac = Buffer.from(aesCmac(ses, Buffer.alloc(0)).filter((_, i) => i % 2 === 1)).toString('hex');
  return { picc, cmac };
}

describe('diversifiedFileKey: 칩별 파생키', () => {
  const metaKey = hex('00112233445566778899aabbccddeeff');
  const master = hex('0f1e2d3c4b5a69788796a5b4c3d2e1f0');
  const uid = '04DE5F1EACC040';
  const other = '04DE5F1EACC041';
  const scriptKey = (u) =>
    execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../scripts/sdm-key.mjs'), u], {
      env: { ...process.env, SDM_FILE_KEY: master.toString('hex') },
      encoding: 'utf8',
    }).trim();

  it('같은 UID 는 같은 키, 다른 UID 는 다른 키', () => {
    const k = diversifiedFileKey(master, hex(uid));
    expect(k).toHaveLength(16);
    expect(diversifiedFileKey(master, hex(uid)).equals(k)).toBe(true);
    expect(diversifiedFileKey(master, hex(other)).equals(k)).toBe(false);
    expect(k.equals(master)).toBe(false);
  });

  it('scripts/sdm-key.mjs 가 뽑은 키 = 서버가 쓰는 키', () => {
    const k = scriptKey(uid);
    expect(k).toBe(diversifiedFileKey(master, hex(uid)).toString('hex').toUpperCase());
    // 스크립트 키를 구운 칩을 서버가 실제로 받아 주는지
    const sun = makeSun({ metaKey, fileKey: hex(k), uid, ctr: 7 });
    expect(verifySun(sun, { metaKey, fileKey: master, diversify: true })).toEqual({ uid, ctr: 7 });
  });

  it('파생키로 만든 SUN 은 diversify: true 에서만 통과', () => {
    const sun = makeSun({ metaKey, fileKey: diversifiedFileKey(master, hex(uid)), uid, ctr: 70000 });
    expect(verifySun(sun, { metaKey, fileKey: master, diversify: true })).toEqual({ uid, ctr: 70000 });
    expect(verifySun(sun, { metaKey, fileKey: master, diversify: false })).toBeNull();
  });

  it('마스터 키나 다른 칩의 파생키로 만든 SUN 은 거부', () => {
    for (const fileKey of [master, diversifiedFileKey(master, hex(other))]) {
      const sun = makeSun({ metaKey, fileKey, uid, ctr: 7 });
      expect(verifySun(sun, { metaKey, fileKey: master, diversify: true })).toBeNull();
    }
  });
});

describe('record_stamp: SUN 카운터와 멱등 처리', () => {
  const READER_TOKEN = 'test-reader-token';
  const HASH = 'a'.repeat(64);
  let db;
  let t;
  let other;

  beforeEach(async () => {
    db = await freshDb({ seed: true });
    [t, other] = (await db.query(`select * from tokens where service = 'tour' order by code limit 2`)).rows;
    await db.query(`update tokens set chip_uid_hash = $2 where id = $1`, [t.id, HASH]);
    await db.query(
      `update readers set token_hash = public.sha256_hex($1) where id = (
         select r.id from readers r join checkpoints c on c.id = r.checkpoint_id join sites s on s.id = c.site_id
          where s.name = '현충사' and c.sort_order = 1)`,
      [READER_TOKEN],
    );
  }, 60_000);

  async function stamp({ code = t.code, hash = HASH, ctr = null, event = randomUUID() } = {}) {
    const r = await one(db, `select public.record_stamp($1, $2, $3, now(), $4::int, $5::uuid) as r`, [
      READER_TOKEN, code, hash, ctr, event,
    ]);
    return r.r;
  }
  const visits = async () => Number((await one(db, 'select count(*) c from visits')).c);
  const counter = async () => (await one(db, 'select sdm_counter from tokens where id = $1', [t.id])).sdm_counter;

  it('같은 카운터나 더 작은 카운터 → REPLAYED, 큰 카운터는 통과', async () => {
    expect((await stamp({ ctr: 10 })).result).toBe('STAMPED');
    expect((await stamp({ ctr: 10 })).result).toBe('REPLAYED');
    expect((await stamp({ ctr: 9 })).result).toBe('REPLAYED');
    expect(await counter()).toBe(10);
    expect((await stamp({ ctr: 11 })).result).toBe('ALREADY_TODAY');
    expect(await counter()).toBe(11);
    expect(await visits()).toBe(1);
  });

  it('424 칩을 쓴 키링에 코드나 코드+UID 만 오면 → SUN_REQUIRED', async () => {
    await stamp({ ctr: 1 });
    expect((await stamp({ hash: null })).result).toBe('SUN_REQUIRED');
    expect((await stamp()).result).toBe('SUN_REQUIRED');
    expect(await visits()).toBe(1);
  });

  it('424 칩을 쓴 키링에 UID 만 오면: 기본은 UID_ONLY_BLOCKED, UID 허용 설정이어도 SUN_REQUIRED', async () => {
    await stamp({ ctr: 1 });
    expect((await stamp({ code: null })).result).toBe('UID_ONLY_BLOCKED');
    await db.query(`update settings set value = 'true'::jsonb where key = 'allow_uid_only_stamp'`);
    expect((await stamp({ code: null })).result).toBe('SUN_REQUIRED');
    expect(await visits()).toBe(1);
  });

  it('URL 코드와 칩이 다르면 → TAG_MISMATCH, 카운터도 안 올라감', async () => {
    expect((await stamp({ code: other.code, ctr: 5 })).result).toBe('TAG_MISMATCH');
    expect(await counter()).toBeNull();
    expect(await visits()).toBe(0);
  });

  it('같은 client_event_id 재전송 → 저장된 결과 그대로, 도장 추가 없음', async () => {
    const event = randomUUID();
    const first = await stamp({ ctr: 3, event });
    expect(first.result).toBe('STAMPED');
    const { repeated, ...again } = await stamp({ ctr: 3, event });
    expect(repeated).toBe(true);
    expect(again).toEqual(first);
    expect(await visits()).toBe(1);
  });
});
