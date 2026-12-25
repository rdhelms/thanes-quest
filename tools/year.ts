// A year of the game after the story is over, gone through four times: by somebody who does nothing
// but sit in the village and be told things, with nobody settled out in the country, then with three
// places lived in and then nine; and by somebody who goes wherever something is wanted and sees to it. Printed
// is what happened on each day and what was said of it. Checked, each morning, is that all of it is
// so: that whatever somebody is told of is there to be seen, in LOOK and in the picture; that it can
// be seen to, by a button; that it is gone afterwards; that nobody is spoken of who is not there; and
// how often anybody heard the same thing twice.
//
//   npm run qa -- year [days]      (QUIET=1 for the counts and what is wrong alone; ONLY=passive|few|settled|busy)

import { roomOf } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import { lived } from '../src/engine/settle';
import { command } from '../src/engine/commands';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { yearNow } from '../src/engine/thaw';
import { countryOf } from '../src/engine/works';
import type { Need } from '../src/engine/country';
import type { SimEvent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { finished } from './finished';

export const said = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text.replace(/\s+/g, ' ')] : []));

/** Let time go by as it does in play: the clock run on, and then looked at. */
export function pass(sim: Sim, ticks: number): void {
  for (let left = ticks; left > 0; left -= 400) {
    sim.passTime(Math.min(400, left));
    sim.state.tick -= sim.state.tick % 20;
    sim.state.tick += 19;
    sim.step();
  }
}

/** What is wanted for each of the things that can be wanted. */
export const FOR = (need: string): Record<string, number> => {
  const def = content.country!.needs[need as Need];
  const goods = Object.keys(def.goods ?? {})[0];
  return def.brew ? { [`brew:${[def.brew].flat()[0]}`]: 1 } : goods ? { [goods]: 3 } : { potion: 1, smokedmeat: 3 };
};

/** Those who are about in the valley, and where. */
const VILLAGE = ['marta', 'halla', 'sigga', 'toke', 'gorm', 'odd', 'fenn', 'tova'];
function find(sim: Sim, who: string): string | undefined {
  return Object.keys(content.rooms).find((r) => sim.folk(r).some((n) => n.char === who && all(sim, n.if)));
}

