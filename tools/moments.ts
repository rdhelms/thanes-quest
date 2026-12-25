// QA tool: a scripted moment, box by box: the picture that shows while each box is read, with its
// words beside it. What the words say and what the picture shows should agree in every row.
//
//   npm run moments -- out.png state.json "strike the flint"
//   npm run moments -- out.png state.json --flag gentle=true "give the coal to the woman"
//
// state.json is a saved game's state (STATES=<dir> npx vitest run tests/walkthrough.test.ts keeps
// one from each step of both stories). Lines are sent one after another; "wait:N" runs N ticks,
// "at:X,Y" stands the player somewhere, "in:ROOM,X,Y" walks them into a room. Only rows for boxes
// are drawn, and one more for how things are left.
//
//   npm run moments -- list
//
// lists every rule whose words are one text of more than a box while it changes the picture: the
// picture there shows how the rule leaves things from the first box on. Each is either true from its
// first words, or wants telling a step at a time (say, change, say: see Effect in types.ts).
import { readFileSync, writeFileSync } from 'node:fs';
import { drawText, wrap } from '../src/engine/font';
import { PALETTE, UI } from '../src/engine/palette';
import { Renderer, SW } from '../src/engine/render';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { frame, memory, png } from './shotlib';

const [out, from, ...lines] = process.argv.slice(2);
if (out === 'list') {
  list();
  process.exit(0);
}
const shell = new Shell(content, memory(), true, behaviours);
shell.sim.adopt(JSON.parse(readFileSync(from, 'utf8')));
shell.modals = [];
shell.tick();
const renderer = new Renderer();
renderer.panel = true;

const PIC = 176;
const S = 2;
const TW = 300;
const rows: { rgb: Uint8Array; text: string }[] = [];
const shoot = (text: string): void => void rows.push({ rgb: frame(shell, renderer).slice(0, SW * PIC * 3), text });
const read = (): void => {
  for (let n = 0; shell.modal && n < 60; n++) {
    const m = shell.modal;
    shell.tick();
    shoot(m.k === 'msg' ? (m.who ? `${m.who}:\n` : '') + m.text : m.k === 'page' ? [m.title, ...m.lines].join('\n') : m.k === 'list' ? `[${m.title}] ${m.items.join(' / ')}` : m.k);
    if (m.k === 'list') shell.keyDown('Escape'), shell.modals.includes(m) && shell.keyDown('Enter');
    else shell.keyDown('Enter');
  }
};
read();
rows.length = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const [verb, rest = ''] = line.split(/:(.*)/);
  if (line === '--flag') {
    const [k, v] = lines[++i].split('=');
    shell.sim.state.flags[k] = v === 'true' ? true : v === 'false' ? false : isNaN(Number(v)) ? v : Number(v);
    continue;
  }
  if (verb === 'wait') for (let n = 0; n < Number(rest); n++) shell.tick(), read();
  else if (verb === 'at') [shell.sim.p.x, shell.sim.p.y] = rest.split(',').map(Number);
  else if (verb === 'in') {
    const [room, x, y] = rest.split(',');
    shell.sim.enterRoom(room, Number(x ?? 160), Number(y ?? 150), 'up');
    shell.tick();
  } else {
    shell.submit(line);
    // The walk a line may ask for, and then its answer.
    for (let n = 0; n < 400 && !shell.modal; n++) shell.tick();
  }
  read();
}
shell.tick();
shell.tick();
shoot('(how it is left)');

const W = (SW + TW) * S;
const H = rows.length * PIC * S;
const rgb = new Uint8Array(W * H * 3).fill(255);
const page = new Uint8Array(TW * PIC);
rows.forEach((r, k) => {
  page.fill(UI.white);
  wrap(r.text, 36).slice(0, 19).forEach((l, j) => drawText(page, TW, 6, 4 + j * 9, l, UI.black));
  for (let y = 0; y < PIC * S; y++)
    for (let x = 0; x < W; x++) {
      const sx = Math.floor(x / S);
      const sy = Math.floor(y / S);
      const at = ((k * PIC * S + y) * W + x) * 3;
      const c = sx < SW ? r.rgb.subarray((sy * SW + sx) * 3) : PALETTE[page[sy * TW + sx - SW]];
      for (let j = 0; j < 3; j++) rgb[at + j] = c[j];
    }
});
writeFileSync(out, png(W, H, rgb));
console.log(`${rows.length} rows`);

function list(): void {
  type Any = Record<string, unknown>;
  // Everything a picture depends on: the flags its scenes, people and foes ask after.
  const asked = (x: unknown, out = new Set<string>()): Set<string> => {
    if (Array.isArray(x)) for (const y of x) asked(y, out);
    else if (x && typeof x === 'object') {
      if (typeof (x as Any).flag === 'string') out.add((x as Any).flag as string);
      for (const v of Object.values(x)) asked(v, out);
    }
    return out;
  };
  const drawn = asked(Object.values(content.rooms).map((r) => [r.scene.when, r.npcs, r.spawns]));
  const quiet = new Set(['study', 'home', 'mark', 'practise', 'rest', 'emberReady', 'until', 'rumour', 'haunt', 'tonic', 'attune', 'bountyPay', 'bountyOffer']);
  const changes = (e: Any): string => {
    for (const k of ['goto', 'hide', 'show', 'spawn', 'place', 'muster']) if (k in e) return `${k} ${String(e[k])}`;
    if ('run' in e && !quiet.has(String(e.run))) return `run ${String(e.run)}`;
    return 'set' in e && drawn.has(String(e.set)) ? `set ${String(e.set)}` : '';
  };
  const seen = new Set<unknown>();
  let n = 0;
  const visit = (x: unknown, where: string): void => {
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    const r = x as Any;
    if (Array.isArray(r.do)) {
      const says = [r.say, ...(r.do as Any[]).map((e) => e.say ?? e.win)].filter((t): t is string => typeof t === 'string' && !!t);
      const does = (r.do as Any[]).map(changes).filter(Boolean);
      if (says.length === 1 && does.length && wrap(says[0], 32).length > 13) {
        n++;
        console.log(`${where}  [${does.join(', ')}]\n  ${says[0].slice(0, 300).replace(/\n+/g, ' / ')}`);
      }
    }
    for (const [k, v] of Object.entries(x)) visit(v, where.length > 60 ? where : `${where}.${k}`);
  };
  for (const [id, r] of Object.entries(content.rooms)) visit(r.rules, id);
  visit({ rules: content.rules, chars: content.chars, items: content.items, enemies: content.enemies, frontier: content.frontier }, '');
  console.log(`${n} to look at`);
}
