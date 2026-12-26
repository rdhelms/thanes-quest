import { describe, expect, it } from 'vitest';
import { boardVoice, counted, nested, outOfVoice, saidTwice, shared } from '../tools/shared';
import { TARGET } from '../tools/repeats';

// Everybody says the things anybody might have to say in words of their own (engine/voice.ts).

describe('what anybody might say', () => {
  const s = shared();
  it('is said by each of them in their own words', () => {
    expect(s.people).toBeGreaterThan(50);
    expect((100 * s.whole.length) / s.replies, s.whole.join('\n')).toBeLessThanOrEqual(TARGET.shared);
    expect((100 * s.same.length) / s.sentences, s.same.join('\n')).toBeLessThanOrEqual(TARGET.shared);
  });
  it('is said to a goodbye, by everybody', () => {
    for (const [id, rows] of s.by) expect(rows.filter((r) => r.to === 'goodbye' && r.text).length, id).toBeGreaterThan(0);
  });
  it('is not read off a board, where it is something wanted', () => {
    expect(boardVoice()).toEqual([]);
    expect(counted(s.by)).toEqual([]);
    expect(nested(s.by)).toEqual([]);
  });
  it('is told of once, where it is something wanted', () => {
    expect(saidTwice()).toEqual([]);
  });
  it('is never what they would not say', () => {
    expect(outOfVoice()).toEqual([]);
  });
});
