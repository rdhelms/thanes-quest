// QA tool: can somebody who only taps, and would sooner not fight, always go on? It stands in every
// kind of place there is and uses nothing but the buttons under the picture (Shell.suggest).
//
//   npm run qa -- stuck       (VERBOSE=1 shows what each place was got through by)
//
//   waits      what is there only at some hour, or under some sky, can be waited for by a button
//   costs      a button that uses up something carried, or silver, says so on it
//   menus      ...and so does a row of somebody's menu
//   spent      a button that has given all it had to give is gone, and does not only say so
//   shut       a door, gate, hatch or stone that a word or a push does not move says why, in its own words
//   fights     whatever stands in the way can be got past by a button, without a blow
//   daylight   no picture out of doors is lit as a room is

import { hostile, keeping, threat } from '../src/engine/combat';
import { bandOf, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { huntAt } from '../src/engine/jobs';
import { Shell, type Offer } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import type { RoomDef, Rule } from '../src/engine/types';
import { all } from '../src/engine/rules';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

let verbose = false;
/** How far out the country is walked: past the last of the kinds of place there are. */
const FAR = 13;

type Setup = { flags?: Record<string, string | number | boolean>; bag?: Record<string, number>; words?: string[]; at?: number; x?: number; y?: number };

function stand(room: string, s: Setup = {}): Sim {
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'hearth.lit': true, gentle: true, 'sky.is': 'overcast', ...s.flags });
  if (s.at !== undefined) sim.state.tick = Math.round(s.at * DAY_LENGTH);
  Object.assign(sim.p.inv, s.bag);
  sim.p.gold = s.bag?.silver ?? 0;
  delete sim.p.inv.silver;
  for (const w of s.words ?? []) sim.teach(`word:${w}`);
  sim.enterRoom(room, s.x ?? 160, s.y ?? 150);
  sim.drain();
  return sim;
}

/** The buttons, as they stand. */
export function buttons(sim: Sim): Offer[] {
  const mem = new Map<string, string>();
  const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
  shell.sim = sim;
  shell.modals = [];
  return shell.suggest();
}
/** The buttons once whatever is in the way has been looked at and thought over, by buttons, as somebody would who was at a loss. */
function atLast(sim: Sim): Offer[] {
  const pressed = new Set<string>();
  for (let go = 0; go < 8; go++) {
    const o = buttons(sim).find((x) => (x.line === 'think' || /^Look at the /.test(x.label)) && !pressed.has(x.line));
    if (!o) break;
    pressed.add(o.line);
    press(sim, o.line);
  }
  return buttons(sim);
}
function press(sim: Sim, line: string): string {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  // (Whoever walks to it, or goes in, has their answer when they are there.)
  return sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : e.t === 'walk' ? ['(goes there)'] : [])).join(' ');
}

/** Every place that differs from the others in what is there, nearest first. */
function places(sign: (r: RoomDef) => string): string[] {
  const out = new Map<string, string>();
  const cells = Array.from({ length: (2 * FAR + 1) ** 2 }, (_, i): [number, number] => [(i % (2 * FAR + 1)) - FAR, Math.floor(i / (2 * FAR + 1)) - FAR]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const id of [...Object.keys(content.rooms), ...cells.map(([x, y]) => wildId(x, y))]) {
    const r = roomOf(content, id);
    const s = r && sign(r);
    if (s && !out.has(s)) out.set(s, id);
  }
  return [...out.values()];
}

// --- Waits -------------------------------------------------------------------------------------

/** What hangs on the hour or the sky and is not to be waited for: each with the reason. */
const NOT_WAITED: [RegExp, string][] = [
  [/^village: /, 'who is about in the square by day is in the inn by night'],
];
/** A rule for something other than sleeping or waiting that wants an hour of the day. */
const hangs = (x: Rule): boolean => !!x.on && (x.if ?? []).some((c) => 'night' in c) && ![x.on].flat().every((l) => /^(?:sleep|wait|sit)\b/.test(l));

