// Optional accounts: an email address, a six-figure code sent to it, and the player's saved games.
// Nobody needs one to play. Everything here is under /account on the game's own address, so the
// cookie that keeps somebody signed in is the game's own and no other site's.
//
// What is kept is in migrations/, and what the player is told of it in public/privacy.html: change
// one with the other. The browser's half is src/account.ts (the box) and src/sync.ts (the games).

interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>;
}
interface Mail {
  send(m: { from: { email: string; name: string }; to: string; replyTo?: string; subject: string; text: string }): Promise<unknown>;
}
export interface AccountEnv {
  /** Without all three of these there are no accounts, and the game does not speak of them. */
  ACCOUNTS?: Database;
  EMAIL?: Mail;
  CODE_KEY?: string;
  /** Who hears of each new account. Absent: nobody. */
  OWNER_EMAIL?: string;
  /** `log`, in development only: codes are printed, and not sent. */
  DEV_MAIL?: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CODE_LASTS = 10 * MINUTE;
export const TRIES = 5;
const SESSION_LASTS = 180 * DAY;
const COOKIE = '__Host-thane';
/** The largest saved game taken: many times the largest there has been. */
export const MOST_BYTES = 512 * 1024;
/** How many earlier versions of a saved game are kept, and how far apart. */
const VERSIONS = 5;
const APART = 20 * HOUR;
/** The games that may be kept: the latest, the player's three, and those set aside when two devices disagreed. */
const SLOT = /^(?:auto|Slot [1-3]|Kept [1-9])$/;
/** How often things may be done. The last is for the whole game: the email allowance is shared with daventry.io. */
export const LIMITS = {
  codesEach: [5, HOUR], codesFrom: [20, HOUR], codesAll: [100, DAY], triesFrom: [60, HOUR], saves: [40, MINUTE],
} as const;

const FROM = { email: 'thanes-quest@daventry.io', name: "Thane's Quest" };
const REPLY_TO = 'hello@daventry.io';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
/** A refusal: a word the page goes by. */
const no = (status: number, why: string, more: object = {}): Response => json({ why, ...more }, status);

const hex = (b: ArrayBuffer | Uint8Array): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const random = (bytes: number): string => hex(crypto.getRandomValues(new Uint8Array(bytes)));
const hash = async (s: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** Hashed with a key: a code has too few figures in it, and an address too few forms, for a plain hash to hide. */
async function sealed(key: string, s: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(s)));
}
/** Six figures, every one of the million as likely as another. */
function figures(): string {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n);
  while (n[0] >= 4_294_000_000);
  return String(n[0] % 1_000_000).padStart(6, '0');
}

export function address(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>",;:\\()[\]]+@[^\s@<>",;:\\()[\]]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

/** Where a request is from, for counting: one address, or for the long kind the household it belongs to. */
function origin(request: Request): string {
  const ip = request.headers.get('cf-connecting-ip') ?? '';
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const whole = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return whole.slice(0, 4).join(':');
}

/** Count one more of something, and say whether that is still within the limit. */
async function within(db: Database, key: string, [most, per]: readonly [number, number], now: number): Promise<boolean> {
  const row = await db.prepare(
    `INSERT INTO limits (key, n, ends) VALUES (?1, 1, ?2)
     ON CONFLICT (key) DO UPDATE SET n = CASE WHEN ends <= ?3 THEN 1 ELSE n + 1 END, ends = CASE WHEN ends <= ?3 THEN ?2 ELSE ends END
     RETURNING n`,
  ).bind(key, now + per, now).first<{ n: number }>();
  return !!row && row.n <= most;
}

/** A small JSON body; null if it is not one, or is longer than it may be. */
async function read(request: Request, most: number): Promise<{ text: string; value: Record<string, unknown> } | null> {
  if (Number(request.headers.get('content-length') ?? 0) > most || !request.body) return null;
  // (Read no further than it may go: a length can be left out, or be untrue.)
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let [text, size] = ['', 0];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? { text, value: value as Record<string, unknown> } : null;
  } catch {
    return null;
  }
}

