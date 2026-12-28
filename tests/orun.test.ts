import { describe, expect, it } from 'vitest';
import { orunAt, orunCheck } from '../tools/orun';

describe('ORUN, where people have been', () => {
  it('has something of the place to show at every old place there is', () => {
    expect(orunCheck(7).bare).toEqual([]);
  }, 30_000);
  it('still has something the second time, when what was hidden has been found', () => {
    const [first, again] = orunAt('tower');
    expect(first).toContain('a chest stands where nothing stood');
    expect(again).toContain('two children, side by side');
  });
  it('tells a place first, and then the beasts that go by', () => {
    const [said] = orunAt('wild_-4_-5');
    expect(said).toMatch(/^ORUN\. The ground gives up its prints: one pair of boots.*The snow gives up what has crossed it/);
    expect(said.match(/ORUN/g)).toHaveLength(1);
  });
  it('counts the floors there are under a tower', () => {
    expect(orunAt('wild_-4_-8')[0]).toContain('eight floors of it');
  });
});
