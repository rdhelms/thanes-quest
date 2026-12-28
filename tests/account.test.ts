// Accounts, from the server's side (worker/account.ts): the real SQL, run on the real tables.

import { beforeEach, describe, expect, it } from 'vitest';
import { account, address, CODE_LASTS, LIMITS, TRIES } from '../worker/account';
import { memoryDatabase } from './database';

const HOME = 'https://game.test';
const DAY = 86_400_000;
const save = (label = 'The Village, 5 renown', at = 1000, extra: object = {}): string => JSON.stringify({ v: 1, content: 2, label, state: { v: 1, ...extra }, at });

function server() {
  const mail: { to: string; subject: string; text: string }[] = [];
  const db = memoryDatabase();
  const env = { ACCOUNTS: db, CODE_KEY: 'key', OWNER_EMAIL: 'owner@test.test', EMAIL: { send: async (m: { to: string; subject: string; text: string }) => void mail.push(m) } };
  const clock = { now: 1_800_000_000_000 };
  /** A browser: it keeps its cookie, and says where its requests are from. */
  const browser = (ip = '192.0.2.1') => {
    let cookie = '';
    const ask = async (method: string, path = '', body?: unknown, headers: Record<string, string> = { origin: HOME }) => {
      const request = new Request(`${HOME}/account${path}`, { method, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
      const all = new Headers({ 'cf-connecting-ip': ip, ...headers });
      // (Set by hand: a Request made here will not carry an Origin or a cookie given to it.)
      const get = (k: string): string | null => (k === 'cookie' ? cookie || null : all.get(k));
      Object.defineProperty(request, 'headers', { value: { get } });
      const waits: Promise<unknown>[] = [];
      const res = await account(request, env, (p) => waits.push(p), clock.now);
      await Promise.all(waits);
      const set = res.headers.get('set-cookie');
      if (set) cookie = /Max-Age=0/.test(set) ? '' : set.split(';')[0];
      return { status: res.status, set, is: (await res.json()) as Record<string, any> };
    };
    const signIn = async (email: string) => {
      const { is } = await ask('POST', '/code', { email });
      return ask('POST', '/verify', { id: is.id, code: mail.filter((m) => m.to === address(email)).at(-1)!.text.match(/\d{6}/)![0] });
    };
    return { ask, signIn };
  };
  const rows = (table: string): number => Number((db.sql.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n);
  return { mail, db, env, clock, browser, rows };
}
let s: ReturnType<typeof server>;
beforeEach(() => void (s = server()));

describe('signing in', () => {
  it('sends a code, takes it once, and keeps whoever sent it signed in', async () => {
    const b = s.browser();
    expect((await b.ask('GET')).is).toEqual({ on: true });
    const { is, set } = await b.signIn('ann@test.test');
    expect(is).toEqual({ on: true, email: 'ann@test.test', news: false });
    expect(set).toMatch(/^__Host-thane=[0-9a-f]{64}; .*Path=\/; Secure; HttpOnly; SameSite=Lax$/);
    expect((await b.ask('GET')).is.email).toBe('ann@test.test');
    expect((await b.ask('POST', '/signout')).is).toEqual({ on: true });
    expect((await b.ask('GET')).is).toEqual({ on: true });
    expect(s.rows('sessions')).toBe(0);
  });

  it('tells the owner of a new account, once, and nobody of an old one', async () => {
    await s.browser().signIn('ann@test.test');
    await s.browser().signIn(' Ann@Test.test ');
    expect(s.mail.filter((m) => m.to === 'owner@test.test').map((m) => m.text)).toEqual(["ann@test.test has made an account in Thane's Quest.\n\nAccounts so far: 1."]);
    expect(s.rows('users')).toBe(1);
  });

  it('answers alike for an address with an account and one without', async () => {
    await s.browser().signIn('ann@test.test');
    const [a, b] = [await s.browser().ask('POST', '/code', { email: 'ann@test.test' }), await s.browser().ask('POST', '/code', { email: 'new@test.test' })];
    expect([a.status, Object.keys(a.is)]).toEqual([b.status, Object.keys(b.is)]);
  });

  it('refuses a code that is wrong, spent, too old, or tried too often, and one asked for by another page', async () => {
    const b = s.browser();
    const ask = async () => {
      const { is } = await b.ask('POST', '/code', { email: 'ann@test.test' });
      return { id: is.id as string, code: s.mail.at(-1)!.text.match(/\d{6}/)![0] };
    };
    const wrong = (code: string): string => (code === '000000' ? '000001' : '000000');
    const one = await ask();
    expect((await b.ask('POST', '/verify', { ...one, code: wrong(one.code) })).is).toEqual({ why: 'wrong' });
    expect((await b.ask('POST', '/verify', { ...one, id: 'f'.repeat(64) })).is).toEqual({ why: 'over' });
    // (Spaces and dashes in it are nobody's mistake.)
    expect((await b.ask('POST', '/verify', { ...one, code: `${one.code.slice(0, 3)} ${one.code.slice(3)}` })).status).toBe(200);
    expect((await b.ask('POST', '/verify', one)).is).toEqual({ why: 'over' });
    const two = await ask();
    s.clock.now += CODE_LASTS + 1;
    expect((await b.ask('POST', '/verify', two)).is).toEqual({ why: 'over' });
    const three = await ask();
    for (let i = 1; i <= TRIES; i++) expect((await b.ask('POST', '/verify', { ...three, code: wrong(three.code) })).is).toEqual({ why: i < TRIES ? 'wrong' : 'over' });
    expect((await b.ask('POST', '/verify', three)).is).toEqual({ why: 'over' });
  });

  it('keeps no code and no session as it was given out', async () => {
    const b = s.browser();
    const { is } = await b.ask('POST', '/code', { email: 'ann@test.test' });
    const code = s.mail.at(-1)!.text.match(/\d{6}/)![0];
    expect(JSON.stringify(s.db.sql.prepare('SELECT * FROM codes').all())).not.toMatch(new RegExp(`${code}|${is.id}`));
    const { set } = await b.ask('POST', '/verify', { id: is.id, code });
    expect(JSON.stringify(s.db.sql.prepare('SELECT * FROM sessions').all())).not.toContain(set!.split(/[=;]/)[1]);
  });

  it('sends so many codes to an address, from a place, and in a day, and no more', async () => {
    const status = async (email: string, ip: string): Promise<number> => (await s.browser(ip).ask('POST', '/code', { email })).status;
    for (let i = 0; i < LIMITS.codesEach[0]; i++) expect(await status('ann@test.test', `192.0.2.${i}`)).toBe(200);
    expect(await status('ann@test.test', '192.0.2.99')).toBe(429);
    // The long kind of address: a household has more of them than can be counted.
    for (let i = 0; i < LIMITS.codesFrom[0]; i++) expect(await status(`a${i}@test.test`, `2001:db8:1:2:${i}::1`)).toBe(200);
    expect(await status('b@test.test', '2001:db8:1:2::9')).toBe(429);
    let sent = s.mail.length;
    for (let i = 0; sent < LIMITS.codesAll[0]; i++, sent++) expect(await status(`c${i}@test.test`, `198.51.100.${i}`)).toBe(200);
    const late = await s.browser('203.0.113.1').ask('POST', '/code', { email: 'd@test.test' });
    expect([late.status, late.is.why, s.mail.length]).toEqual([429, 'busy', LIMITS.codesAll[0]]);
    s.clock.now += DAY + 1;
    expect(await status('ann@test.test', '203.0.113.1')).toBe(200);
    expect(s.rows('codes')).toBe(1);
  });

  it('knows an address from what is not one', () => {
    for (const a of ['a@b.co', 'first.last+tag@sub.example.org']) expect(address(a)).toBe(a);
    for (const a of ['', 'a', 'a@b', 'a b@c.co', 'a@b.co, c@d.co', '<a@b.co>', 'a@b.co\nBcc: c@d.co', 7, null]) expect(address(a)).toBeNull();
  });

  it('says there are no accounts where there is nowhere to keep them, or no way to send a code', async () => {
    for (const without of ['ACCOUNTS', 'CODE_KEY', 'EMAIL']) {
      const res = await account(new Request(`${HOME}/account`), { ...s.env, [without]: undefined }, () => {});
      expect(await res.json()).toEqual({ on: false });
    }
  });

  it('changes nothing for a page of any other site, or one that does not say', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    for (const headers of [{ origin: 'https://elsewhere.test' }, { origin: 'null' }, {}] as Record<string, string>[])
      for (const [method, path] of [['DELETE', ''], ['POST', '/signout'], ['POST', '/code'], ['PUT', '/saves/auto?on=0']]) expect((await b.ask(method, path, method === 'DELETE' ? undefined : save(), headers)).status).toBe(403);
    expect((await b.ask('GET')).is.email).toBe('ann@test.test');
  });

  it('lasts while it is used, and not much longer', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    s.clock.now += 100 * DAY;
    expect((await b.ask('GET')).set).toMatch(/^__Host-thane=[0-9a-f]{64}/);
    s.clock.now += 100 * DAY;
    expect((await b.ask('GET')).is.email).toBe('ann@test.test');
    s.clock.now += 181 * DAY;
    expect((await b.ask('GET')).is).toEqual({ on: true });
  });
});

describe('the games kept', () => {
  it('keeps a game and gives it back as it was', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    expect((await b.ask('PUT', '/saves/auto?on=0', save())).is).toEqual({ rev: 1 });
    expect((await b.ask('PUT', '/saves/Slot%201?on=0', save('The Tarn, 9 renown'))).is).toEqual({ rev: 1 });
    expect((await b.ask('GET', '/saves')).is.saves).toEqual([
      { slot: 'Slot 1', rev: 1, label: 'The Tarn, 9 renown', at: 1000 },
      { slot: 'auto', rev: 1, label: 'The Village, 5 renown', at: 1000 },
    ]);
    expect((await b.ask('GET', '/saves/auto')).is).toEqual({ rev: 1, body: save() });
  });

  it('refuses a game that goes on from an older one than it has, and says what it has', async () => {
    const [a, b] = [s.browser(), s.browser()];
    await a.signIn('ann@test.test');
    await b.signIn('ann@test.test');
    await a.ask('PUT', '/saves/auto?on=0', save('one'));
    expect((await b.ask('PUT', '/saves/auto?on=0', save('two'))).status).toBe(409);
    // Both at once, from the same one: one of them is kept, and the other told.
    const both = await Promise.all([a.ask('PUT', '/saves/auto?on=1', save('three')), b.ask('PUT', '/saves/auto?on=1', save('four'))]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(both.find((r) => r.status === 409)!.is).toEqual({ why: 'moved', saves: [{ slot: 'auto', rev: 2, label: 'three', at: 1000 }] });
  });

  it('puts by a game written over by choice, and one a day of the rest, and only so many', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    const put = (on: number, over = '') => b.ask('PUT', `/saves/auto?on=${on}${over}`, save(`${on + 1}`));
    const kept = (): string[] => (s.db.sql.prepare('SELECT label FROM save_versions ORDER BY rev').all() as { label: string }[]).map((r) => r.label);
    for (let i = 0; i < 4; i++) await put(i);
    expect(kept()).toEqual(['1']);
    await put(4, '&over=1');
    expect(kept()).toEqual(['1', '4']);
    // Refused, it changes nothing.
    expect((await put(2, '&over=1')).status).toBe(409);
    expect(kept()).toEqual(['1', '4']);
    for (let i = 5; i < 12; i++) {
      s.clock.now += DAY;
      await put(i);
    }
    expect(kept()).toEqual(['7', '8', '9', '10', '11']);
  });

  it('takes nothing that is not a saved game, nor one too large, nor for a place there is none of', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    for (const body of ['', 'nonsense', '[]', '{}', '{"v":2,"label":"a","state":{"v":1}}', save('x'.repeat(201))]) expect((await b.ask('PUT', '/saves/auto?on=0', body || '""')).status).toBe(400);
    expect((await b.ask('PUT', '/saves/auto?on=0', save('a', 1, { x: 'x'.repeat(600_000) }))).status).toBe(400);
    for (const slot of ['safe', 'Slot%204', '..', 'auto/x', '%']) expect((await b.ask('PUT', `/saves/${slot}?on=0`, save())).status).toBe(404);
    for (const on of ['', '?on=-1', '?on=x']) expect((await b.ask('PUT', `/saves/auto${on}`, save())).status).toBe(400);
    expect(s.rows('saves')).toBe(0);
  });

  it('is each player\'s own, and nobody\'s who is not signed in', async () => {
    const [ann, bob, none] = [s.browser(), s.browser(), s.browser()];
    await ann.signIn('ann@test.test');
    await bob.signIn('bob@test.test');
    await ann.ask('PUT', '/saves/auto?on=0', save('hers'));
    expect((await bob.ask('GET', '/saves')).is).toEqual({ saves: [] });
    expect((await bob.ask('GET', '/saves/auto')).status).toBe(404);
    expect((await bob.ask('PUT', '/saves/auto?on=1', save('his'))).status).toBe(409);
    expect((await ann.ask('GET', '/saves/auto')).is.body).toBe(save('hers'));
    for (const [method, path] of [['GET', '/saves'], ['GET', '/saves/auto'], ['PUT', '/saves/auto?on=0'], ['PATCH', ''], ['DELETE', '']]) expect((await none.ask(method, path)).status).toBe(401);
  });

  it('is all gone, with the account, when the player says so, and nobody else\'s is', async () => {
    const [ann, bob] = [s.browser(), s.browser()];
    await ann.signIn('ann@test.test');
    await bob.signIn('bob@test.test');
    for (const b of [ann, bob]) for (const on of [0, 1]) await b.ask('PUT', `/saves/auto?on=${on}`, save());
    await ann.ask('POST', '/code', { email: 'ann@test.test' });
    expect((await ann.ask('DELETE')).is).toEqual({ on: true });
    expect(['users', 'sessions', 'saves', 'save_versions', 'codes'].map(s.rows)).toEqual([1, 1, 1, 1, 0]);
    expect((await ann.ask('GET')).is).toEqual({ on: true });
    expect((await bob.ask('GET', '/saves')).is.saves).toHaveLength(1);
  });

  it('writes down who wants to hear of new things, and stops when told to', async () => {
    const b = s.browser();
    await b.signIn('ann@test.test');
    expect((await b.ask('PATCH', '', { news: true })).is.news).toBe(true);
    expect((await b.ask('GET')).is.news).toBe(true);
    expect((await b.ask('PATCH', '', { news: false })).is.news).toBe(false);
    expect((await b.ask('PATCH', '', { news: 'yes' })).status).toBe(400);
  });
});