export function yearReport(days = 21): number {
  let wrong = 0;
  const bad = (why: string): void => void (wrong++, console.log(`  WRONG  ${why}`));
  for (const [name, n, busy] of [['passive', 0, false], ['few', 3, false], ['settled', 9, false], ['busy', 9, true]] as const) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    const shell = finished(n);
    const sim = shell.sim;
    const f = sim.state.flags;
    const heard = new Map<string, number>();
    const count: Record<string, number> = {};
    const tally = (k: string): void => void (count[k] = (count[k] ?? 0) + 1);
    let quiet = 0;
    let hush = 0;
    const log = (t: string): void => void (process.env.QUIET || console.log(t));
    console.log(`\n== ${name}: ${n ? `${n} places lived in` : 'nobody settled'}, ${busy ? 'and somebody who goes where they are wanted' : 'and somebody who stays at home'}`);
    const start = sim.state.tick;
    for (let day = 1; day <= days; day++) {
      const before = new Map(Object.entries(f).filter(([k]) => /^need\.[^.]+$|^shut\./.test(k)));
      const were = new Set(lived(sim).map((p) => p.id));
      sim.enterRoom('village', 160, 150);
      pass(sim, start + day * DAY_LENGTH - sim.state.tick);
      const season = yearNow(sim)!;
      const lines: string[] = [];
      for (const t of said(sim.drain())) lines.push(`(${t})`);
      const needs = Object.entries(f).filter(([k]) => /^need\.[^.]+$/.test(k)) as [string, string][];
      for (const [k, v] of needs) if (before.get(k) !== v) lines.push(`+ ${v} at ${roomOf(content, k.slice(5))!.name}`), tally(v);
      for (const [k, v] of before) if (k.startsWith('need.') && !f[k]) lines.push(`- ${v} at ${roomOf(content, k.slice(5))!.name} is over`);
      for (const p of lived(sim)) if (!were.has(p.id)) lines.push(`* somebody at ${roomOf(content, p.id)!.name}`), tally('came');
      for (const id of were) if (!lived(sim).some((p) => p.id === id)) lines.push(`* ${roomOf(content, id)!.name} shut up`), tally('shut');

      // Is it all so?
      for (const [k, need] of needs) {
        const id = k.slice(5);
        const probe = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours });
        const plain = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours });
        for (const key of Object.keys(plain.state.flags)) if (key.startsWith(`need.${id}`)) delete plain.state.flags[key];
        probe.enterRoom(id, 160, 150);
        plain.enterRoom(id, 160, 150);
        probe.drain();
        command(probe, 'look');
        const look = said(probe.drain()).join(' ');
        const ails = countryOf(probe)!.ails(probe, id);
        if (!ails || !look.includes(ails.look)) bad(`day ${day}: ${need} at ${id} is not to be seen by looking`);
        if (['roof', 'snow'].includes(need) && Buffer.compare(probe.scene().ramp, plain.scene().ramp) === 0) bad(`day ${day}: ${need} at ${id} is not in the picture`);
        if (!probe.rs.actors.some((a) => a.kind === 'npc')) bad(`day ${day}: nobody is at ${id} to want anything`);
      }

      if (busy)
        for (const [k, need] of needs) {
          const id = k.slice(5);
          if (need === 'stray' || need === 'late') {
            sim.enterRoom(String(f[`${k}.den`]), 160, 150);
            // (With room on the back for it.)
            for (const x of Object.keys(sim.p.inv)) delete sim.p.inv[x];
            shell.modals = [];
            const to = shell.suggest().find((o) => o.line === content.country!.needs[need].say);
            if (!to) {
              bad(`day ${day}: no ${need} to be brought home to ${id}`);
              continue;
            }
            command(sim, to.line);
            sim.enterRoom(id, 160, 150);
            pass(sim, 20);
            lines.push(`> ${to.line}: ${said(sim.drain()).join(' ')}`);
            if (f[k]) bad(`day ${day}: ${need} is still not home at ${id}`);
            else tally('seen to');
            continue;
          }
          sim.enterRoom(id, 160, 150);
          pass(sim, 20);
          Object.assign(sim.p.inv, { firewood: 6, flint: 1, ...FOR(need) });
          sim.drain();
          shell.modals = [];
          const offer = shell.suggest().find((o) => sim.content.offers!.some((x) => x.say === o.line && JSON.stringify(x.if).includes(`do:${need}`)));
          if (!offer) {
            bad(`day ${day}: no button for ${need} at ${id}`);
            continue;
          }
          command(sim, offer.line);
          lines.push(`> ${offer.line}: ${said(sim.drain()).join(' ')}`);
          if (f[k] === need) bad(`day ${day}: ${need} at ${id} is still there after "${offer.line}"`);
          else tally('seen to');
        }
      if (busy && season.season === 'winter')
        for (const p of lived(sim)) {
          sim.enterRoom(p.id, 160, 150);
          Object.assign(sim.p.inv, { firewood: 6, smokedmeat: 3 });
          sim.drain();
          shell.modals = [];
          const o = shell.suggest().find((x) => /^give (?:wood|food|firewood|meat|smoked)/.test(x.line));
          if (o) command(sim, o.line), lines.push(`> ${o.line}: ${said(sim.drain()).join(' ')}`), tally('given');
        }

      // Whoever is about is spoken to, two of them a day.
      let word = false;
      for (const k of [day, day + 2]) {
        const who = VILLAGE[k % VILLAGE.length];
        const room = find(sim, who);
        if (!room) continue;
        sim.enterRoom(room, 160, 150);
        const a = sim.rs.actors.find((x) => x.ref === who)!;
        [sim.p.x, sim.p.y] = [a.x + 10, a.y];
        sim.drain();
        const was = f[`said.${who}`];
        command(sim, `talk to ${who}`);
        const text = said(sim.drain()).join(' ');
        if (f[`said.${who}`] === was) continue;
        word = true;
        lines.push(`  ${text}`);
        heard.set(text, (heard.get(text) ?? 0) + 1);
      }
      if (!lines.length) quiet++;
      if (!word) hush++;
      log(`day ${String(day).padStart(2)}  ${season.season}${lines.map((l) => `\n     ${l}`).join('')}`);
    }
    const twice = [...heard].filter(([, k]) => k > 1);
    console.log(`  ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}; ${quiet} of ${days} days with nothing at all, ${hush} with nobody saying anything of it; ${heard.size} things said, ${twice.length} of them more than once; ${lived(sim).length} places lived in at the end`);
    for (const [t, k] of twice) console.log(`  ${k} times: ${t}`);
  }
  console.log(`\n${wrong} wrong`);
  return wrong;
}