interface User {
  id: string;
  email: string;
  news: number | null;
}
interface Session {
  user: User;
  id: string;
  /** The cookie sent again, to last as long again. */
  again?: string;
}

const cookie = (value: string, lasts: number): string => `${COOKIE}=${value}; Max-Age=${Math.floor(lasts / 1000)}; Path=/; Secure; HttpOnly; SameSite=Lax`;

async function whose(db: Database, request: Request, now: number): Promise<Session | null> {
  const token = new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(request.headers.get('cookie') ?? '')?.[1];
  if (!token) return null;
  const id = await hash(token);
  const row = await db.prepare(
    'SELECT u.id, u.email, u.news, s.seen FROM sessions s JOIN users u ON u.id = s.user WHERE s.id = ?1 AND s.ends > ?2',
  ).bind(id, now).first<User & { seen: number }>();
  if (!row) return null;
  const { seen, ...user } = row;
  if (now - seen < DAY) return { user, id };
  await db.batch([
    db.prepare('UPDATE sessions SET seen = ?1, ends = ?2 WHERE id = ?3').bind(now, now + SESSION_LASTS, id),
    db.prepare('UPDATE users SET seen = ?1 WHERE id = ?2').bind(now, user.id),
  ]);
  return { user, id, again: cookie(token, SESSION_LASTS) };
}

/** What the page is told of who is signed in. */
const about = (user: User): object => ({ on: true, email: user.email, news: user.news !== null });

async function post(env: AccountEnv, to: string, subject: string, text: string): Promise<void> {
  if (env.DEV_MAIL === 'log') return console.log(`[to ${to}] ${subject}\n${text}`);
  await env.EMAIL!.send({ from: FROM, to, replyTo: REPLY_TO, subject, text });
}

/** Send a code. The answer is the same whether or not the address has an account. */
async function askCode(request: Request, env: AccountEnv, db: Database, now: number): Promise<Response> {
  const email = address((await read(request, 4096))?.value.email);
  if (!email) return no(400, 'email');
  const key = env.CODE_KEY!;
  // The narrowest first: whoever is refused by one uses up nothing of the next.
  if (!(await within(db, `from:${await sealed(key, origin(request))}`, LIMITS.codesFrom, now))) return no(429, 'often');
  if (!(await within(db, `to:${await sealed(key, email)}`, LIMITS.codesEach, now))) return no(429, 'often');
  if (!(await within(db, 'codes', LIMITS.codesAll, now))) {
    console.error('accounts: no more codes today');
    return no(429, 'busy');
  }
  const [id, code] = [random(32), figures()];
  await db.batch([
    db.prepare('DELETE FROM codes WHERE ends <= ?1').bind(now),
    db.prepare('DELETE FROM sessions WHERE ends <= ?1').bind(now),
    db.prepare('DELETE FROM limits WHERE ends <= ?1').bind(now),
    db.prepare('INSERT INTO codes (id, email, code, ends) VALUES (?1, ?2, ?3, ?4)').bind(await hash(id), email, await sealed(key, `${id}:${code}`), now + CODE_LASTS),
  ]);
  try {
    await post(env, email, `${code} is your Thane's Quest code`, `Your code for Thane's Quest is:\n\n${code}\n\nType it into the game. It works once, for ten minutes.\n\nIf you did not ask for it, somebody may have mistyped their address, and you can ignore this.`);
  } catch (e) {
    console.error('accounts: a code could not be sent', e);
    return no(502, 'unsent');
  }
  return json({ id });
}

