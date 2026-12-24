import { describe, expect, it } from 'vitest';
import worker from '../worker/index';

/** The built files, as Cloudflare hands them to the Worker. */
const files: Record<string, string> = { '/assets/a.js': 'the script', '/assets/a.js.br': 'the script, squeezed', '/assets/b.js': 'no squeezed copy' };
const ASSETS = {
  fetch: (r: Request): Promise<Response> => {
    const body = files[new URL(r.url).pathname];
    return Promise.resolve(body === undefined ? new Response('', { status: 404 }) : new Response(body));
  },
};
const ask = (path: string, reads = 'gzip, deflate, br'): Promise<Response> => worker.fetch(new Request(`https://game.test${path}`, { headers: { 'accept-encoding': reads } }), { ASSETS });

describe('the Worker in front of the files', () => {
  it('sends the script squeezed to a browser that can read it so, and to be kept', async () => {
    const res = await ask('/assets/a.js');
    expect(await res.text()).toBe('the script, squeezed');
    expect(res.headers.get('content-encoding')).toBe('br');
    expect(res.headers.get('content-type')).toContain('javascript');
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it('sends the plain one to any other, or where there is no squeezed copy', async () => {
    for (const res of [await ask('/assets/a.js', 'gzip'), await ask('/assets/b.js')]) {
      expect(await res.text()).toMatch(/^(the script|no squeezed copy)$/);
      expect(res.headers.get('content-encoding')).toBeNull();
      expect(res.headers.get('cache-control')).toContain('immutable');
    }
  });

  it('never lets a browser remember a script as missing', async () => {
    const res = await ask('/assets/gone.js');
    expect([res.status, res.headers.get('cache-control')]).toEqual([404, 'no-store']);
  });
});
