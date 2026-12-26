// What happens at first light (`npm run qa -- promised`). Everything the game does while the player
// sleeps is told as it happens, or leaves something to be seen in the place its `trace` names; and what
// somebody has told the player to come to is never done without them (DawnEvent in src/engine/types.ts).
//
// Nor is it ever spoken of as done, or paid for, before it is. `kept` starts from every way a promise
// can be made, and from there does everything there is to do, in every order, some steps deep: goes
// everywhere, talks to everybody there, asks them about everything they know of, waits, sleeps. After
// each step, whatever was said must not be what is only true afterwards, and it must still be possible
// to go to the place and have it happen.

import { run } from '../src/engine/rules';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Cond, Content, Effect } from '../src/engine/types';

/** The flags that make these conditions hold (or fail, under a `not`), as far as flags can. */
export function supposed(conds: Cond[], out: Record<string, number | string | boolean | undefined> = {}, yes = true): typeof out {
  for (const c of conds) {
    if ('not' in c) supposed([c.not], out, !yes);
    else if ('any' in c) supposed(yes ? c.any.slice(0, 1) : c.any, out, yes);
    else if ('flag' in c) out[c.flag] = yes ? c.is ?? c.min ?? true : undefined;
  }
  return out;
}

/** What can be seen in a place, all of it: how it looks, what is in it and who, and what is drawn. */
function seen(sim: Sim, room: string): string {
  sim.enterRoom(room, 160, 150);
  sim.step();
  sim.drain();
  return JSON.stringify([sim.lookOf(sim.room), sim.things().map((t) => [t.id, sim.lookOf(t)]), sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort()]);
}

export function promises(content: Content, behaviours: Record<string, Behaviour>, elsewhere = ['oldroad', 'pinewood', 'inn', 'village', 'hall', 'wild_0_-4']): string[] {
  const bad: string[] = [];
  const events = content.dawn?.events ?? [];
  const told = (does: Effect[]): boolean => does.some((e) => 'say' in e || 'note' in e);
  const sets = (does: Effect[]): string[] => does.flatMap((e) => ('set' in e ? [e.set] : []));
  events.forEach((e, i) => {
    const name = `dawn event ${i + 1} (${sets(e.do).join(', ') || 'a note'})`;
    // (What is promised and not done says so by leaving its flag alone.)
    if (sets(e.do).length && !told(e.do) && !e.trace && !e.promised) bad.push(`${name}: happens, and is neither told nor to be seen anywhere`);
    if (e.trace) {
      const before = new Sim(content, { seed: 7, behaviours });
      const flags = supposed(e.if);
      const put = (s: Sim): void => { for (const [k, v] of Object.entries(flags)) if (v === undefined) delete s.state.flags[k]; else s.state.flags[k] = v; };
      put(before);
      const was = seen(before, e.trace);
      const after = new Sim(content, { seed: 7, behaviours });
      put(after);
      run(after, e.do);
      if (seen(after, e.trace) === was) bad.push(`${name}: leaves nothing to be seen at ${e.trace}`);
    }
    if (e.promised) {
      // Five mornings somewhere else, and it has still not been done.
      for (const room of elsewhere) {
        if (e.if.some((c) => 'at' in c && c.at.includes(room))) continue;
        const sim = new Sim(content, { seed: 7, behaviours });
        sim.enterRoom(room, 160, 150);
        for (const [k, v] of Object.entries(supposed(e.if))) if (v !== undefined) sim.state.flags[k] = v;
        for (let day = 0; day < 5; day++) behaviours.pass(sim, 'dawn');
        if (sim.state.flags[e.promised]) bad.push(`${name}: ${e.promised} was done with the player at ${room}, who had been told to come`);
      }
    }
  });
  // Somewhere it is done with the player there to see it.
  for (const flag of new Set(events.flatMap((e) => e.promised ?? []))) {
    const does = [...events.map((e) => e.do), ...Object.values(content.rooms).flatMap((r) => (r.rules ?? []).map((x) => x.do))].filter((d) => sets(d).includes(flag));
    if (!does.some(told)) bad.push(`${flag}: promised, and never seen to be done`);
  }
  return bad;
}

/** A promise: how it is made, what is said that is only true once it is kept, and how to go and keep it. */
interface Promised {
  /** Every way of getting to where it has been promised. */
  made: Record<string, (sim: Sim) => void>;
  /** What nobody may say until it is done. */
  past: RegExp;
  /** The places to go in between. */
  rooms: string[];
  /** Where it happens, and what to say there if being there is not enough. */
  keep: [room: string, line: string];
  /** What has to be true when it has been kept. */
  after?: (sim: Sim, made: string) => string | null;
}

