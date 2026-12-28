// The game is static files; this stands in front of them for three things. It takes in play events
// (POST /e) and writes them to Workers Analytics Engine. It keeps the accounts of the players who
// want one (/account, worker/account.ts). And it sends the game's script as the build squeezed it, a
// fifth smaller than Cloudflare squeezes files as it sends them: half a second sooner to the title on
// a slow phone. Every other file is served before this runs.

import { account, type AccountEnv } from './account';
import { MAX_BYTES, points } from './play';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}
interface Dataset {
  writeDataPoint(p: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void;
}
interface Limit {
  limit(of: { key: string }): Promise<{ success: boolean }>;
}
interface Env extends AccountEnv {
  ASSETS: Fetcher;
  /** Absent where the dataset is not bound (a local run without it): events are then dropped. */
  PLAY?: Dataset;
  /** How much one visit, and one address, may send in a minute (wrangler.jsonc). Absent: no limit. */
  VISIT?: Limit;
  ADDRESS?: Limit;
}

/** Sent from a page somewhere else? One that does not say where it is from is let by: some browsers will not say. */
function elsewhere(request: Request, url: URL): boolean {
  const from = request.headers.get('origin');
  return !!from && from !== 'null' && URL.parse(from)?.host !== url.host;
}

/** Within the limit, or the limit cannot be asked: a player's moment is not lost to a fault of ours. */
const within = async (limit: Limit | undefined, key: string | null): Promise<boolean> => {
  if (!limit || !key) return true;
  try {
    return (await limit.limit({ key })).success;
  } catch {
    return true;
  }
};

/**
 * What the build names after its contents never changes: a browser need not ask for it again. But a
 * file that is not there is not to be remembered as missing: for a moment while a new build goes
 * out, a page can ask for a script that has not reached the machine it asks.
 */
async function named(request: Request, url: URL, env: Env): Promise<Response> {
  const res = (await squeezed(request, url, env)) ?? (await env.ASSETS.fetch(request));
  const out = new Response(res.body, { status: res.status, headers: res.headers, encodeBody: res.headers.has('Content-Encoding') ? 'manual' : 'automatic' } as ResponseInit);
  out.headers.set('Cache-Control', res.ok || res.status === 304 ? 'public, max-age=31536000, immutable' : 'no-store');
  return out;
}

/** The squeezed copy the build left beside a script (vite.config.ts), for a browser that can read one. */
async function squeezed(request: Request, url: URL, env: Env): Promise<Response | null> {
  // (Cloudflare writes its own Accept-Encoding on the way in; what the browser said is kept here.)
  const reads = (request as Request & { cf?: { clientAcceptEncoding?: string } }).cf?.clientAcceptEncoding ?? request.headers.get('accept-encoding') ?? '';
  if (request.method !== 'GET' || !url.pathname.endsWith('.js') || !/\bbr\b/.test(reads) || request.headers.has('range')) return null;
  const file = await env.ASSETS.fetch(new Request(`${url.origin}${url.pathname}.br`));
  if (!file.ok || !file.body) return null;
  return new Response(file.body, {
    encodeBody: 'manual',
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Content-Encoding': 'br',
      Vary: 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
    },
  } as ResponseInit);
}

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/assets/')) return named(request, url, env);
    if (/^\/account(?:\/|$)/.test(url.pathname))
      return account(request, env, (p) => ctx?.waitUntil(p)).catch((e) => {
        console.error('accounts', e);
        return Response.json({ why: 'broken' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
      });
    if (url.pathname !== '/e') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const size = Number(request.headers.get('content-length') ?? 0);
    if (size > MAX_BYTES) return new Response(null, { status: 413 });
    const country = (request as Request & { cf?: { country?: string } }).cf?.country ?? '';
    if (elsewhere(request, url)) return new Response(null, { status: 403 });
    const rows = points(await request.text(), country);
    // Only what looks like play is counted against a limit, so that nonsense sent from an address
    // does not use up what is left for the people playing there.
    if (rows.length) {
      if (!(await within(env.VISIT, rows[0].indexes[0])) || !(await within(env.ADDRESS, request.headers.get('cf-connecting-ip')))) return new Response(null, { status: 429 });
      for (const p of rows) env.PLAY?.writeDataPoint(p);
    }
    return new Response(null, { status: 204 });
  },
};
