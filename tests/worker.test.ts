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

describe('the Worker taking in play events', () => {
  const beat = { e: 'open', room: 'village', score: 0, min: 0, typed: 0, unparsed: 0, offered: 0, pointed: 0 };
  /** Send a batch, and say what was answered and how many rows were written. */
  const send = async (env: object = {}, headers: Record<string, string> = {}, body: unknown = { v: 'a1b2c3d4e5f60718', beats: [beat] }): Promise<[number, number]> => {
    let rows = 0;
    const request = new Request('https://game.test/e', { method: 'POST', body: JSON.stringify(body) });
    // (Set by hand: a Request made here will not carry an Origin given to it.)
    Object.defineProperty(request, 'headers', { value: new Map(Object.entries({ 'cf-connecting-ip': '192.0.2.1', ...headers })) });
    const res = await worker.fetch(request, { ASSETS, PLAY: { writeDataPoint: () => void rows++ }, ...env });
    return [res.status, rows];
  };
  /** A limit that lets so many by for each key. */
  const limit = (n: number, asked: string[] = []): object => ({ limit: ({ key }: { key: string }) => Promise.resolve({ success: asked.push(key) && asked.filter((k) => k === key).length <= n }) });

  it('writes down what the game sends, wherever it says it is from or if it will not say', async () => {
    for (const headers of [{}, { origin: 'https://game.test' }, { origin: 'null' }] as Record<string, string>[]) expect(await send({}, headers)).toEqual([204, 1]);
    expect(await send({}, { origin: 'https://elsewhere.test' })).toEqual([403, 0]);
  });

  it('stops counting a visit, or an address, that sends too much', async () => {
    for (const which of ['VISIT', 'ADDRESS']) {
      const env = { [which]: limit(2) };
      expect([await send(env), await send(env), await send(env)]).toEqual([[204, 1], [204, 1], [429, 0]]);
    }
  });

  it('does not use up an address\'s share on nonsense, and counts on when a limit fails', async () => {
    const asked: string[] = [];
    expect(await send({ ADDRESS: limit(1, asked) }, {}, { v: 'probe0022', beats: [beat] })).toEqual([204, 0]);
    expect(asked).toEqual([]);
    expect(await send({ VISIT: { limit: () => Promise.reject(new Error('down')) } })).toEqual([204, 1]);
  });
});
