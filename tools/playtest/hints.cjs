// Playtesting: a hint book, for when a tester is truly stuck, as a person would look one up.
//
//   TESTER=<tester> node tools/playtest/hints.cjs           the questions that fit where you are now
//   TESTER=<tester> node tools/playtest/hints.cjs <id>      the next clue to one of them (one at a time)
//
// Only the questions that fit how far the player has got are listed, so the list itself gives
// nothing away. Each answer comes one clue at a time, the first a nudge, the last the answer. Every
// clue given is written to playtests/<tester>/hints.jsonl, which is where the stuck points are read.
//
// The book is kept in hints.dat, encoded so that nobody reads it by accident. To change it:
//   node tools/playtest/hints.cjs --dump > hints.json     (edit it)     node tools/playtest/hints.cjs --load hints.json

const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 7777);
const TESTER = process.env.TESTER || 'tester';
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'playtests', TESTER);
const DAT = path.join(__dirname, 'hints.dat');
const LOG = path.join(OUT, 'hints.jsonl');

const book = () => JSON.parse(Buffer.from(fs.readFileSync(DAT, 'utf8'), 'base64').toString('utf8'));

const state = async () => {
  const js = `(() => { const s = window.game.shell.sim.state; return JSON.stringify({ quests: Object.fromEntries(Object.entries(s.flags).filter(([k]) => k.startsWith('quest:')).map(([k, v]) => [k.slice(6), v])), tick: s.tick, room: s.room }); })()`;
  const r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: JSON.stringify([{ eval: js }]) });
  return JSON.parse(JSON.parse(await r.text()).out[0]);
};
const fits = (h, quests) => h.when === 'always' || h.when.some(([q, stage]) => Number(quests[q] ?? 0) === stage);
const given = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

const main = async (args) => {
  if (args[0] === '--dump') return void console.log(JSON.stringify(book(), null, 2));
  if (args[0] === '--load') return void fs.writeFileSync(DAT, Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(args[1], 'utf8')))).toString('base64') + '\n');
  const s = await state();
  const open = book().filter((h) => fits(h, s.quests));
  const before = given();
  if (!args.length) {
    console.log('Questions that fit where you are:');
    for (const h of open) {
      const n = before.filter((g) => g.id === h.id).length;
      console.log(`  ${h.id.padEnd(10)} ${h.q}${n ? `  (${n} of ${h.clues.length} clues seen)` : ''}`);
    }
    console.log('\nnode tools/playtest/hints.cjs <id> gives the next clue to one.');
    return;
  }
  const h = open.find((x) => x.id === args[0]);
  if (!h) return void console.log(`No question "${args[0]}" fits where you are now. Run this with no arguments to see which do.`);
  const seen = before.filter((g) => g.id === h.id).map((g) => g.clue);
  const next = seen.length;
  for (let i = 0; i < Math.min(next, h.clues.length); i++) console.log(`(clue ${i + 1}) ${h.clues[i]}`);
  if (next >= h.clues.length) return void console.log('That is every clue there is for this one.');
  console.log(`clue ${next + 1} of ${h.clues.length}: ${h.clues[next]}`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), id: h.id, clue: next, tick: s.tick, room: s.room, quests: s.quests }) + '\n');
};

main(process.argv.slice(2)).catch((e) => {
  console.error(e && e.cause && e.cause.code === 'ECONNREFUSED' ? 'No browser is being served; the hint book needs the game open to know where you are.' : String((e && e.stack) || e));
  process.exit(1);
});
