// The game is static files; this stands in front of them for two things. It takes in play events
// (POST /e) and writes them to Workers Analytics Engine. And it sends the game's script as the
// build squeezed it, a fifth smaller than Cloudflare squeezes files as it sends them: half a second
// sooner to the title on a slow phone. Every other file is served before this runs.

import { MAX_BYTES, points } from './play';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}
interface Dataset {
  writeDataPoint(p: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void;
}
interface Env {
  ASSETS: Fetcher;
  /** Absent where the dataset is not bound (a local run without it): events are then dropped. */
  PLAY?: Dataset;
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
      // As public/_headers says of the rest: a script's name changes when it does.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  } as ResponseInit);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/assets/')) return (await squeezed(request, url, env)) ?? env.ASSETS.fetch(request);
    if (url.pathname !== '/e') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const size = Number(request.headers.get('content-length') ?? 0);
    if (size > MAX_BYTES) return new Response(null, { status: 413 });
    const country = (request as Request & { cf?: { country?: string } }).cf?.country ?? '';
    for (const p of points(await request.text(), country)) env.PLAY?.writeDataPoint(p);
    return new Response(null, { status: 204 });
  },
};