function waitsCheck(): string[] {
  const wrong: string[] = [];
  // Whatever is to be taken only by night, or only by day.
  const when = places((r) => (r.things ?? []).filter((t) => t.when && t.take).map((t) => `${t.when} ${t.take}`).sort().join());
  let tried = 0;
  for (const room of when)
    for (const t of roomOf(content, room)!.things!.filter((x) => x.when && x.take)) {
      tried++;
      for (const sky of ['clear', 'snow']) {
        const sim = stand(room, { at: t.when === 'night' ? 2.2 : 2.75, flags: { 'sky.is': sky, [`sought.${t.take}`]: true }, bag: { flint: 1, wood: 6 } });
        sim.rs.actors = [];
        // The weather is let go of, so that it can change.
        delete sim.state.flags['sky.is'];
        const has = (): boolean => sim.things().some((o) => o.id === t.id);
        const by: string[] = [];
        for (let go = 0; go < 6 && !has(); go++) {
          const wait = atLast(sim).find((o) => /^Wait\b/.test(o.label));
          if (!wait) break;
          by.push(wait.label);
          press(sim, wait.line);
          sim.rs.actors = [];
        }
        if (!has()) wrong.push(`${room}: the ${t.take} is there only by ${t.when}, and the buttons do not bring it (${by.join(', ') || 'no button'})`);
        else if (verbose) console.log(`  ${room}, ${t.take}: ${by.join(', ') || 'there already'}`);
      }
    }
  // Whatever a place's own rules want of the hour: the place has to say that it can be waited for there.
  for (const room of places((r) => JSON.stringify((r.rules ?? []).filter(hangs).map((x) => [x.on, x.if])).slice(2, -2))) {
    const r = roomOf(content, room)!;
    const rules = (r.rules ?? []).filter(hangs);
    if (!rules.length) continue;
    tried++;
    if (NOT_WAITED.some(([re]) => re.test(`${room}: `))) continue;
    const met = [0.2, 0.75].some((at) => { const sim = stand(room, { at: 2 + at }); sim.rs.actors = []; return atLast(sim).some((o) => /^(?:Wait|Sleep)\b/.test(o.label)); });
    if (!met) wrong.push(`${room}: ${[...new Set(rules.flatMap((x) => x.on ?? []))].slice(0, 3).join(', ')} hangs on the hour, and nothing offers to wait`);
  }
  console.log(`waits: ${tried} things and places that hang on the hour.`);
  return wrong;
}

// --- Costs -------------------------------------------------------------------------------------

/** The most letters of a button that a phone held upright has room for: what comes after them is not seen. */
const LONG = 37;

function costsCheck(): string[] {
  const wrong = new Set<string>();
  const bag = { silver: 90, venison: 1, cheese: 1, bread: 1, potion: 1, flint: 1, wood: 6, torch: 2, herb: 3, pelt: 1, hatchet: 1, resin: 1, hare: 1, char: 1 };
  const kinds = places((r) => (content.rooms[r.id] ? r.id : [...new Set([...(r.spawns ?? []).map((s) => s.kind), ...(r.npcs ?? []).map((n) => n.char), ...(r.things ?? []).flatMap((t) => t.try ?? [])])].sort().join()));
  let pressed = 0;
  // The same button does the same thing wherever it is met: three places are enough for each.
  const often = new Map<string, number>();
  for (const room of kinds)
    for (const lit of [true, false]) {
      if (!lit && !content.rooms[room]) continue;
      const set = (): Sim => stand(room, { bag: Object.fromEntries(Object.entries(bag).filter(([k]) => k === 'silver' || content.items[k])), flags: { 'hearth.lit': lit }, at: 2.2 });
      const spots = [{ x: 160, y: 150 }, ...(roomOf(content, room)!.npcs ?? []).map((n) => ({ x: n.x, y: n.y + 6 })), ...(roomOf(content, room)!.things ?? []).filter((t) => t.try?.length).map((t) => ({ x: t.x, y: t.y + 8 }))];
      const seen = new Set<string>();
      for (const at of spots) {
        const first = set();
        first.p.x = at.x, first.p.y = at.y;
        for (const o of [...buttons(first), ...atLast(first)]) {
          if (seen.has(o.line) || o.wait || (often.get(o.label) ?? 0) >= 3) continue;
          seen.add(o.line);
          often.set(o.label, (often.get(o.label) ?? 0) + 1);
          pressed++;
          if (o.label.length > LONG) wrong.add(`"${o.label}" is cut short on a phone (${room})`);
          const sim = set();
          sim.p.x = at.x, sim.p.y = at.y;
          const [inv, gold] = [{ ...sim.p.inv }, sim.p.gold];
          press(sim, o.line);
          // (What is only asked the first time is done the second, if the button has not changed by then.)
          if (buttons(sim).some((b) => b.label === o.label)) press(sim, o.line);
          const label = o.label.toLowerCase();
          const lost = Object.keys(inv).filter((k) => (sim.p.inv[k] ?? 0) < inv[k]);
          // Cooked, or made into something, is not used up.
          const made = Object.keys(sim.p.inv).some((k) => (sim.p.inv[k] ?? 0) > (inv[k] ?? 0));
          for (const k of made ? [] : lost) {
            const it = content.items[k];
            const names = [...it.name.toLowerCase().split(/\W+/), ...it.nouns];
            if (!names.some((n) => n.length > 2 && label.includes(n)) && !(it.kind === 'food' && /food|meat|eat/.test(label))) wrong.add(`"${o.label}" uses up ${it.name}, and does not say so (${room})`);
          }
          if (sim.p.gold < gold && !/\d|silver/.test(label)) wrong.add(`"${o.label}" costs ${gold - sim.p.gold} silver, and does not say so (${room})`);
        }
      }
    }
  console.log(`costs: ${pressed} buttons pressed in ${kinds.length} places.`);
  return [...wrong];
}

