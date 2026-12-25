// Every test has the whole of the game, the part the page fetches last included (tests/whole.ts).
// Tests are the files under tests/. Working copies made for helpers during a session (under
// .claude/) hold copies of them, and are not this repository's to run.
// Cloudflare's build machine is slower than a desk: some tests that take four seconds here went
// past vitest's default of five there, and a failed test stops the deploy.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { setupFiles: ['tests/whole.ts'], testTimeout: 90000, include: ['tests/**/*.test.ts'], exclude: ['**/node_modules/**', '**/.claude/**', '**/dist/**'] },
});
