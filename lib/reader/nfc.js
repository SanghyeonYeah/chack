import { KEYRING_CODE_RE } from '@/lib/keyring-code';

const PATH_RE = /\/k\/([A-Za-z0-9]{8})(?=[/?#]|$)/;

/** "https://주소/k/ABCD2345" → "ABCD2345" */
export function extractCode(text) {
  const m = text.match(PATH_RE);
  if (!m) return null;
  const code = m[1].toUpperCase();
  return KEYRING_CODE_RE.test(code) ? code : null;
}

// 424 칩(SUN) 이면 URL 에 ?picc=..&cmac=.. 가 탭마다 새로 붙음. 일반 칩은 둘 다 null
export function extractSun(text) {
  const p = text.match(/[?&](?:picc|picc_data)=([0-9A-Fa-f]{32})/);
  const m = text.match(/[?&](?:cmac|mac)=([0-9A-Fa-f]{16})/);
  return p && m ? { picc: p[1].toUpperCase(), cmac: m[1].toUpperCase() } : { picc: null, cmac: null };
}

// NDEF 에서 { code, picc, cmac } 꺼내기. 못 읽으면 code null -> UID 로 대체
export function readTagFromMessage(message) {
  const none = { code: null, picc: null, cmac: null };
  if (!message) return none;
  for (const rec of message.records) {
    if (!rec.data) continue;
    if (rec.recordType === 'url' || rec.recordType === 'absolute-url' || rec.recordType === 'text') {
      const text = new TextDecoder(rec.encoding ?? 'utf-8').decode(rec.data);
      const code = extractCode(text);
      if (code) return { code, ...extractSun(text) };
    }
  }
  return none;
}

export function readCodeFromMessage(message) {
  return readTagFromMessage(message).code;
}

/** "04:a1:..." 형태의 칩 UID를 대문자 16진수로 */
export function normalizeUid(serial) {
  if (!serial) return null;
  const hex = serial.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return hex.length >= 8 ? hex : null;
}
