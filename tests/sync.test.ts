// Saved games kept in step between a player's devices (src/sync.ts), and the offer of an account:
// real shells, talking to the real server (worker/account.ts) over a line that can be cut.

import { beforeEach, describe, expect, it } from 'vitest';
import { asksAccount, KEPT, type Modal, Shell } from '../src/engine/shell';
import { questKey } from '../src/engine/rules';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { markOf, Sync, type Ask, type Store } from '../src/sync';
import { account } from '../worker/account';
import { memoryDatabase } from './database';

const HOME = 'https://game.test';
const clock = { now: 1_800_000_000_000 };
type List = Extract<Modal, { k: 'list' }>;

function memoryStore(): Store {
  const m = new Map<string, string>();
  const store: Store = { get: (k) => m.get(k) ?? null, set: (k, v) => (m.set(k, v), store.told?.(k)) };
  return store;
}

let env: { ACCOUNTS: ReturnType<typeof memoryDatabase>; CODE_KEY: string; EMAIL: { send(m: { text: string }): Promise<void> } };
let code = '';
beforeEach(() => {
  env = { ACCOUNTS: memoryDatabase(), CODE_KEY: 'key', EMAIL: { send: async (m) => void (code = m.text.match(/\d{6}/)![0]) } };
});

/** A device: its browser's storage and cookie, and the game open in it. `line.cut`: nothing gets through; `line.deaf`: what is sent arrives, and the answer does not. */
function device() {
  const store = memoryStore();
  const line = { cut: false, deaf: false, sent: 0 };
  let cookie = '';
  const ask: Ask = async (method, path, body) => {
    if (line.cut) return { status: 0, is: {} };
    if (method === 'PUT') line.sent++;
    const request = new Request(`${HOME}/account${path}`, { method, body });
    Object.defineProperty(request, 'headers', { value: { get: (k: string) => ({ origin: HOME, cookie, 'cf-connecting-ip': '192.0.2.1' })[k] ?? null } });
    const res = await account(request, env, () => {}, clock.now);
    const set = res.headers.get('set-cookie');
    if (set) cookie = /Max-Age=0/.test(set) ? '' : set.split(';')[0];
    return line.deaf ? { status: 0, is: {} } : { status: res.status, is: (await res.json()) as Record<string, unknown> };
  };
  const d = {
    store, line, ask, shell: null! as Shell, sync: null! as Sync,
    /** Load the page. */
    async load() {
      d.shell = new Shell(content, store, false, behaviours);
      d.shell.clock = () => clock.now;
      d.shell.showTitle();
      d.sync = new Sync(d.shell, store, ask, () => clock.now);
      await d.sync.open();
    },
    async signIn(email = 'ann@test.test') {
      const { is } = await ask('POST', '/code', JSON.stringify({ email }));
      expect((await ask('POST', '/verify', JSON.stringify({ id: is.id, code }))).status).toBe(200);
      await d.sync.entered(email);
    },
    title: (): string[] => (d.shell.modals.find((m) => m.k === 'list' && m.banner) as List).items,
    choose(label: string) {
      const m = d.shell.modals.find((x) => x.k === 'list') as List;
      const i = m.items.findIndex((t) => t.startsWith(label));
      if (i < 0) throw new Error(`no "${label}" in ${m.items.join(' | ')}`);
      d.shell.modals.splice(d.shell.modals.indexOf(m), 1);
      m.pick(i);
    },
    begin() {
      d.choose('Begin');
      d.shell.modals = [];
      d.shell.sim.enterRoom('village', 160, 150);
      d.play(1);
      // (Coming to the village is worth something too: this is to count from one.)
      d.shell.sim.state.score = 1;
      d.shell.keep();
    },
    /** Play on until so much more has been earned, and it has been kept. */
    play(points: number) {
      d.shell.modals = [];
      d.shell.sim.award(`test.${Math.random()}`, points);
      for (let i = 0; i < 3; i++) d.shell.tick();
      d.shell.modals = [];
      d.shell.keep();
    },
    /** So long goes by, with the page open. */
    async wait(ms = 61_000) {
      clock.now += ms;
      d.sync.tend();
      await d.sync['line'];
      d.sync.tend();
    },
    score: (slot = 'auto'): number | undefined => (JSON.parse(store.get(`thanes-quest:save:${slot}`) ?? 'null') as { state: { score: number } } | null)?.state.score,
    question: (): List | undefined => d.shell.modals.find((m): m is List => m.k === 'list' && m.items[0] === 'The one on this device'),
  };
  return d;
}
/** What the account has. */
const held = (slot = 'auto'): number | undefined => {
  const row = env.ACCOUNTS.sql.prepare('SELECT body FROM saves WHERE slot = ?').get(slot) as { body: string } | undefined;
  return row && (JSON.parse(row.body) as { state: { score: number } }).state.score;
};

