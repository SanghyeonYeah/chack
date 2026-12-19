// POST /api/reader/stamp: client_event_id 필수, 속도 제한에 걸린 묶음. 라우트 코드는 그대로, supabase 만 PGlite 로 바꿔 끼움
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDb, one } from './pg.js';

const h = vi.hoisted(() => ({ db: null, rpc: 0 }));
vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: () => ({
    async rpc(fn, args) {
      h.rpc += 1;
      const names = Object.keys(args);
      const r = await h.db.query(
        `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`,
        Object.values(args),
      );
      return { data: r.rows[0].r, error: null };
    },
    from: () => ({ insert: async () => ({ error: null }) }),
  }),
}));

const { POST } = await import('../app/api/reader/stamp/route.js');

const TOKEN = 'test-reader-token';
let codes;
let readerId;

beforeEach(async () => {
  h.db = await freshDb({ seed: true });
  h.rpc = 0;
  codes = (await h.db.query(`select code from tokens where service = 'tour' order by code limit 2`)).rows.map((r) => r.code);
  readerId = (
    await one(
      h.db,
      `update readers set token_hash = public.sha256_hex($1) where id = (
         select r.id from readers r join checkpoints c on c.id = r.checkpoint_id join sites s on s.id = c.site_id
          where s.name = '현충사' and c.sort_order = 1) returning id`,
      [TOKEN],
    )
  ).id;
}, 60_000);

async function post(items) {
  const res = await POST(
    new Request('http://localhost/api/reader/stamp', {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ items }),
    }),
  );
  return { status: res.status, body: await res.json() };
}
// 리더 앱이 보내는 모양 그대로
const item = (code, extra = {}) => ({
  code, picc: null, cmac: null, chip_uid: null, tagged_at: new Date().toISOString(), client_event_id: randomUUID(), ...extra,
});
const visits = async () => Number((await one(h.db, 'select count(*) c from visits')).c);

describe('client_event_id 필수', () => {
  it('정상 리더 요청은 그대로 찍힌다', async () => {
    const r = await post([item(codes[0]), item(codes[1])]);
    expect(r.status).toBe(200);
    expect(r.body.results.map((x) => x.result)).toEqual(['STAMPED', 'STAMPED']);
    expect(await visits()).toBe(2);
  });

  it.each([
    ['없음', undefined],
    ['null', null],
    ['uuid 아님', 'abc'],
  ])('%s → 400, DB 까지 안 감', async (_, client_event_id) => {
    const r = await post([item(codes[0], { client_event_id })]);
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ ok: false, error: 'CLIENT_EVENT_ID_REQUIRED', results: [] });
    expect(h.rpc).toBe(0);
  });

  it('묶음 중 하나만 없어도 앞 항목까지 찍지 않고 거절', async () => {
    const r = await post([item(codes[0]), item(codes[1], { client_event_id: undefined })]);
    expect(r.status).toBe(400);
    expect(await visits()).toBe(0);
  });

  it('1분 120건을 채운 리더는 RATE_LIMITED, client_event_id 를 빼도 못 피한다', async () => {
    await h.db.query(
      `insert into private.stamp_events (reader_id, client_event_id, result)
       select $1, gen_random_uuid(), '{}'::jsonb from generate_series(1, 120)`,
      [readerId],
    );
    const r = await post([item(codes[0])]);
    expect(r.status).toBe(429);
    expect(r.body).toEqual({ ok: false, error: 'RATE_LIMITED', results: [] });
    expect((await post([item(codes[0], { client_event_id: undefined })])).status).toBe(400);
    expect(await visits()).toBe(0);
  });
});

describe('오프라인 큐가 1분 120건을 넘길 때', () => {
  it('처리된 데까지만 돌려주고, 남은 항목은 나중에 다시 보내면 찍힌다', async () => {
    await h.db.query(
      `insert into private.stamp_events (reader_id, client_event_id, result)
       select $1, gen_random_uuid(), '{}'::jsonb from generate_series(1, 119)`,
      [readerId],
    );
    const codes3 = (await h.db.query(`select code from tokens where service = 'tour' order by code limit 3`)).rows;
    let queue = codes3.map((r) => item(r.code));

    const first = await post(queue);
    expect(first.status).toBe(429);
    expect(first.body.results.map((x) => x.result)).toEqual(['STAMPED']);
    expect(h.rpc).toBe(2); // 걸린 뒤 항목은 시도하지 않음
    queue = queue.slice(first.body.results.length); // 리더 앱이 큐를 지우는 방식

    await h.db.query(`update private.stamp_events set created_at = now() - interval '2 minutes'`);
    const second = await post(queue);
    expect(second.status).toBe(200);
    expect(second.body.results.map((x) => x.result)).toEqual(['STAMPED', 'STAMPED']);
    expect(await visits()).toBe(3);
  });
});
