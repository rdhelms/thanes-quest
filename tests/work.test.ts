import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { atHand } from '../src/athand';
import { roomOf, wildId } from '../src/engine/frontier';
import { Renderer } from '../src/engine/render';
import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { at, brink, scenes } from '../tools/places';

/**
 * How much work the game does, counted and not timed, so that it comes out the same on any machine
 * and a change that makes it do more is caught here, by whoever makes it. The engine that runs these
 * tests keeps count of how often each stretch of the source is run; each is weighed by its length.
 * It is a rough scale (a call to fill a whole sheet weighs next to nothing), but drawing twice as
 * many rows, or working something out for every pixel that could be worked out once, tips it at once.
 *
 * If one of these fails, find what costs more than it did (the message names the functions that do
 * the most) and make it cost less, if it can: most of all `npm run perf`, with AGAINST=origin/main,
 * will say what it comes to on a slow phone. Raise a figure only for something worth the wait. (Each
 * is a seventh or so over what it was when this was last seen to; `--silent=false` shows what they are now.)
 */
const MOST: Record<string, number> = { village: 7.2, storm: 26, fog: 20, thawed: 20, vault: 3.5, 'the same storm, sideways': 33, 'the same storm, at a desk': 28, 'a new place': 960 };

interface Session {
  connect(): void;
  disconnect(): void;
  post(what: string, how?: object): Promise<{ result: { functions: { functionName: string; ranges: { startOffset: number; endOffset: number; count: number }[] }[] }[] }>;
}
const node = (globalThis as unknown as { process: { getBuiltinModule(name: string): { Session: new () => Session; setFlagsFromString(flag: string): void } } }).process;
const session = new (node.getBuiltinModule('node:inspector/promises').Session)();
beforeAll(async () => {
  // (Code that has been made quick by the engine loses count of the small functions it calls.)
  node.getBuiltinModule('node:v8').setFlagsFromString('--no-opt');
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
});
afterAll(() => session.disconnect());

/** What doing it comes to, so many `times` over, for each of them: in millions of letters of source; and the functions that most of it went on. */
async function work(f: () => void, times: number): Promise<{ all: number; most: string }> {
  await session.post('Profiler.takePreciseCoverage');
  f();
  const by = new Map<string, number>();
  for (const { functions } of (await session.post('Profiler.takePreciseCoverage')).result)
    for (const { functionName, ranges } of functions) {
      // Each stretch lies inside the ones before it that are not over yet, and counts for itself alone.
      const inside: typeof ranges = [];
      let n = 0;
      for (const r of ranges) {
        while (inside.length && inside[inside.length - 1].endOffset <= r.startOffset) inside.pop();
        n += (r.count - (inside[inside.length - 1]?.count ?? 0)) * (r.endOffset - r.startOffset);
        inside.push(r);
      }
      by.set(functionName, (by.get(functionName) ?? 0) + n / 1e6 / times);
    }
  const all = [...by.values()].reduce((a, b) => a + b, 0);
  return { all, most: [...by].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k || '(no name)'} ${n.toFixed(2)}`).join(', ') };
}

type Held = 'upright' | 'sideways' | 'desk';

/** The game taken up, and a screen for it: a phone of 360 by 740 held one way or the other, or a desk's. */
function screen(sim: Sim, held: Held): { shell: Shell; renderer: Renderer } {
  const file = JSON.stringify({ v: 1, content: content.saveVersion, label: '', state: sim.state });
  const shell = new Shell(content, { get: (k) => (k.endsWith(':auto') ? file : null), set: () => {} }, false, behaviours);
  shell.restore('auto');
  const renderer = new Renderer();
  if (held !== 'desk') {
    shell.pads = shell.boards = renderer.bare = true;
    if (held === 'upright') (renderer.zoomW = 200), (renderer.extra = { up: 114, down: 243 }), (renderer.shown = 129);
    else renderer.extra = { up: 0, down: 90 };
  }
  return { shell, renderer };
}

/** So many ticks of walking to and fro: each drawn, and what can be done looked up every other one, as on a phone. */
function walk({ shell, renderer }: { shell: Shell; renderer: Renderer }, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    shell.modals = [];
    shell.sim.p.mdx = (i >> 4) & 1 ? 1 : -1;
    shell.tick();
    renderer.draw(shell);
    if (renderer.bare && i & 1) shell.sim.holding(() => atHand(shell));
  }
}

const check = (name: string, { all, most }: { all: number; most: string }): void => {
  console.log(`${name}: ${all.toFixed(2)} (${most})`);
  expect(all, `${name} takes more work than it did. Most of it goes on: ${most}. In millions`).toBeLessThan(MOST[name]);
};

describe('the work a tick takes', () => {
  const places = scenes();
  for (const [name, sim] of Object.entries(places))
    it(`on a phone: ${name}`, async () => {
      const s = screen(sim, 'upright');
      walk(s, 20);
      const done = await work(() => walk(s, 60), 60);
      check(name, done);
    });
  for (const [name, held] of [['the same storm, sideways', 'sideways'], ['the same storm, at a desk', 'desk']] as const)
    it(name, async () => {
      const s = screen(places.storm, held);
      walk(s, 20);
      const done = await work(() => walk(s, 60), 60);
      check(name, done);
    });

  it('and what a place does that has not been seen before', async () => {
    const s = screen(brink(4, -3, at(3, 11), 'snow'), 'upright');
    walk(s, 20);
    const ids = [[2, 3], [-3, 2], [5, -3], [-4, 4], [5, 4]].map(([x, y]) => wildId(x, y)).filter((id) => roomOf(content, id));
    expect(ids.length).toBeGreaterThan(3);
    const done = await work(() => ids.forEach((id) => [...s.renderer.ready(s.shell.sim, id)]), ids.length);
    check('a new place', done);
  });
});