/** Take a code, and sign its sender in: to a new account, if the address has none. */
async function enter(request: Request, env: AccountEnv, db: Database, now: number, later: (p: Promise<unknown>) => void): Promise<Response> {
  const { id, code } = (await read(request, 4096))?.value ?? {};
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id) || typeof code !== 'string') return no(400, 'code');
  if (!(await within(db, `tries:${await sealed(env.CODE_KEY!, origin(request))}`, LIMITS.triesFrom, now))) return no(429, 'often');
  const row = await hash(id);
  // Counted before it is looked at, in one step, so that many tries at once are no way past the count.
  const asked = await db.prepare('UPDATE codes SET tries = tries + 1 WHERE id = ?1 AND ends > ?2 AND tries < ?3 RETURNING email, code, tries')
    .bind(row, now, TRIES).first<{ email: string; code: string; tries: number }>();
  if (!asked) return no(400, 'over');
  if ((await sealed(env.CODE_KEY!, `${id}:${code.replace(/\D/g, '')}`)) !== asked.code) return no(400, asked.tries >= TRIES ? 'over' : 'wrong');
  // Used up: by whichever of two came first.
  if (!(await db.prepare('DELETE FROM codes WHERE id = ?1').bind(row).run()).meta.changes) return no(400, 'over');
  const made = await db.prepare('INSERT INTO users (id, email, made, seen) VALUES (?1, ?2, ?3, ?3) ON CONFLICT (email) DO NOTHING').bind(random(16), asked.email, now).run();
  const user = (await db.prepare('SELECT id, email, news FROM users WHERE email = ?1').bind(asked.email).first<User>())!;
  const token = random(32);
  await db.prepare('INSERT INTO sessions (id, user, made, seen, ends) VALUES (?1, ?2, ?3, ?3, ?4)').bind(await hash(token), user.id, now, now + SESSION_LASTS).run();
  if (made.meta.changes && env.OWNER_EMAIL) {
    const { n } = (await db.prepare('SELECT count(*) AS n FROM users').first<{ n: number }>())!;
    later(post(env, env.OWNER_EMAIL, "A new account in Thane's Quest", `${user.email} has made an account in Thane's Quest.\n\nAccounts so far: ${n}.`).catch((e) => console.error('accounts: no word sent of a new one', e)));
  }
  return json(about(user), 200, { 'Set-Cookie': cookie(token, SESSION_LASTS) });
}

interface Kept {
  slot: string;
  rev: number;
  label: string;
  at: number;
}

const list = async (db: Database, user: string): Promise<Kept[]> =>
  (await db.prepare('SELECT slot, rev, label, at FROM saves WHERE user = ?1 ORDER BY slot').bind(user).all<Kept>()).results;

/**
 * Keep a game: `?on=` is the version it goes on from (0 for none). If the account has gone on from there
 * already, on another device, it is refused, and the page asks the player which it is to be; having
 * been told, it comes again with the version now there and `&over`, and that one is put by.
 */
async function keep(request: Request, db: Database, user: string, slot: string, now: number): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const on = Number(query.get('on') ?? NaN);
  if (!Number.isSafeInteger(on) || on < 0) return no(400, 'on');
  if (!(await within(db, `saves:${user}`, LIMITS.saves, now))) return no(429, 'often');
  const sent = await read(request, MOST_BYTES);
  const { v, label, state, at } = (sent?.value ?? {}) as { v?: unknown; label?: unknown; state?: { v?: unknown }; at?: unknown };
  if (!sent || v !== 1 || state?.v !== 1 || typeof label !== 'string' || label.length > 200) return no(400, 'save');
  const when = typeof at === 'number' && Number.isSafeInteger(at) && at > 0 && at < now + DAY ? at : now;
  const [, put] = await db.batch([
    db.prepare(
      `INSERT INTO save_versions (user, slot, rev, label, at, body, kept)
       SELECT user, slot, rev, label, at, body, ?4 FROM saves WHERE user = ?1 AND slot = ?2 AND rev = ?3
       AND (?5 OR NOT EXISTS (SELECT 1 FROM save_versions WHERE user = ?1 AND slot = ?2 AND kept > ?6))
       ON CONFLICT (user, slot, rev) DO NOTHING`,
    ).bind(user, slot, on, now, query.has('over') ? 1 : 0, now - APART),
    on
      ? db.prepare('UPDATE saves SET rev = rev + 1, label = ?4, at = ?5, body = ?6 WHERE user = ?1 AND slot = ?2 AND rev = ?3').bind(user, slot, on, label, when, sent.text)
      : db.prepare('INSERT INTO saves (user, slot, rev, label, at, body) VALUES (?1, ?2, 1, ?3, ?4, ?5) ON CONFLICT (user, slot) DO NOTHING').bind(user, slot, label, when, sent.text),
    db.prepare('DELETE FROM save_versions WHERE user = ?1 AND slot = ?2 AND rev NOT IN (SELECT rev FROM save_versions WHERE user = ?1 AND slot = ?2 ORDER BY rev DESC LIMIT ?3)').bind(user, slot, VERSIONS),
  ]);
  if (put.meta.changes) return json({ rev: on + 1 });
  return no(409, 'moved', { saves: await list(db, user) });
}