const HEARTH = { 'hearth.lit': true, 'quest:hearth': 5, 'marta.met': true, 'odd.met': true, 'hall.wiped': true, home: true };
const put = (sim: Sim, flags: Record<string, number | string | boolean>): void => void Object.assign(sim.state.flags, flags);
/** Walk up to whoever this is, and say it. */
function say(sim: Sim, line: string, who?: string): string {
  const a = who && sim.rs.actors.find((k) => k.ref === who && k.kind === 'npc');
  if (a) [sim.p.x, sim.p.y] = [a.x + 10, a.y + 2];
  sim.drain();
  sim.step([{ t: 'say', line }]);
  const heard: string[] = [];
  for (let i = 0; i < 3; i++) { heard.push(...sim.drain().flatMap((e) => ('text' in e && typeof e.text === 'string' ? [e.text] : []))); sim.step(); }
  return heard.join('\n');
}

/** The Elder's first job, taken or not, asked about, and the old reaver told what she said. */
function sent(sim: Sim, job: 'dell' | 'none' | 'other' | 'done'): void {
  put(sim, HEARTH);
  sim.enterRoom('hall', 160, 140);
  sim.behaviours.bountyOffer(sim, 'Elder Marta');
  const dell = String(sim.state.flags['bounty.room']);
  if (job !== 'dell') for (const k of ['bounty.room', 'goal', 'quest:bounty']) delete sim.state.flags[k];
  put(sim, { 'bier.asked': true, 'bier.yes': true });
  if (job === 'other' || job === 'done') {
    put(sim, { 'bounty.n': 2 });
    sim.behaviours.bountyOffer(sim, 'Elder Marta');
    if (job === 'done') put(sim, { 'bounty.done': true, 'quest:bounty': 2 });
  }
  sim.enterRoom(dell, 160, 150);
  sim.behaviours.bierGo(sim);
  sim.drain();
}

export const PROMISED: Record<string, Promised> = {
  'bier.buried': {
    made: {
      'sent for it': (s) => sent(s, 'dell'),
      'come on it alone': (s) => sent(s, 'none'),
      'another job in hand': (s) => sent(s, 'other'),
      'another job done': (s) => sent(s, 'done'),
      'a first light missed': (s) => { sent(s, 'dell'); s.behaviours.pass(s, 'dawn'); },
      'after the thaw': (s) => { put(s, { 'winter.broken': true, 'winter.tick': 1, 'coal.given': true, 'thaw.home': true, 'home.done': true, 'quest:north': 9 }); sent(s, 'dell'); },
      // Games saved while the Elder still paid for it the evening before.
      'an old save, unpaid': (s) => { sent(s, 'dell'); delete s.state.flags['bier.owed']; delete s.state.flags['goal.ragna']; put(s, { 'bounty.done': true, 'quest:bounty': 2 }); s.adopt(s.state); },
      'an old save, paid': (s) => { sent(s, 'none'); delete s.state.flags['goal.ragna']; put(s, { 'bier.told': true, 'bounty.n': 1, 'bier.light': true }); s.adopt(s.state); },
    },
    past: /carried stones|carried the stones|(?:were|stood) at (?:the|my) ford at first light|his door-key|that key\b|she's under the Toft|under the Toft stone, by the barrow door\.$|You were there|new cairn|buried in Hollowmere(?! at first light|, where)/im,
    rooms: ['hall', 'village', 'inn', 'barrow', 'hut', 'wild_3_0'],
    keep: ['ford', 'wait for first light'],
    after: (sim, made) => {
      const owed = made === 'sent for it' || made === 'an old save, unpaid' || made === 'a first light missed' || made === 'after the thaw';
      if (sim.state.flags['goal.ragna']) return 'the ford is still marked on the map';
      if (owed && !sim.state.flags['bounty.done']) return 'the Elder does not owe for it';
      if (!owed) return null;
      const gold = sim.p.gold;
      sim.enterRoom('hall', 160, 140);
      // (She may have something of her own to say first.)
      const told = say(sim, 'talk to elder', 'marta') + say(sim, 'talk to elder', 'marta');
      return sim.p.gold > gold && /You were there/.test(told) ? null : `she does not pay for it: ${told.slice(0, 80)}`;
    },
  },
  'boy.laid': {
    made: {
      'by the hearth with him': (s) => { put(s, { ...HEARTH, 'winter.broken': true, 'winter.tick': s.state.tick, 'sol.said': true, 'boy.home': true, 'marta.asked': true, 'quest:north': 7 }); s.enterRoom('hall', 160, 140); s.drain(); },
      'a morning away': (s) => { put(s, { ...HEARTH, 'winter.broken': true, 'winter.tick': s.state.tick, 'sol.said': true, 'boy.home': true, 'marta.asked': true, 'quest:north': 7 }); s.enterRoom('wild_3_0', 160, 140); s.behaviours.pass(s, 'dawn'); s.drain(); },
    },
    past: /We took him up|He has the place|lies a small boy|laid in the swept place/i,
    rooms: ['hall', 'village', 'inn', 'barrow', 'hut', 'wild_3_0'],
    keep: ['hall', 'wait until dawn'],
  },
};