describe('games kept in step', () => {
  it('follow the player from one device to another, and back', async () => {
    const [a, b] = [device(), device()];
    await a.load();
    expect(a.title()).toEqual(['Begin a new saga', 'Sign in to your saved game']);
    a.begin();
    a.shell.save('Slot 2', true);
    await a.signIn();
    expect([held(), held('Slot 2')]).toEqual([1, 1]);
    a.play(4);
    await a.wait();
    expect(held()).toBe(5);

    await b.load();
    await b.signIn();
    expect(b.title()).toEqual(['Begin a new saga', expect.stringMatching(/^Continue: .* renown$/)]);
    expect([b.score('safe'), b.score('Slot 2')]).toEqual([5, 1]);
    b.choose('Continue');
    expect(b.shell.sim.state.score).toBe(5);
    b.play(2);
    await b.wait();

    // The first is opened again: it has the second's game, and nobody has been asked anything.
    await a.load();
    expect(a.score()).toBe(7);
    expect(a.title()[1]).toMatch(/ renown$/);
    expect([a.question(), b.question()]).toEqual([undefined, undefined]);
    expect(KEPT.some((k) => a.score(k) !== undefined)).toBe(false);
  });

  it('are sent once a minute at most, and not at all when nothing has changed', async () => {
    const a = device();
    await a.load();
    a.begin();
    await a.signIn();
    a.line.sent = 0;
    for (let s = 0; s < 120; s += 5) {
      a.play(1);
      await a.wait(5000);
    }
    expect(a.line.sent).toBeLessThanOrEqual(3);
    await a.wait();
    expect(held()).toBe(a.score());
    a.line.sent = 0;
    // Kept again as it was, only later.
    a.shell.keep();
    await a.wait();
    await a.sync.look();
    expect(a.line.sent).toBe(0);
  });

  it('go on without a line, and catch up when there is one', async () => {
    const a = device();
    await a.load();
    a.begin();
    await a.signIn();
    a.line.cut = true;
    a.play(3);
    await a.wait();
    expect([a.sync.lost, a.score(), held()]).toEqual([true, 4, 1]);
    // Opened again, still with no line: signed in as far as anybody knows, and to be played as ever.
    await a.load();
    expect(a.shell.account.email).toBe('ann@test.test');
    a.choose('Continue');
    a.play(3);
    a.line.cut = false;
    await a.wait();
    await a.wait();
    expect([a.sync.lost, held()]).toEqual([false, 7]);
    expect(a.question()).toBeUndefined();
  });

  it('are not taken for two when only the answer was lost', async () => {
    const a = device();
    await a.load();
    a.begin();
    await a.signIn();
    a.play(3);
    a.line.deaf = true;
    await a.wait();
    expect(held()).toBe(4);
    a.line.deaf = false;
    a.play(3);
    await a.sync.look();
    expect([held(), a.question(), a.score('Kept 1')]).toEqual([7, undefined, undefined]);
  });

  /** Two devices that have both gone on from the same game. */
  async function parted() {
    const [a, b] = [device(), device()];
    await a.load();
    a.begin();
    await a.signIn();
    await b.load();
    await b.signIn();
    b.choose('Continue');
    b.line.cut = true;
    b.play(10);
    a.play(100);
    await a.wait();
    b.line.cut = false;
    await b.wait();
    await b.wait();
    return [a, b];
  }

  it('that have parted are for the player to choose between: this one', async () => {
    const [a, b] = await parted();
    const q = b.question()!;
    expect(q.title).toMatch(/gone on in two places/);
    expect(q.title).toMatch(/On this device: .* renown \(.+\)\.\n\nThe other: .* renown \(.+\)\./);
    b.choose('The one on this device');
    await b.sync['line'];
    expect([b.shell.sim.state.score, held(), held('Kept 1')]).toEqual([11, 11, 101]);
    await a.load();
    expect([a.score(), a.score('Kept 1')]).toEqual([11, 101]);
  });

  it('or the other', async () => {
    const [, b] = await parted();
    b.choose('The other one');
    await b.sync['line'];
    expect([b.shell.sim.state.score, b.score(), b.score('safe'), held(), held('Kept 1')]).toEqual([101, 101, 101, 101, 11]);
    // It is there to be gone back to.
    b.shell.modals = [];
    b.shell.submit('restore');
    expect((b.shell.modal as List).items.filter((i) => i.startsWith('Kept'))).toEqual([expect.stringMatching(/^Kept 1: .* renown/)]);
    expect(b.question()).toBeUndefined();
  });

  it('are put by on two devices side by side, with nothing asked about it', async () => {
    const [a, b] = await parted();
    b.choose('The one on this device');
    await b.sync['line'];
    // The first has not heard of any of that, and has put nothing by itself.
    a.play(1000);
    await a.wait();
    await a.wait();
    a.choose('The other one');
    await a.sync['line'];
    a.shell.modals = [];
    await a.wait();
    expect(a.question()).toBeUndefined();
    expect([a.score(), a.score('Kept 1'), a.score('Kept 2'), a.score('Kept 3')]).toEqual([11, 101, 1101, undefined]);
    expect([held(), held('Kept 1'), held('Kept 2'), held('Kept 3')]).toEqual([11, 101, 1101, undefined]);
    expect(a.sync.behind).toBe(false);
  });

  it('are never asked about in a fight, or over anything being read', async () => {
    const [a, b] = await parted();
    b.choose('The one on this device');
    await b.sync['line'];
    a.shell.message('Something being read.');
    a.play(1);
    a.shell.message('Something being read.');
    await a.wait();
    expect(a.question()).toBeUndefined();
    a.shell.modals = [];
    a.sync.tend();
    expect(a.question()).toBeDefined();
  });

  it('ask before a game being played is put down for one that has gone further elsewhere, and leave no litter', async () => {
    const [a, b] = [device(), device()];
    await a.load();
    a.begin();
    await a.signIn();
    await b.load();
    await b.signIn();
    b.choose('Continue');
    b.play(5);
    await b.wait();
    // The first was left open all this while, and is come back to.
    clock.now += 60_000;
    a.sync.back();
    await a.sync['line'];
    a.sync.tend();
    expect(a.question()!.title).toMatch(/gone on on another device/);
    a.choose('The other one');
    await a.sync['line'];
    expect([a.shell.sim.state.score, a.score('Kept 1')]).toEqual([6, undefined]);
  });

  it('keep the old saga when a new one is begun on a new device before signing in', async () => {
    const [a, b] = [device(), device()];
    await a.load();
    a.begin();
    a.play(50);
    await a.signIn();
    await b.load();
    b.begin();
    await b.signIn();
    b.sync.tend();
    b.choose('The one on this device');
    await b.sync['line'];
    expect([held(), held('Kept 1')]).toEqual([1, 51]);
  });

  it('stay where they are when the player signs out, and are sent nowhere after', async () => {
    const a = device();
    await a.load();
    a.begin();
    await a.signIn();
    await a.ask('POST', '/signout');
    a.sync.left();
    a.play(5);
    await a.wait();
    expect([a.score(), held()]).toEqual([6, 1]);
    // And come together again without a question, being the same saga gone on with? No: nobody can tell that it is.
    await a.signIn();
    a.sync.tend();
    expect(a.question()).toBeDefined();
  });

  it('come back in step when the account had let the browser go', async () => {
    const a = device();
    await a.load();
    a.begin();
    await a.signIn();
    env.ACCOUNTS.sql.exec('DELETE FROM sessions');
    a.play(5);
    await a.wait();
    expect(a.shell.account).toEqual({ on: true, email: null });
    expect(a.shell.noteText).toMatch(/You are signed out/);
    await a.load();
    expect(a.title()).toContain('Sign in to your saved game');
    await a.signIn();
    expect([held(), a.question()]).toEqual([6, undefined]);
  });

  it('are the same game whenever it was saved', () => {
    expect(markOf('{"v":1,"state":{"a":1},"at":5}')).toBe(markOf('{"v":1,"state":{"a":1},"at":6}'));
    expect(markOf('{"v":1,"state":{"a":1}}')).not.toBe(markOf('{"v":1,"state":{"a":2}}'));
    expect([markOf(null), markOf('broken')]).toEqual([null, null]);
  });
});

