// The player's saved games, kept in step between this browser and their account (worker/account.ts).
//
// The browser's own copy is still the one that is played from and saved to: the game never waits for
// the network, and goes on as it always did with none. Some while after a game is saved here it is
// sent; and when the page is opened, or come back to, whatever another device has saved since is
// fetched. For each game this browser remembers which version of the account's it was last the same
// as, and a mark of what it was then. So it can tell a game that has only gone on here (send it), or
// only there (fetch it), from one that has gone on in both places, which nobody but the player can
// settle: they are asked, and the one they do not choose is put in a place of its own, never thrown away.

import { everyFrame } from './frames';
import { KEPT, type Shell } from './engine/shell';

export interface Store {
  get(k: string): string | null;
  set(k: string, v: string): void;
  /** Told of each thing the game puts in the store. */
  told?: (k: string) => void;
}
export interface Answer {
  /** 0 if there was no answer at all. */
  status: number;
  is: Record<string, unknown>;
}
export type Ask = (method: string, path: string, body?: string, parting?: boolean) => Promise<Answer>;

/** A game as the account lists it. */
interface There {
  slot: string;
  rev: number;
  label: string;
  at: number;
}
/** Which version of the account's a game here was last the same as; a mark of it as it then was; and one of what was last sent, in case no answer comes. */
interface Step {
  rev: number;
  mark: string;
  sent?: string;
}
interface Remembered {
  email: string | null;
  steps: Record<string, Step>;
  /** The account has let this browser go, and it has not been signed in again. */
  out?: boolean;
}
/** A game that awaits the player's word. `behind`: nothing new had been done here, and it is only that they are in the middle of playing it. */
type Moot = There & { behind: boolean };

const SAVE = 'thanes-quest:save:';
const MINE = 'thanes-quest:account';
/** Everything that is kept in step. ("Last safe place" goes with the latest, and is not sent by itself.) */
const SLOTS = ['auto', 'Slot 1', 'Slot 2', 'Slot 3', ...KEPT];
/** How long between one sending and the next, how soon after the player saves by hand, and how long before looking again on coming back, in milliseconds. */
const OFTEN = 60_000;
const SOON = 2_000;
const LOOK = 20_000;
/** The most a browser will send for a page that is being put away. */
const PARTING = 60_000;

/** Ask the server something; from this page alone, with whatever cookie it has. */
export const ask: Ask = async (method, path, body, parting) => {
  try {
    const res = await fetch(`/account${path}`, { method, body, credentials: 'same-origin', cache: 'no-store', keepalive: parting, ...(body ? { headers: { 'Content-Type': 'application/json' } } : {}) });
    return { status: res.status, is: (await res.json()) as Record<string, unknown> };
  } catch {
    return { status: 0, is: {} };
  }
};

