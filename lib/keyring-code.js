// 키링 코드 형식 체크 (발급은 DB)
export const KEYRING_CODE_LENGTH = 8;
export const KEYRING_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const KEYRING_CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/;

// 'abcd-2345' 같은 입력 정리
export function normalizeKeyringCode(input) {
  return String(input ?? '').replace(/[\s-]/g, '').toUpperCase();
}

export function isKeyringCodeFormat(code) {
  return KEYRING_CODE_RE.test(code);
}
