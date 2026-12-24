// Source maps are published beside the build, so that crash reports (src/stats.ts) show the game's
// own code rather than the minified bundle. The source is public anyway; a browser only fetches a
// map when its developer tools are open.
//
// The commit a build is made from goes into it, so that a crash report or a player's feedback says
// which version of the game it came from. Cloudflare's builds name it; elsewhere git is asked.
//
// Beside each script goes a copy of it squeezed as small as it will go, for worker/ to send.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';

const commit = (): string => {
  const named = process.env.WORKERS_CI_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA;
  if (named) return named.slice(0, 12);
  try {
    return execSync('git rev-parse --short=12 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
};

const squeeze: Plugin = {
  name: 'squeeze',
  apply: 'build',
  writeBundle({ dir }, bundle) {
    for (const f of Object.keys(bundle)) if (f.endsWith('.js')) writeFileSync(join(dir!, `${f}.br`), brotliCompressSync(readFileSync(join(dir!, f))));
  },
};

export default defineConfig({ plugins: [squeeze], build: { sourcemap: true }, define: { 'import.meta.env.VITE_COMMIT': JSON.stringify(commit()) } });