/** What a game is as far as a promise goes: everything it remembers, but not when, or how often. */
const gist = (sim: Sim): string => JSON.stringify([sim.p.gold, Object.entries(sim.state.flags).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => (typeof v === 'number' && v > 99 ? k : `${k}=${v}`)).filter((k) => /bier|boy|bounty|quest|thaw|home|dawned/.test(k)).sort()]);

export function kept(content: Content, behaviours: Record<string, Behaviour>, deep = 2): { bad: string[]; tried: number } {
  const bad: string[] = [];
  let tried = 0;
  for (const flag of new Set((content.dawn?.events ?? []).flatMap((e) => e.promised ?? []))) {
    const p = PROMISED[flag];
    if (!p) { bad.push(`${flag}: promised, and tools/promised.ts does not say how`); continue; }
    const first = new Sim(content, { seed: 7, behaviours });
    const copy = (s: Sim): Sim => new Sim(content, { behaviours, saved: structuredClone(s.state), scenes: first.shared });
    for (const [how, make] of Object.entries(p.made)) {
      const start = copy(first);
      make(start);
      if (start.state.flags[flag]) { bad.push(`${flag} (${how}): done as soon as it is promised`); continue; }
      const seen = new Set<string>();
      let now: { sim: Sim; path: string[] }[] = [{ sim: start, path: [] }];
      for (let depth = 0; depth <= deep && now.length; depth++) {
        const next: typeof now = [];
        for (const { sim: from, path } of now) {
          // It can still be kept.
          const end = copy(from);
          end.enterRoom(p.keep[0], 230, 150);
          let told = end.drain().flatMap((e) => ('text' in e ? [e.text] : [])).join('\n');
          for (let i = 0; i < 3 && !end.state.flags[flag]; i++) told += say(end, p.keep[1]);
          tried++;
          if (!end.state.flags[flag]) bad.push(`${flag} (${how}; ${path.join(', ')}): cannot be kept any more`);
          else {
            const wrong = p.after?.(end, how);
            if (wrong) bad.push(`${flag} (${how}; ${path.join(', ')}): ${wrong}`);
          }
          if (depth === deep) continue;
          for (const room of p.rooms) {
            const there = copy(from);
            there.enterRoom(room, 160, 150);
            const came = there.drain().flatMap((e) => ('text' in e ? [e.text] : [])).join('\n');
            const step = (sim: Sim, line: string, heard: string): void => {
              tried++;
              const name = [...path, `${room}: ${line}`];
              if (sim.state.flags[flag]) return;
              const m = p.past.exec(heard);
              if (m) bad.push(`${flag} (${how}; ${name.join(', ')}): spoken of as done: "${heard.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}"`);
              const g = gist(sim);
              if (seen.has(g)) return;
              seen.add(g);
              next.push({ sim, path: name });
            };
            // What happens on the way in is done with the player there.
            if (there.state.flags[flag]) continue;
            step(there, 'come in', came);
            const folk = there.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref);
            const lines: [string, string?][] = [['wait until dawn'], ['wait until night'], ['look'], ...folk.flatMap((who): [string, string?][] => {
              const c = content.chars[who];
              return [[`talk to ${c.nouns[0]}`, who], ...Object.keys(c.topics ?? {}).map((t): [string, string] => [`ask ${c.nouns[0]} about ${t}`, who])];
            })];
            for (const [line, who] of lines) {
              const sim = copy(there);
              const was = !!sim.state.flags[flag];
              const heard = say(sim, line, who);
              if (was || sim.state.flags[flag]) continue;
              step(sim, line, heard);
            }
          }
        }
        now = next;
      }
    }
  }
  return { bad: [...new Set(bad)], tried };
}