/** The same of what is on somebody's menu: whatever it takes from the player is on its row. */
function menusCheck(): string[] {
  const wrong = new Set<string>();
  const bag = Object.fromEntries(Object.keys(content.items).map((k) => [k, 1]));
  let pressed = 0;
  for (const [id, def] of Object.entries(content.chars)) {
    const room = Object.values(content.rooms).find((r) => (r.npcs ?? []).some((n) => n.char === id))?.id;
    if (!room || !def.menu?.length) continue;
    const set = (): Sim => {
      const sim = stand(room, { bag, at: 2.2 });
      sim.p.gold = 500;
      if (!sim.rs.actors.some((a) => a.ref === id)) sim.place(id, { x: 170, y: 150 });
      const who = sim.rs.actors.find((a) => a.ref === id)!;
      sim.p.x = who.x - 14, sim.p.y = who.y;
      return sim;
    };
    const first = set();
    for (const m of def.menu.filter((m) => all(first, m.if))) {
      const sim = set();
      const [inv, gold] = [{ ...sim.p.inv }, sim.p.gold];
      press(sim, m.say);
      pressed++;
      const label = first.fill(m.label).toLowerCase();
      const got = Object.keys(sim.p.inv).some((k) => (sim.p.inv[k] ?? 0) > (inv[k] ?? 0));
      const lost = Object.keys(inv).filter((k) => (sim.p.inv[k] ?? 0) < inv[k]).map((k) => content.items[k]);
      for (const it of lost) if (!got && ![...it.name.toLowerCase().split(/\W+/), ...it.nouns].some((n) => n.length > 2 && label.includes(n)) && !(it.kind === 'food' && /food|meat|eat|fish/.test(label))) wrong.add(`${id}, "${m.label}" takes ${it.name}, and does not say so`);
      if (sim.p.gold < gold && !/\d/.test(label)) wrong.add(`${id}, "${m.label}" costs ${gold - sim.p.gold} silver, and does not say so`);
    }
  }
  console.log(`menus: ${pressed} rows chosen.`);
  return [...wrong];
}

// --- Spent -------------------------------------------------------------------------------------