/** A mark of what is in a saved game, whenever it was saved; null if it cannot be read. */
export function markOf(file: string | null): string | null {
  if (!file) return null;
  try {
    const { at: _, ...rest } = JSON.parse(file) as { at?: number };
    const s = JSON.stringify(rest);
    let [a, b] = [0xdeadbeef, 0x41c6ce57];
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return `${s.length.toString(36)}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
  } catch {
    return null;
  }
}

/** A game in a few words: what it is, and when it was saved. */
function words(label: string, at: number | undefined): string {
  // (The game's letters have only the plain space.)
  const when = at ? new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' ') : '';
  return `${label}${when ? ` (${when})` : ''}`;
}

export class Sync {
  /** When everything here was last known to be in the account, by the clock. */
  safeAt = 0;
  /** The last try did not get through. */
  lost = false;
  private mine: Remembered = { email: null, steps: {} };
  private line: Promise<unknown> = Promise.resolve();
  private waiting: Record<string, Moot> = {};
  private asking = false;
  private due = Infinity;
  private sentAt = -Infinity;
  private lookedAt = -Infinity;

  constructor(private shell: Shell, private store: Store, private ask: Ask, private now: () => number = () => Date.now()) {
    this.recall();
    store.told = (k) => {
      if (!shell.account.email || !k.startsWith(SAVE)) return;
      const slot = k.slice(SAVE.length);
      if (SLOTS.includes(slot)) this.due = Math.min(this.due, slot === 'auto' ? Math.max(this.now() + SOON, this.sentAt + OFTEN) : this.now() + SOON);
    };
  }

  /** What was remembered last: by this page, or by another of the game's open in the same browser. */
  private recall(): void {
    try {
      const m = JSON.parse(this.store.get(MINE) ?? 'null') as Remembered | null;
      if (m && typeof m === 'object') this.mine = { email: m.email ?? null, steps: m.steps ?? {}, out: !!m.out };
    } catch {
      // As if nobody had ever signed in here.
    }
  }

  /** Are there accounts here, and is anybody signed in to one? */
  async open(): Promise<void> {
    const { status, is } = await this.ask('GET', '');
    if (status !== 200 || !is.on) {
      // With no answer, whoever was signed in still is, as far as anybody can tell.
      const email = status === 200 || this.mine.out ? null : this.mine.email;
      this.shell.account = { on: !!email, email };
      this.lost = status !== 200;
    } else if (typeof is.email === 'string') return this.entered(is.email);
    else {
      this.shell.account = { on: true, email: null };
      if (this.mine.email && !this.mine.out) this.out();
    }
    this.shell.retitle();
  }

  /** Somebody has signed in. */
  async entered(email: string): Promise<void> {
    this.mine = { email, steps: this.mine.email === email ? this.mine.steps : {} };
    this.remember();
    this.shell.account = { on: true, email };
    this.shell.retitle();
    await this.look();
  }

  /** Signed out, by the player's own choice: the games stay where they are, and are sent nowhere. */
  left(): void {
    this.mine = { email: null, steps: {} };
    this.shut();
  }

  /** The account has shut the door on this browser, which is no doing of the player's: say so, and keep the place for when they come back. */
  private out(): void {
    this.shell.remark('accountOut');
    this.mine.out = true;
    this.shut();
  }

  private shut(): void {
    this.remember();
    this.waiting = {};
    this.due = Infinity;
    this.safeAt = 0;
    this.shell.account = { on: true, email: null };
    this.shell.retitle();
  }

  /** Bring both sides level: one at a time, however often it is asked for. */
  look(): Promise<void> {
    this.lookedAt = this.sentAt = this.now();
    this.due = Infinity;
    return this.next(async () => {
      if (!this.shell.account.email) return;
      const { status, is } = await this.ask('GET', '/saves');
      if (!this.heard(status)) return;
      const there = is.saves as There[];
      for (const slot of SLOTS) await this.level(slot, there.find((t) => t.slot === slot));
      this.done();
    });
  }

  /** Send whatever has changed here. `parting`: the page is being put away, and this may be the last chance. */
  send(parting = false): Promise<void> {
    this.due = Infinity;
    this.sentAt = this.now();
    return this.next(async () => {
      if (!this.shell.account.email) return;
      for (const slot of SLOTS) if (!this.waiting[slot] && this.changed(slot)) await this.put(slot, this.mine.steps[slot]?.rev ?? 0, false, parting);
      this.done();
    });
  }

  /** Called often: send, look or ask, if it is time to. */
  tend(): void {
    if (!this.shell.account.email) return;
    if (this.now() >= this.due) void (this.lost ? this.look() : this.send());
    const slot = Object.keys(this.waiting)[0];
    if (slot && !this.asking && !this.lost && this.shell.mayAsk) this.which(slot, this.waiting[slot]);
  }

  /** The page has been come back to, or the line has. */
  back(): void {
    if (this.shell.account.email ? this.now() - this.lookedAt >= LOOK : this.lost) void (this.shell.account.email ? this.look() : this.open());
  }

  /** Is anything here that is not in the account as it is? */
  get behind(): boolean {
    return SLOTS.some((s) => this.changed(s));
  }

  private next(f: () => Promise<void>): Promise<void> {
    const p = this.line.then(() => (this.recall(), f())).catch((e: unknown) => {
      // The browser would not keep something, most likely. The game itself has not been touched.
      this.lost = true;
      this.shell.trouble('save', e);
    });
    this.line = p;
    return p;
  }

  private read(slot: string): string | null {
    return this.store.get(SAVE + slot);
  }
  /** Put a game in its place without its being taken for one just played. */
  private write(slot: string, body: string): void {
    const { told } = this.store;
    this.store.told = undefined;
    try {
      this.store.set(SAVE + slot, body);
      // What to go back to after a fight lost must be of the same saga.
      if (slot === 'auto') this.store.set(`${SAVE}safe`, body);
    } finally {
      this.store.told = told;
    }
  }
  private remember(): void {
    try {
      const { told } = this.store;
      this.store.told = undefined;
      this.store.set(MINE, JSON.stringify(this.mine));
      this.store.told = told;
    } catch {
      // Then it is worked out again the next time.
    }
  }
  private step(slot: string, step: Step): void {
    this.mine.steps[slot] = step;
    this.remember();
  }
  private changed(slot: string): boolean {
    const mark = markOf(this.read(slot));
    return !!mark && mark !== this.mine.steps[slot]?.mark;
  }

  /** What to make of an answer: true if it is one to go on from. */
  private heard(status: number): boolean {
    if (status === 401) {
      this.out();
      return false;
    }
    this.lost = status !== 200;
    // Tried again in a while. (`tend` and the browser's own word that the line is back both see to it.)
    if (this.lost) this.due = Math.min(this.due, this.now() + OFTEN);
    return !this.lost;
  }
  private done(): void {
    if (!this.lost && this.shell.account.email && !Object.keys(this.waiting).length && !this.behind) this.safeAt = this.now();
  }

  /** One game, here and there. */
  private async level(slot: string, there: There | undefined): Promise<void> {
    if (!this.shell.account.email || this.waiting[slot]) return;
    const here = markOf(this.read(slot));
    const step = this.mine.steps[slot];
    if (!there) return void (here && (await this.put(slot, 0)));
    if (step?.rev === there.rev) return void (here && here !== step.mark && (await this.put(slot, step.rev)));
    const body = await this.fetch(slot);
    if (!body) return;
    const mark = markOf(body.body);
    // (It may have been played on while the answer was on its way.)
    const mine = markOf(this.read(slot));
    if (mark === mine) return this.step(slot, { rev: body.rev, mark: mine! });
    // The account has what was sent from here, though word of that never came: this has only gone on since.
    if (step?.sent && step.sent === mark) {
      this.step(slot, { rev: body.rev, mark });
      return this.put(slot, body.rev);
    }
    const untouched = !mine || mine === step?.mark;
    if (untouched && !(slot === 'auto' && this.shell.playing)) {
      this.write(slot, body.body);
      this.step(slot, { rev: body.rev, mark: mark! });
      return this.shell.retitle();
    }
    // (Two devices have each put a game by in the same place: there is room for both, and nothing to ask.)
    if (KEPT.includes(slot)) {
      const ours = this.read(slot)!;
      this.write(slot, body.body);
      this.step(slot, { rev: body.rev, mark: mark! });
      const to = this.aside(ours);
      return this.put(to, this.mine.steps[to]?.rev ?? 0, true);
    }
    this.waiting[slot] = { ...there, behind: untouched && !!mine };
  }

  private async fetch(slot: string): Promise<{ rev: number; body: string } | null> {
    const { status, is } = await this.ask('GET', `/saves/${encodeURIComponent(slot)}`);
    return this.heard(status) && markOf(is.body as string) ? (is as { rev: number; body: string }) : null;
  }

  private async put(slot: string, on: number, over = false, parting = false): Promise<void> {
    const body = this.read(slot);
    const mark = markOf(body);
    if (!body || !mark) return;
    const step = this.mine.steps[slot];
    this.step(slot, { ...(step ?? { rev: on, mark: '' }), sent: mark });
    const { status, is } = await this.ask('PUT', `/saves/${encodeURIComponent(slot)}?on=${on}${over ? '&over=1' : ''}`, body, parting && body.length < PARTING);
    if (!this.shell.account.email) return;
    if (status === 200) return void ((this.lost = false), this.step(slot, { rev: is.rev as number, mark }));
    if (status === 409) return this.level(slot, (is.saves as There[]).find((t) => t.slot === slot));
    // A game the account will not have (one from long ago, say) is not offered it again until it changes.
    if (status === 400) return this.step(slot, { rev: on, mark });
    this.heard(status);
  }

  /** Ask the player which it is to be. */
  private which(slot: string, there: Moot): void {
    this.asking = true;
    const { shell } = this;
    if (slot === 'auto' && shell.playing) shell.keep();
    const file = this.read(slot);
    let here = 'a saga just begun';
    if (markOf(file)) {
      const f = JSON.parse(file!) as { label: string; at?: number };
      here = words(f.label, f.at);
    }
    const { behind } = there;
    const what = slot !== 'auto' ? `Two different games are saved as ${slot}. Which is it to be?` : behind ? 'Your saga has gone on on another device. Which will you go on with?' : 'Your saga has gone on in two places. Which will you go on with?';
    const left = behind ? 'If you stay with this one, the other is kept, under Restore.' : 'The one you leave is kept, under Restore.';
    shell.askWhich(`${what}\n\nOn this device: ${here}.\n\nThe other: ${words(there.label, there.at)}.\n\n${left}`, (other) => {
      void this.next(() => this.settle(slot, other, behind)).finally(() => (this.asking = false));
    });
  }

  private async settle(slot: string, other: boolean, behind: boolean): Promise<void> {
    const got = await this.fetch(slot);
    // (With no answer now, it is asked again when there is one.)
    if (!got) return;
    const { shell } = this;
    if (slot === 'auto' && shell.playing) shell.keep();
    const here = this.read(slot);
    const mark = markOf(here);
    delete this.waiting[slot];
    if (!other) {
      this.aside(got.body);
      this.step(slot, { rev: got.rev, mark: '' });
      await this.put(slot, got.rev, true);
    } else {
      // (One that is only an earlier page of the same saga is no loss.)
      if (mark && !behind) this.aside(here!);
      const playing = shell.playing;
      this.write(slot, got.body);
      this.step(slot, { rev: got.rev, mark: markOf(got.body)! });
      if (slot === 'auto' && playing) shell.goOnWith(slot);
      shell.retitle();
    }
    for (const k of KEPT) if (!this.waiting[k] && this.changed(k)) await this.put(k, this.mine.steps[k]?.rev ?? 0, true);
    this.done();
  }

  /** Put a game by, in the first place for it that is free; or with none, in the one put by longest ago, which the account still has. */
  private aside(body: string): string {
    const at = (k: string): number => (JSON.parse(this.read(k)!) as { at?: number }).at ?? 0;
    const free = KEPT.find((k) => !markOf(this.read(k)) && !this.mine.steps[k]) ?? [...KEPT].sort((a, b) => at(a) - at(b))[0];
    this.write(free, body);
    return free;
  }
}

/** Keep it going for as long as the page is up. */
export function keepInStep(shell: Shell, store: Store): Sync {
  const sync = new Sync(shell, store, ask);
  void sync.open();
  everyFrame(() => sync.tend());
  const away = (): void => {
    if (shell.account.email && sync.behind) void sync.send(true);
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : sync.back()));
  window.addEventListener('pagehide', away);
  // (Looked away from, though still on the screen: they may be on their way to another device.)
  window.addEventListener('blur', away);
  window.addEventListener('online', () => sync.back());
  return sync;
}