describe('the offer of an account', () => {
  /** Somebody in the village, sent out to Runa, with the game told whether there are accounts. */
  function sent(on = true, store = memoryStore(), email: string | null = null): Shell {
    const shell = new Shell(content, store, false, behaviours);
    shell.account = { on, email };
    shell.modals = [];
    shell.sim.state.flags[questKey('hearth')] = 2;
    shell.sim.enterRoom('village', 160, 150);
    return shell;
  }
  const offered = (shell: Shell, ticks = 1200): boolean => {
    for (let i = 0; i < ticks; i++) {
      shell.tick();
      const m = shell.modal;
      if (m?.k === 'list' && m.title.startsWith('Keep this game safe')) return true;
      if (m) shell.modals = [];
    }
    return false;
  };

  it('comes once, to somebody sent out to Runa, and never again', () => {
    const store = memoryStore();
    const shell = sent(true, store);
    expect(offered(shell)).toBe(true);
    (shell.modal as List).pick(1);
    shell.modals = [];
    expect(offered(shell)).toBe(false);
    expect(offered(sent(true, store))).toBe(false);
  });

  it('does not come before that, nor in the hall, nor while the girl is waiting, nor where there are no accounts, nor to somebody with one', () => {
    const early = sent();
    early.sim.state.flags[questKey('hearth')] = 1;
    const waiting = sent();
    waiting.sim.state.flags[questKey('hearth')] = 4;
    const hall = sent();
    hall.sim.enterRoom('hall', 160, 150);
    for (const shell of [early, waiting, hall, sent(false), sent(true, memoryStore(), 'ann@test.test')]) expect(offered(shell, 600)).toBe(false);
  });

  it('does not come in a fight', () => {
    const shell = sent();
    shell.sim.enterRoom('camp', 200, 150);
    const foe = shell.sim.rs.actors.find((a) => a.kind !== 'npc');
    expect(foe).toBeDefined();
    let near = false;
    for (let i = 0; i < 400; i++) {
      shell.tick();
      const m = shell.modal;
      if (m?.k === 'list' && m.title.startsWith('Keep')) near ||= !shell.sim.rs.actors.every((a) => a.act === 'dead');
      if (m) shell.modals = [];
    }
    expect(near).toBe(false);
  });

  it('is there for the asking: from the menu, and typed, where there are accounts', () => {
    const shell = sent();
    shell.settings.offered = true;
    shell.tick();
    shell.modals = [];
    shell.submit('sign in');
    expect(shell.modal?.k).toBe('account');
    // Every key belongs to the box, and Esc that strays past it puts it away.
    shell.keyDown('Enter');
    shell.press();
    expect(shell.modal?.k).toBe('account');
    shell.keyDown('Escape');
    expect(shell.modal).toBeUndefined();
    shell.keyDown('Escape');
    expect((shell.modal as List).items).toContain('Account');
    shell.modals = [];
    shell.account.on = false;
    shell.keyDown('Escape');
    expect((shell.modal as List).items).not.toContain('Account');
    shell.modals = [];
    shell.submit('sign in');
    expect(shell.modal?.k).not.toBe('account');
  });

  it('knows the ways people ask for it from lines that mean something else', () => {
    for (const line of ['account', 'My account', 'sign in', 'log in', 'login', 'sign up', 'sign out', 'delete my account', 'create an account']) expect(asksAccount(line), line).toBe(true);
    for (const line of ['sign', 'look at sign', 'read sign', 'sign register', 'take log', 'ask marta on account of tova', 'write name in register']) expect(asksAccount(line), line).toBe(false);
  });
});