/** What is offered at a thing and gives something up (a box opened, a heap searched) is not offered once it is empty. */
function spentCheck(): string[] {
  const wrong = new Set<string>();
  const kinds = places((r) => (r.things ?? []).filter((t) => t.try?.length || t.tryWhen?.length).map((t) => `${t.id} ${t.try?.join()} ${t.look.length}`).sort().join());
  const often = new Map<string, number>();
  let pressed = 0;
  for (const room of kinds)
    for (const t of (roomOf(content, room)!.things ?? []).filter((x) => x.try?.length || x.tryWhen?.length)) {
      const kind = `${t.id} ${t.try?.join()}`;
      if ((often.get(kind) ?? 0) >= 4) continue;
      often.set(kind, (often.get(kind) ?? 0) + 1);
      const set = (): Sim => {
        const sim = stand(room, { at: t.when === 'night' ? 2.9 : 2.2, bag: { flint: 1, hatchet: 1 }, words: ['orun', 'sol', 'iska', 'veth'] });
        sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
        if (t.hidden) press(sim, 'orun');
        return sim;
      };
      const near = (sim: Sim): void => void ([sim.p.x, sim.p.y] = [t.x, Math.min(168, t.y + 8)]);
      const has = (sim: Sim): number => sim.p.gold + Object.values(sim.p.inv).reduce((a, b) => a + b, 0);
      const first = set();
      if (!first.things().some((o) => o.id === t.id)) continue;
      for (const line of first.triesOf(t)) {
        const sim = set();
        near(sim);
        const before = has(sim);
        press(sim, line);
        pressed++;
        if (has(sim) <= before || sim.state.room !== room) continue;
        // Again, for as long as it gives: and when it has given out, it is not to be offered.
        let [had, said, out] = [has(sim), '', false];
        for (let go = 0; go < 8 && !out; go++) {
          near(sim);
          said = press(sim, line);
          out = has(sim) <= had;
          had = has(sim);
        }
        near(sim);
        // (An animal can be petted for the sake of it.)
        if (out && !/^pet /.test(line) && sim.things().some((o) => o.id === t.id) && sim.triesOf(t).includes(line)) wrong.add(`${room}: "${line}" is offered still, and gets "${said.slice(0, 120)}"`);
        else if (verbose) console.log(`  ${room}, ${t.id}: ${line}`);
      }
    }
  console.log(`spent: ${pressed} things tried in ${kinds.length} places.`);
  return [...wrong];
}

// --- Shut --------------------------------------------------------------------------------------

const SHUT = ['door', 'gate', 'hatch', 'boards', 'slab', 'lid', 'lock'];

function shutCheck(): string[] {
  const wrong: string[] = [];
  let tried = 0;
  const stock = new Set(Object.values(content.text).filter((t): t is string => typeof t === 'string'));
  for (const room of places((r) => (r.things ?? []).filter((t) => t.nouns.some((n) => SHUT.includes(n))).map((t) => `${t.id}${t.look}`).join())) {
    for (const t of (roomOf(content, room)!.things ?? []).filter((x) => x.nouns.some((n) => SHUT.includes(n)))) {
      const noun = t.nouns.find((n) => SHUT.includes(n))!;
      const sims = [`open ${noun}`, 'veth'].map((line) => {
        const sim = stand(room, { words: ['veth'], x: t.x, y: Math.min(168, t.y + 8) });
        if (!sim.things().some((o) => o.id === t.id)) return null;
        sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
        return { line, said: press(sim, line), moved: sim.state.room !== room };
      });
      for (const s of sims) {
        if (!s) continue;
        tried++;
        if (verbose) console.log(`  ${room}, ${t.id}, ${s.line}: ${s.said.slice(0, 200).replace(/\n+/g, ' ')}`);
        if (s.line !== 'veth' && !s.moved && (!s.said || stock.has(s.said))) wrong.push(`${room}: "${s.line}" gets "${s.said}"`);
      }
    }
  }
  console.log(`shut: ${tried} tries at what is shut.`);
  return wrong;
}

// --- Fights ------------------------------------------------------------------------------------

/** Buttons that are a way past somebody without a blow. */
const PEACE = /^(?:Talk|Pay|Throw|Call|Give|Tell|Offer|Ask|SOL\b|Say|Make a fire|Bow)/i;
/** Places where they stay, and stay on their own ground: each with the reason that is well enough. */
const LEFT_BE: Record<string, string> = {
  tower: 'he has said that the road and the stone are anybody\'s, and nobody is sent to move him',
  ridge: 'the stone is read from outside the wolf\'s ground',
  hangtree: 'the way through is outside their ground, and nobody is sent to move them',
};
/** Where a great beast lies: nobody has to go there but whoever wants the beast. */
const lair = (room: string): boolean => { const at = parseWild(room); const on = at && huntAt(content, ...at); return !!on && on.k >= on.hunt.den; };
/** What lives in one of the far countries and nowhere else is there to be fought, or to be left: a pike has only to be stepped off the ice for. */
const native = (kind: string): boolean => kind in (content.frontier!.natives?.kinds ?? {});
/** What has been learnt or done elsewhere, by the time a player with no wish to fight comes back here. */
const KNOWN: Record<string, Setup> = {
  camp: { flags: { 'thieves.asked': true, 'stores.offer': true, 'quest:stores': 1 } },
  northgate: { bag: { ring: 1 } },
};

