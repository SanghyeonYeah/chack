import { supabaseAdmin } from '@/lib/supabase/admin';
import { bearer, json, uuidOrNull } from '@/lib/server/http';
import { KEYRING_CODE_RE } from '@/lib/keyring-code';
import { hashUid } from '@/lib/server/chip';
import { verifySun } from '@/lib/server/sun';

export const runtime = 'nodejs';
export const preferredRegion = 'icn1'; // 1.5초 안에 끝내야 됨
export const dynamic = 'force-dynamic';

const HEX = (n) => new RegExp(`^[0-9A-Fa-f]{${n}}$`);
const PICC_RE = HEX(32);
const CMAC_RE = HEX(16);

function parseItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const up = (v) => (typeof v === 'string' ? v.trim().toUpperCase() : '');
  const code = KEYRING_CODE_RE.test(up(raw.code)) ? up(raw.code) : null;
  const picc = PICC_RE.test(up(raw.picc)) ? up(raw.picc) : null;
  const cmac = CMAC_RE.test(up(raw.cmac)) ? up(raw.cmac) : null;
  const tagged =
    typeof raw.tagged_at === 'string' && !Number.isNaN(Date.parse(raw.tagged_at))
      ? new Date(raw.tagged_at).toISOString()
      : null;
  const item = {
    code,
    picc: picc && cmac ? picc : null,
    cmac: picc && cmac ? cmac : null,
    chip_uid: typeof raw.chip_uid === 'string' ? raw.chip_uid : null,
    tagged_at: tagged,
    client_event_id: uuidOrNull(raw.client_event_id),
  };
  if (!item.code && !item.picc && !item.chip_uid) return null;
  return item;
}

// 로그 실패해도 도장은 찍힌 걸로. UID 원문은 로그에도 안 남김
async function log(sb, readerId, item, uidHash, result, error) {
  const { error: e } = await sb.from('stamp_logs').insert({
    reader_id: readerId,
    code: item.code,
    chip_uid_hash: uidHash,
    client_event_id: item.client_event_id,
    tagged_at: item.tagged_at,
    result,
    error,
  });
  if (e) console.error('[stamp_logs]', e.message);
}

// Bearer <리더 토큰>
// items 최대 50 (오프라인 큐). 항목: code, picc+cmac(SUN), chip_uid, tagged_at, client_event_id(필수, uuid)
// 판정은 record_stamp() 가 다 함. 여기선 SUN 검증 + UID 해시만
export async function POST(req) {
  const token = bearer(req);
  if (!token || token.length > 200) return json({ ok: false, error: 'READER_INVALID', results: [] }, 401);

  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0 || items.length > 50) return json({ ok: false, error: 'BAD_REQUEST', results: [] }, 400);
  // 멱등 처리와 1분 120건 제한이 client_event_id 로 셈. 없으면 제한을 피해 감
  // 하나라도 없으면 찍기 전에 전부 거절 (반만 찍고 400 이면 리더가 어디까지 됐는지 모름)
  if (items.some((it) => !uuidOrNull(it?.client_event_id))) {
    return json({ ok: false, error: 'CLIENT_EVENT_ID_REQUIRED', results: [] }, 400);
  }

  const sb = supabaseAdmin();
  const results = [];
  // 로그는 모아서 마지막에 기다림
  // 안 기다리면 반은 증발함. 겪어봄
  const logs = [];
  const flush = () => Promise.allSettled(logs);
  // 병렬로 바꾸지 마. 완주 두 번 남 + SUN 카운터 순서 꼬임
  for (const raw of items) {
    const item = parseItem(raw);
    if (!item) {
      results.push({ result: 'UNREADABLE' });
      continue;
    }

    let uidHash = null;
    let sunCtr = null;
    if (item.picc) {
      const sun = verifySun({ picc: item.picc, cmac: item.cmac });
      if (!sun) {
        // 위조/깨진 태그. DB 까지 안 감 (리더 확인 전이라 DB 로그도 안 씀. 아무나 로그 테이블 채우면 곤란)
        console.warn('[stamp] TAG_INVALID', item.code);
        results.push({ result: 'TAG_INVALID' });
        continue;
      }
      uidHash = hashUid(sun.uid);
      sunCtr = sun.ctr;
      if (!uidHash) {
        logs.push(log(sb, null, item, null, 'SERVER_ERROR', 'CHIP_UID_KEY'));
        await flush();
        return json({ ok: false, error: 'SERVER_ERROR', results }, 500);
      }
    } else if (item.chip_uid) {
      uidHash = hashUid(item.chip_uid);
    }

    const { data, error } = await sb.rpc('record_stamp', {
      p_reader_token: token,
      p_code: item.code,
      p_chip_uid_hash: uidHash,
      p_tagged_at: item.tagged_at,
      p_sun_ctr: sunCtr,
      p_client_event_id: item.client_event_id,
    });
    if (error) {
      console.error('[record_stamp]', error);
      logs.push(log(sb, null, item, uidHash, 'SERVER_ERROR', error.message));
      await flush();
      // 처리된 데까지만 돌려줌
      return json({ ok: false, error: 'SERVER_ERROR', results }, 500);
    }
    if (!data.repeated) logs.push(log(sb, data.reader_id ?? null, item, uidHash, data.result, null));
    if (data.result === 'READER_INVALID' || data.result === 'READER_INACTIVE') {
      await flush();
      return json({ ok: false, error: data.result, results }, 401);
    }
    if (data.result === 'RATE_LIMITED') {
      // 여기서 멈추고 처리된 데까지만. results 에 넣으면 리더가 처리된 줄 알고 큐에서 지움 -> 도장 유실
      // 건너뛰고 계속해도 안 됨. 뒤 항목이 먼저 찍히면 SUN 카운터 순서 꼬임
      await flush();
      return json({ ok: false, error: 'RATE_LIMITED', results }, 429);
    }
    // reader_id 는 리더한테 돌려줄 필요 없음
    const { reader_id: _r, repeated: _p, ...out } = data;
    results.push(out);
  }
  await flush();
  return json({ ok: true, results });
}
