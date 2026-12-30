// Source maps are published beside the build, so that crash reports (src/stats.ts) show the game's
// own code rather than the minified bundle. The source is public anyway; a browser only fetches a
// map when its developer tools are open.
//
// The commit a build is made from goes into it, so that a crash report or a player's feedback says
// which version of the game it came from. Cloudflare's builds name it; elsewhere git is asked.
//
// Beside each script goes a copy of it squeezed as small as it will go, for worker/ to send, and the
// build says what each part of the game weighs against what it may (tools/budget.ts).
//
// The game comes in parts (src/parts.ts). A part is whatever is reached only through an `import()`;
// the engine is kept to a file of its own, since every part has a use for some of it.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import { weigh } from './tools/budget';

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
    const files = Object.keys(bundle).filter((f) => f.endsWith('.js')).map((name) => {
      const small = brotliCompressSync(readFileSync(join(dir!, name)));
      writeFileSync(join(dir!, `${name}.br`), small);
      return { name, bytes: small.length };
    });
    const page = brotliCompressSync(readFileSync(join(dir!, 'index.html')), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length;
    console.log(`\nAs sent, in KB:\n${weigh(files, page).map((p) => `  ${p.part.padEnd(16)} ${p.kb.toFixed(1).padStart(7)} of ${p.most}${p.kb > p.most ? '   OVER ITS BUDGET (tools/budget.ts)' : ''}`).join('\n')}\n`);
  },
};

export default defineConfig({ plugins: [squeeze], build: { sourcemap: true, chunkSizeWarningLimit: 2000, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'engine', test: /src\/engine\/(?!under|crypt|mouth|letfall|deep|tune|country|raise|face|tower|far|depths|stores|yearly|greatart|greatuse|greatbeasts|dragon|outposts|fort|postart|jobs|jobart|passes|native|moved|atlas|sense|again|odd|rounds|trader|hound)/ }] } } } }, define: { 'import.meta.env.VITE_COMMIT': JSON.stringify(commit()) } });