/**
 * Out past the second wall what is met is met by somebody who has come that far, and nothing is in the
 * way of anything: it is enough there that whoever will not fight can walk off, as they are, and live.
 */
function walksOff(room: string): boolean {
  const at = parseWild(room);
  if (!at || bandOf(content, ...at) < 2) return false;
  return (Object.keys(roomOf(content, room)!.exits ?? {}) as ('n' | 's' | 'e' | 'w')[]).some((side) => {
    const sim = stand(room, { at: 2.2, y: 160 });
    const [dx, dy] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
    for (let i = 0; i < 400 && sim.state.room === room && !sim.p.dead; i++) sim.step([{ t: 'move', dx, dy }]);
    return sim.state.room !== room && !sim.p.dead;
  });
}

function fightsCheck(): string[] {
  const wrong: string[] = [];
  const rooms = places((r) => [...new Set((r.spawns ?? []).filter((s) => content.enemies[s.kind]?.ai !== 'prey' && !s.id.includes(':fell')).map((s) => s.kind))].sort().join());
  for (const room of rooms) {
    const sim = stand(room, { bag: { silver: 400, venison: 4, flint: 1, wood: 8, ...KNOWN[room]?.bag }, words: ['sol', 'iska', 'veth'], flags: { 'ash.named': true, 'ash.seen': true, 'greyback.told': true, ...KNOWN[room]?.flags }, at: 2.2, y: 160 });
    const foes = () => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey' && hostile(sim, a) && !(content.enemies[a.ref].habit));
    const there = [...new Set(foes().map((a) => a.ref))];
    if (!there.length) continue;
    const by: string[] = [];
    const used = new Map<string, number>();
    for (let go = 0; go < 14 && foes().length && !sim.p.dead; go++) {
      sim.p.hp = sim.p.maxHp;
      const o = atLast(sim).filter((x) => PEACE.test(x.label) && !x.wait && (used.get(x.line) ?? 0) < 2).sort((a, b) => Number(/^SOL/.test(a.label)) - Number(/^SOL/.test(b.label)))[0];
      if (o) by.push(o.label), used.set(o.line, (used.get(o.line) ?? 0) + 1), press(sim, o.line);
      for (let i = 0; i < 60; i++) sim.p.hp = sim.p.maxHp, sim.step();
      if (sim.state.room !== room) break;
    }
    const left = foes();
    const calm = left.every((a) => keeping(sim, a) || !threat(sim, a));
    const how = `${room}: ${there.join(', ')}: ${by.join(' / ') || 'no button'}${left.length ? ` leaves ${[...new Set(left.map((a) => a.ref))].join(', ')}${calm ? ', keeping to their ground' : ''}` : ''}`;
    if (left.length && !(calm && (LEFT_BE[room] || lair(room) || left.every((a) => native(a.ref)))) && !walksOff(room)) wrong.push(how);
    else if (verbose) console.log(`  ${how}`);
  }
  console.log(`fights: ${rooms.length} kinds of company.`);
  return wrong;
}

// --- Pictures ----------------------------------------------------------------------------------

function picturesCheck(): string[] {
  const wrong: string[] = [];
  const lit = places((r) => (r.scene.kind === 'outdoor' && [r.scene, ...(r.scene.when ?? [])].some((s) => (s as { lights?: unknown[] }).lights?.length) ? r.id : ''));
  for (const room of lit) wrong.push(`${room}: lights in a scene out of doors, which would be drawn dark by day`);
  return wrong;
}

const CHECKS: Record<string, () => string[]> = { waits: waitsCheck, costs: costsCheck, menus: menusCheck, spent: spentCheck, shut: shutCheck, fights: fightsCheck, daylight: picturesCheck };

/** What one of the checks finds wrong (tests/stuck.test.ts). */
export const stuckIn = (check: string): string[] => CHECKS[check]();

export function stuckReport(only?: string[], aloud = false): number {
  verbose = aloud;
  let n = 0;
  for (const [name, check] of Object.entries(CHECKS)) {
    if (only && !only.includes(name)) continue;
    const wrong = check();
    n += wrong.length;
    for (const w of wrong) console.log(`  ${name}: ${w}`);
  }
  console.log(`stuck: ${n} places a tapping player would be.`);
  return n;
}
