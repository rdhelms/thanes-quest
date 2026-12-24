// Playtesting: the game as a player meets it, and nothing more.
//
// tools/browser.cjs drives a real browser and prints what the game knows (where the player is,
// who is about, what can be tried). A play tester must not be told any of that. This client of
// the same kept-open browser gives back only what is on the screen: a screenshot, the words in
// any message box or menu, and the labels of the buttons on the page. The game's own state is
// read only to know when to stop the world and look (a box came up, a blow landed, a walk ended),
// and it is written, unseen by the tester, to a telemetry file for whoever reads the playtest later.
//
//   npm run dev -- --port 5173 --strictPort &
//   VIEW=1280x800 PROFILE=<tester> node tools/browser.cjs serve &
//   TESTER=<tester> node tools/playtest/play.cjs ":look"
//   TESTER=<tester> node tools/playtest/play.cjs "talk to the woman" ":enter" ":enter"
//
// Each argument is one thing a player does, in order. Anything without a colon is typed on the
// keyboard and sent with Enter, exactly as a person would type it, whatever is on the screen.
//
//   :look                  do nothing; just look (a screenshot)
//   :enter                 press Enter (answers a message box, picks the highlighted menu row)
//   :key <Key> [times]     press a key: Escape, Tab, ArrowUp, Space, F1, 1 ... (names as Playwright has them)
//   :hold <Key> <ms>       hold a key down, e.g. ":hold ArrowRight 800" walks, ":hold Shift 500" guards
//   :hold <Key>+<Key> <ms> hold two at once, e.g. ":hold Shift+ArrowLeft 400" turns to guard the left
//   :click <x> <y>         click the mouse at that point of the screenshot
//   :tap <x> <y>           tap that point of the screenshot (phone layout)
//   :press <x> <y> <ms>    keep a finger on that point (phone layout: the walking pad, Guard)
//   :button <words>        tap or click the page button whose label holds these words
//   :type <text>           type without pressing Enter
//   :wait <ms>             let the world run (it stops early if something needs your attention)
//   :shot                  take a screenshot now as well as at the end
//   :keep <name>           copy the last screenshot into your playtest folder as <name>.png
//   :reload                reload the page, as a person pressing F5 would
//   :view <W>x<H>          resize the window
//   :resume                after a new container: put back the saves kept in your folder, and reload
//
// Nothing is lost if the session stops without warning. Every run copies the game's saves out of
// the browser into playtests/<tester>/browser-saves.json, and every few minutes the tester's folder
// is committed and pushed in the background (AUTOSYNC=0 turns that off).
//
// A run stops short if the player dies or something new comes at them, as a person would.
//
// The world runs in real time only while a command is being carried out, and for a short while
// after it (until a walk ends, a box comes up, a blow lands, or something starts to attack),
// then pauses while you think, as the game itself does when its window loses focus.

const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 7777);
const TESTER = process.env.TESTER || 'tester';
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'playtests', TESTER);
const SHOTS = path.join(ROOT, 'node_modules', '.cache', 'thanes-quest', 'playtest', TESTER);
const TELEMETRY = path.join(OUT, 'telemetry.jsonl');
const SETTLE = Number(process.env.SETTLE || 6000); // longest the world runs after a command, unprompted
const SAVES = path.join(OUT, 'browser-saves.json');
const SYNC_EVERY = 3 * 60 * 1000;
const SYNC_MARK = path.join(SHOTS, '.last-sync');

