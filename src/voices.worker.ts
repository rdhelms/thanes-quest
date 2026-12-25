// Makes the sounds away from the game, so that no picture waits for them: each is sent over as it
// is done, those wanted soonest first.

import { loop, LOOPS, render, variants, VOICES } from './voices';

const send = (id: string, d: Float32Array): void => (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ id, d }, [d.buffer as ArrayBuffer]);

// (A new saga begins beside a river.)
const FIRST = ['brown', 'white', 'water'];
for (const id of FIRST) send(`~${id}`, loop(id));
const soon = (id: string): number => (id.startsWith('step') ? 0 : 1);
for (const id of Object.keys(VOICES).sort((a, b) => soon(a) - soon(b))) if (!VOICES[id].rare) for (let k = 0; k < variants(id); k++) send(`${id}/${k}`, render(id, k));
for (const id of Object.keys(LOOPS)) if (!FIRST.includes(id)) send(`~${id}`, loop(id));
self.close();