/** Everything under /account. `later` is for what may be finished once the answer has gone. */
export async function account(request: Request, env: AccountEnv, later: (p: Promise<unknown>) => void, now = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replaceAll('%20', ' ').slice('/account'.length);
  const { method } = request;
  const db = env.ACCOUNTS;
  if (!db || !env.CODE_KEY || (!env.EMAIL && env.DEV_MAIL !== 'log')) return json({ on: false });
  // Nothing is changed but by the game's own page: every browser says where such a request is from.
  if (method !== 'GET' && URL.parse(request.headers.get('origin') ?? '')?.host !== url.host) return no(403, 'elsewhere');
  if (method === 'POST' && path === '/code') return askCode(request, env, db, now);
  if (method === 'POST' && path === '/verify') return enter(request, env, db, now, later);

  const who = await whose(db, request, now);
  if (method === 'GET' && !path && !who) return json({ on: true });
  if (method === 'POST' && path === '/signout') {
    if (who) await db.prepare('DELETE FROM sessions WHERE id = ?1').bind(who.id).run();
    return json({ on: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  if (!who) return no(401, 'out');
  const res = await known(request, db, who.user, path, now);
  if (who.again && !res.headers.has('Set-Cookie')) res.headers.set('Set-Cookie', who.again);
  return res;
}

/** What somebody signed in may ask: every one of these is of their own account, and no other can be named. */
async function known(request: Request, db: Database, user: User, path: string, now: number): Promise<Response> {
  const { method } = request;
  if (!path) {
    if (method === 'GET') return json(about(user));
    if (method === 'PATCH') {
      const news = (await read(request, 4096))?.value.news;
      if (typeof news !== 'boolean') return no(400, 'news');
      const since = news ? (user.news ?? now) : null;
      await db.prepare('UPDATE users SET news = ?1 WHERE id = ?2').bind(since, user.id).run();
      return json(about({ ...user, news: since }));
    }
    if (method === 'DELETE') {
      await db.batch([
        ...['save_versions', 'saves', 'sessions'].map((t) => db.prepare(`DELETE FROM ${t} WHERE user = ?1`).bind(user.id)),
        db.prepare('DELETE FROM codes WHERE email = ?1').bind(user.email),
        db.prepare('DELETE FROM users WHERE id = ?1').bind(user.id),
      ]);
      return json({ on: true }, 200, { 'Set-Cookie': cookie('', 0) });
    }
  }
  if (path === '/saves' && method === 'GET') return json({ saves: await list(db, user.id) });
  const slot = path.startsWith('/saves/') ? path.slice('/saves/'.length) : '';
  if (SLOT.test(slot)) {
    if (method === 'GET') {
      const row = await db.prepare('SELECT rev, body FROM saves WHERE user = ?1 AND slot = ?2').bind(user.id, slot).first<{ rev: number; body: string }>();
      return row ? json(row) : no(404, 'none');
    }
    if (method === 'PUT') return keep(request, db, user.id, slot, now);
  }
  return no(404, 'nothing');
}
