import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  // 서버 코드를 그대로 불러오기 위한 설정. server-only 는 Next 밖에서 import 하면 throw 함
  resolve: { alias: { '@': at('.').replace(/[\\/]$/, ''), 'server-only': at('./node_modules/server-only/empty.js') } },
  test: { include: ['tests/**/*.test.mjs'], testTimeout: 60_000, hookTimeout: 120_000 },
});
