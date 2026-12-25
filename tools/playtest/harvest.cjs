// Gathers what the blind testers did into recordings the game can be played back from, for the
// corpus check (tools/corpus.ts): every line any of them typed, where they stood when they typed it,
// and the saved games their browsers held along the way.
//
//   git fetch origin '+refs/heads/claude/playtest-*:refs/remotes/origin/claude/playtest-*'
//   node tools/playtest/harvest.cjs                 every tester's branch, into tests/corpus/
//   node tools/playtest/harvest.cjs teen-4          ...or only these
//
// A tester's folder keeps `telemetry.jsonl` (what was done, a run at a time, and where that left them)
// and `browser-saves.json` (the saves, pushed every few minutes, so that git has the whole row of them).
// A recording is JSON squeezed with brotli:
//
//   { tester, saves: [state, ...], runs: [[at, save, cmds, place, was], ...] }
//
// `save` is the save to begin the run from (the last one before it on the same way through the story, or
// -1 to go on from the run before), `place` is where the player stood as it began, and `was` is what the
// tester was shown. Runs that neither type, choose nor answer anything are left out.

const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'tests', 'corpus');
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const PREFIX = 'origin/claude/playtest-';
const LENDERS = ['adventurer', 'adventurer-2', 'adventurer-3'];

const testers = process.argv.slice(2).length ? process.argv.slice(2) : git('branch', '-r', '--format=%(refname:short)').split('\n').filter((b) => b.startsWith(PREFIX)).map((b) => b.slice(PREFIX.length)).sort();

/** Every saved game the tester's browser ever held, oldest first, each once. */
function savesOf(name) {
  const file = `playtests/${name}/browser-saves.json`;
  const out = [];
  const seen = new Set();
  for (const hash of git('log', '--reverse', '--format=%H', PREFIX + name, '--', file).split('\n').filter(Boolean)) {
    let kept;
    try { kept = JSON.parse(git('show', `${hash}:${file}`)); } catch { continue; }
    for (const [k, v] of Object.entries(kept)) {
      if (!k.includes(':save:') || seen.has(v)) continue;
      seen.add(v);
      try { out.push(JSON.parse(v)); } catch { /* cut short: the next one will do */ }
    }
  }
  return out;
}

const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

for (const name of testers) {
  const rows = git('show', `${PREFIX}${name}:playtests/${name}/telemetry.jsonl`).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const saves = savesOf(name).filter((s) => s.state && s.state.player);
  const own = saves.length;
  // The first testers' folders kept no saves until late: what came before is played from another tester's, at the same point.
  if (!rows.some((r) => r.scored)) for (const other of LENDERS) saves.push(...savesOf(other).filter((s) => s.state && s.state.player));
  const quests = saves.map((s) => Object.fromEntries(Object.entries(s.state.flags).filter(([k]) => k.startsWith('quest:')).map(([k, v]) => [k.slice(6), v])));
  const scored = saves.map((s) => new Set(s.state.scored));
  const used = new Map();
  const runs = [];
  let on = -1;
  rows.forEach((r, i) => {
    const typed = r.cmds.some((c) => !c.startsWith(':') || c.startsWith(':type '));
    if (!typed && !r.cmds.some((c) => /^:(button|enter|key (Enter|Escape|\d))/.test(c))) return;
    const from = rows[i - 1] ?? r;
    if (from.room === undefined || r.room === undefined) return;
    // The save that knows most of what had been done by then and nothing that had not.
    let best = -1, bestAt = -Infinity;
    saves.forEach((s, n) => {
      if (n < own && s.state.tick > from.tick + 40) return;
      const extra = from.scored ? [...scored[n]].filter((x) => !from.scored.includes(x)).length : Math.max(0, s.state.score - from.score) / 4;
      const tick = n < own ? s.state.tick : from.tick - 6000 - Math.abs(s.state.score - from.score) * 50;
      const at = tick - extra * 20000 - (same(quests[n], from.quests ?? {}) ? 0 : 3000);
      if (at > bestAt) [best, bestAt] = [n, at];
    });
    const fresh = best !== on ? best : -1;
    on = best;
    if (fresh >= 0 && !used.has(fresh)) used.set(fresh, used.size);
    runs.push([i, fresh < 0 ? -1 : used.get(fresh), r.cmds, { room: from.room, x: from.x, y: from.y, tick: from.tick, hp: from.hp, gold: from.silver, weapon: from.weapon, quests: from.quests }, (r.screen ?? []).map((t) => t.slice(0, 400))]);
  });
  // A run begun from no save of the present story has nothing to stand on until the first there is.
  const rec = { tester: name, saves: [...used.keys()].map((n) => saves[n].state), runs };
  const lines = runs.reduce((n, r) => n + r[2].filter((c) => !c.startsWith(':') || c.startsWith(':type ')).length, 0);
  if (!lines) { console.log(`${name}: typed nothing`); continue; }
  const json = Buffer.from(JSON.stringify(rec));
  const packed = zlib.brotliCompressSync(json, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: json.length } });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `${name}.json.br`), packed);
  console.log(`${name}: ${lines} lines typed in ${runs.length} runs, ${rec.saves.length} saves, ${(packed.length / 1024).toFixed(0)} KB`);
}
