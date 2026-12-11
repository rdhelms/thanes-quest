// The game is static files; this only stands in front of them to take in play events (POST /e)
// and write them to Workers Analytics Engine. Every file the game is made of is served before
// this runs, so it sees only /e and addresses that are not there.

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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/e') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const size = Number(request.headers.get('content-length') ?? 0);
    if (size > MAX_BYTES) return new Response(null, { status: 413 });
    const country = (request as Request & { cf?: { country?: string } }).cf?.country ?? '';
    for (const p of points(await request.text(), country)) env.PLAY?.writeDataPoint(p);
    return new Response(null, { status: 204 });
  },
};