/** The game's saves and settings, copied out of the browser, so that a new container can carry on. */
const keepSaves = async () => {
  const j = await evalJs(`JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('thanes-quest:')).map((k) => [k, localStorage.getItem(k)])))`);
  if (j && j !== '{}') fs.writeFileSync(SAVES, j + '\n');
};
/** Commit and push the tester's folder, now and then, in the background: a stopped session loses nothing. */
const sync = () => {
  if (process.env.AUTOSYNC === '0') return;
  let last = 0;
  try { last = fs.statSync(SYNC_MARK).mtimeMs; } catch {}
  if (Date.now() - last < SYNC_EVERY) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(SYNC_MARK, '');
  const msg = `Playtest: ${TESTER}, as it went\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  const dir = path.relative(ROOT, OUT);
  const sh = `git add -- '${dir}' && (git diff --cached --quiet || git commit -q -m "$MSG") ; for i in 1 2 3 4; do git push -q -u origin HEAD && exit 0; sleep $((i * 5)); done`;
  const child = require('child_process').spawn('sh', ['-c', sh], { cwd: ROOT, detached: true, stdio: 'ignore', env: { ...process.env, MSG: msg } });
  child.unref();
};

const post = async (acts) => {
  const r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: JSON.stringify(acts) });
  const t = await r.text();
  if (!r.ok) throw new Error(t);
  const j = JSON.parse(t);
  const errors = j.logs.filter((l) => /\[(error|pageerror)\]/.test(l));
  for (const l of errors) console.log('THE PAGE REPORTED AN ERROR: ' + l);
  return j.out;
};
const evalJs = async (js) => (await post([{ eval: js }]))[0];

// What the harness looks at to decide when to stop the world. Never shown to the tester.
const PEEK = `(() => {
  const g = window.game; if (!g) return 'null';
  const sh = g.shell, s = sh.sim.state, p = s.player, r = s.rooms[s.room];
  const prey = (a) => (g.content.enemies[a.ref] || {}).ai === 'prey';
  const foes = (r ? r.actors : []).filter((a) => a.kind === 'enemy' && a.act !== 'dead' && a.hp > 0 && !prey(a));
  const near = foes.map((a) => ({ d: Math.hypot(a.x - p.x, (a.y - p.y) * 2), wind: a.ai && a.ai.wind > 0 }));
  const m = sh.modal;
  return JSON.stringify({
    modal: m ? m.k : null, any: !!(m && m.any), busy: sh.busy, walking: !!sh.heading,
    hp: p.hp, dead: !!p.dead, room: s.room, foes: foes.length,
    windup: near.some((e) => e.wind && e.d < 60), close: near.some((e) => e.d < 110),
  });
})()`;
// The words on the screen in any box or menu: the same words the picture shows, so nothing is misread.
const SCREEN = `(() => {
  const g = window.game; if (!g) return '';
  const m = g.shell.modal; if (!m) return '';
  if (m.k === 'msg') return (m.who ? m.who + ': ' : '') + m.text + (m.more ? '  [more]' : '');
  if (m.k === 'page') return '== ' + m.title + ' ==\\n' + m.lines.join('\\n');
  if (m.k === 'list') return 'MENU: ' + m.title + '\\n' + m.items.map((t, n) => (n === m.sel ? '  > ' : '    ') + t).join('\\n');
  return '';
})()`;
// The page's own buttons that can be seen.
const BUTTONS = `(() => Array.from(document.querySelectorAll('button, #offers > *, #chips > *')).filter((b) => {
  const r = b.getBoundingClientRect(); const st = getComputedStyle(b);
  return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && b.innerText.trim();
}).map((b) => b.innerText.trim().replace(/\\s+/g, ' ')).filter((t, i, a) => a.indexOf(t) === i).join(' | '))()`;
// For the telemetry file only: where the player really is and how the stories stand.
const TELL = `(() => {
  const g = window.game; if (!g) return 'null';
  const s = g.shell.sim.state, p = s.player;
  const quests = Object.fromEntries(Object.entries(s.flags).filter(([k]) => k.startsWith('quest:')).map(([k, v]) => [k.slice(6), v]));
  return JSON.stringify({ tick: s.tick, room: s.room, x: Math.round(p.x), y: Math.round(p.y), hp: Math.round(p.hp), maxHp: p.maxHp,
    level: p.level, silver: p.gold, score: s.score, scored: s.scored, dead: !!p.dead, weapon: p.weapon || null, quests, won: !!s.won });
})()`;

const PAUSE = `(() => { const g = window.game; if (!g) return 1; const m = g.shell.modal; if (!(m && m.k === 'msg' && m.any) && !g.shell.sim.state.player.dead) window.dispatchEvent(new Event('blur')); return 1; })()`;
/** The game was paused (by this tool) between commands: take the pause box away without it counting. */
const unpause = async () => {
  const s = JSON.parse(await evalJs(PEEK));
  if (s && s.modal === 'msg' && s.any) {
    const [isPause] = await post([{ eval: `(() => { const m = window.game.shell.modal; return m && m.text === window.game.shell.sim.text('paused'); })()` }]);
    if (isPause) await post([{ press: 'Enter' }, { wait: 30 }]);
  }
};

/** Let the world run until something wants the player's eyes, or `cap` ms pass. Says why it stopped. */
const runWorld = async (cap, min = 250) => {
  const t0 = Date.now();
  let first = null;
  while (Date.now() - t0 < cap) {
    await post([{ wait: 100 }]);
    const s = JSON.parse(await evalJs(PEEK));
    if (!s) return '';
    if (!first) first = s;
    if (s.dead) return 'you died';
    if (s.modal) return '';
    if (s.hp < first.hp - 0.5) return 'you were hurt';
    if (s.windup) return 'something is about to strike';
    if (s.foes > first.foes) return 'something has come';
    if (s.room !== first.room && Date.now() - t0 > 600) return '';
    if (Date.now() - t0 >= min && !s.busy && !s.walking && !s.close) return '';
  }
  return '';
};

// How long a person would have been playing: the time the world ran, a few seconds to see and do
// each thing, and the time to read the words that came up (at 240 words a minute).
const CLOCK = path.join(OUT, 'clock.json');
const STARTED = Date.now();
const clock = (tell, cmds, said) => {
  const c = fs.existsSync(CLOCK) ? JSON.parse(fs.readFileSync(CLOCK, 'utf8')) : { seconds: 0, tick: 0 };
  const tick = tell ? tell.tick : c.tick;
  // The world's own count leaps where nobody sat and waited: a night slept through, a long walk
  // home, a game taken up again from a save after a reload. So no more of it is counted than
  // there was real time for since this command began.
  c.seconds += Math.min(Math.max(0, tick - c.tick) / 20, (Date.now() - STARTED) / 1000);
  c.tick = tick;
  for (const x of cmds) c.seconds += x.startsWith(':') ? 3 : 3 + x.length / 4;
  c.seconds += said.join(' ').split(/\s+/).filter(Boolean).length / 4;
  fs.writeFileSync(CLOCK, JSON.stringify(c));
  return c.seconds;
};

let shotN = 0;
const nextShot = () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const n = fs.readdirSync(SHOTS).filter((f) => f.endsWith('.png')).length + 1 + shotN++;
  return path.join(SHOTS, String(n).padStart(5, '0') + '.png');
};
let lastShot = null;
const screenshot = async () => { lastShot = (await post([{ shotTo: nextShot() }]))[0]; return lastShot; };

const keyName = (k) => ({ enter: 'Enter', esc: 'Escape', escape: 'Escape', tab: 'Tab', space: 'Space', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shift: 'Shift', ctrl: 'Control', control: 'Control' }[k.toLowerCase()] || k);

const main = async (cmds) => {
  fs.mkdirSync(OUT, { recursive: true });
  await unpause();
  const said = [];
  let stopped = '';
  const showText = async () => {
    const t = await evalJs(SCREEN);
    if (t && said[said.length - 1] !== t) { said.push(t); console.log(t); }
  };
  for (let ci = 0; ci < cmds.length; ci++) {
    const c = cmds[ci];
    console.log(`\n> ${c}`);
    stopped = '';
    const [op, ...a] = c.startsWith(':') ? c.slice(1).split(' ') : ['say'];
    if (op === 'say') { await post([{ type: c }]); stopped = await runWorld(SETTLE); }
    else if (op === 'look') { /* nothing: a screenshot follows */ }
    else if (op === 'enter') { await post([{ press: 'Enter' }]); stopped = await runWorld(SETTLE); }
    else if (op === 'key') { await post([{ press: keyName(a[0]), times: Number(a[1] ?? 1), gap: 80 }]); stopped = await runWorld(SETTLE); }
    else if (op === 'hold') {
      const keys = a[0].split('+').map(keyName);
      const ms = Number(a[1] ?? 400);
      await post([...keys.map((k) => ({ down: k })), { wait: ms }, ...keys.slice().reverse().map((k) => ({ up: k }))]);
      stopped = await runWorld(SETTLE, 0);
    }
    else if (op === 'click') { await post([{ click: [Number(a[0]), Number(a[1])] }]); stopped = await runWorld(SETTLE); }
    else if (op === 'tap') { await post([{ tap: [Number(a[0]), Number(a[1])] }]); stopped = await runWorld(SETTLE); }
    else if (op === 'press') { await post([{ touchHold: [Number(a[0]), Number(a[1]), Number(a[2] ?? 500)] }]); stopped = await runWorld(SETTLE, 0); }
    else if (op === 'button') {
      // A real click or tap at the middle of the button, as a person would.
      const words = a.join(' ').toLowerCase();
      const [at] = await post([{ eval: `(() => { const b = Array.from(document.querySelectorAll('button, #offers > *, #chips > *')).find((e) => e.innerText.toLowerCase().replace(/\\s+/g, ' ').includes(${JSON.stringify(words)}) && e.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), navigator.maxTouchPoints > 0]; })()` }]);
      if (!at) { console.log(`(no button on the page says "${words}")`); continue; }
      await post([at[2] ? { tap: [at[0], at[1]] } : { click: [at[0], at[1]] }]);
      stopped = await runWorld(SETTLE);
    }
    else if (op === 'type') { await post([{ type: a.join(' '), noEnter: true }]); }
    else if (op === 'wait') { stopped = await runWorld(Number(a[0] ?? 1000), Number(a[0] ?? 1000)); }
    else if (op === 'shot') { console.log('SCREENSHOT ' + (await screenshot())); }
    else if (op === 'keep') {
      if (!lastShot) await screenshot();
      fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
      const to = path.join(OUT, 'shots', (a.join('-') || path.basename(lastShot, '.png')).replace(/[^\w.-]+/g, '-') + '.png');
      fs.copyFileSync(lastShot, to);
      console.log('kept ' + path.relative(ROOT, to));
      continue;
    }
    else if (op === 'resume') {
      if (!fs.existsSync(SAVES)) { console.log('(no saves kept in your folder yet)'); continue; }
      const kept = JSON.parse(fs.readFileSync(SAVES, 'utf8'));
      await post([{ eval: `(() => { const k = ${JSON.stringify(kept)}; for (const [a, b] of Object.entries(k)) localStorage.setItem(a, b); return 1; })()` }, { goto: process.env.GAME || 'http://localhost:5173/' }, { wait: 1500 }]);
      console.log('(your saves are back in the browser; the page has been reloaded)');
    }
    else if (op === 'reload') { await post([{ goto: process.env.GAME || 'http://localhost:5173/' }, { wait: 1500 }]); }
    else if (op === 'view') { const [w, h] = a[0].split('x').map(Number); await post([{ viewport: { width: w, height: h } }, { wait: 400 }]); }
    else { console.log(`(no such command: ${op})`); continue; }
    await showText();
    if (stopped) console.log(`(${stopped})`);
    // A person who dies, or sees something new come at them, stops what they meant to do next.
    const rest = cmds.length - ci - 1;
    if (rest && (stopped === 'you died' || stopped === 'something has come')) {
      console.log(`(${stopped}: the ${rest} command${rest > 1 ? 's' : ''} after this one ${rest > 1 ? 'were' : 'was'} not carried out)`);
      break;
    }
  }
  const shot = await screenshot();
  const buttons = await evalJs(BUTTONS);
  await showText();
  console.log('\nSCREENSHOT ' + shot);
  if (buttons) console.log('BUTTONS ON THE PAGE: ' + buttons);
  const tell = await evalJs(TELL);
  const played = clock(JSON.parse(tell), cmds, said);
  console.log(`(about ${Math.floor(played / 3600)} h ${String(Math.floor(played / 60) % 60).padStart(2, '0')} min played so far, as a person plays)`);
  fs.appendFileSync(TELEMETRY, JSON.stringify({ at: new Date().toISOString(), cmds, ...(JSON.parse(tell) || {}), played: Math.round(played), stopped: stopped || undefined, screen: said, shot: path.basename(shot) }) + '\n');
  await keepSaves();
  await evalJs(PAUSE);
  sync();
};

main(process.argv.slice(2)).catch((e) => {
  console.error(e && e.cause && e.cause.code === 'ECONNREFUSED' ? 'No browser is being served. Start one with: VIEW=1280x800 PROFILE=' + TESTER + ' node tools/browser.cjs serve &' : String((e && e.stack) || e));
  process.exit(1);
});
