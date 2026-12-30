// What is under the ground, and behind the doors of the houses over it: how it is drawn, and what is there. The page fetches this by itself,
// after the rest (src/parts.ts), and gives it to the game it is part of.

import '../engine/under';
import '../engine/deep';
import '../engine/deepbeasts';
import '../engine/deeplands';
import '../engine/deepuse';
import '../engine/crypt';
import '../engine/tower';
import '../engine/depths';
import '../engine/underroof';
import '../engine/farland';
import '../engine/greatart';
import '../engine/greatuse';
import '../engine/postart';
import '../engine/again';
import '../engine/outposts';
import '../engine/fortart';
import '../engine/greatbeasts';
import '../engine/jobart';
import '../engine/jobs';
import '../engine/nativeart';
import '../engine/natives';
import '../engine/traderart';
import '../engine/traders';
import '../engine/traderwares';
import '../engine/hound';
import '../engine/mouthart';
import '../engine/mouths';
import '../engine/letfall';
import '../engine/moved';
import '../engine/farfights';
import '../engine/fargoods';
import '../engine/farhuts';
import '../engine/sense';
import '../engine/forts';
import '../engine/rounds';
import '../engine/oddart';
import '../engine/oddments';
import '../engine/farmoveart';
import '../engine/farmoves';
import { forget } from '../engine/frontier';
import type { Content } from '../engine/types';
import { below } from './data/below';
import { deepfar } from './data/deepfar';
import { farEnemies, farFeats, farTempers } from './data/deepfoes';
import { depthEnemies, depths, depthTempers, uneasy } from './data/depths';
import { farther } from './data/farther';
import { fitting } from './data/fitting';
import { fortFeats, forts } from './data/forts';
import { house } from './data/house';
import { headPrices, jobEnemies, jobFeats, jobFixtures, jobs, jobTempers, jobTidings } from './data/jobs';
import { marauders, marauderTempers } from './data/marauders';
import { mouths, mouthWords } from './data/mouths';
import { moveFeats, moves } from './data/moves';
import { nativeEnemies, nativeFeats, nativePrices, natives, nativeTempers } from './data/natives';
import { again } from './data/again';
import { oddments } from './data/oddments';
import { sense } from './data/sense';
import { outpostFeats, outpostOffers, outposts } from './data/outposts';
import { undercroft } from './data/tower';
import { hound, traderFeats, traders } from './data/traders';

export function dig(content: Content): void {
  // The far country was made without knowing how what stands in it is drawn, or where that can be walked.
  forget(content);
  content.frontier!.home!.inside = { ...house, fixtures: [...house.fixtures, ...jobFixtures] };
  content.fitting = fitting;
  content.frontier!.posts = outposts;
  content.frontier!.forts = forts;
  content.offers!.push(...outpostOffers);
  content.feats!.push(...outpostFeats, ...fortFeats, ...jobFeats, ...traderFeats, ...nativeFeats, ...farFeats, ...moveFeats);
  content.frontier!.jobs = jobs;
  content.tidings!.facts.push(...jobTidings);
  content.frontier!.traders = traders;
  content.frontier!.hound = hound;
  Object.assign(content.chars, traders.chars);
  content.frontier!.natives = natives;
  content.frontier!.sense = sense;
  content.frontier!.again = again;
  content.frontier!.oddments = oddments;
  content.frontier!.farther = farther;
  content.frontier!.mouths = { of: mouths, words: mouthWords };
  Object.assign(outposts.sells, headPrices, nativePrices);
  for (const v of content.frontier!.vaults!) {
    const under = v.id === 'undercroft' ? undercroft : deepfar[v.id] ?? below[v.id];
    // Where there is somebody to be heard, what is heard is them.
    const held = Object.fromEntries(Object.entries(depths[v.id] ?? {}).map(([k, piece]) => [k, { ...piece, rules: [...(piece.rules ?? []), { on: ['listen', 'listen *'], do: [{ run: 'listen' }] }] }]));
    v.below = { ...under, rooms: { ...under.rooms, ...held }, rules: [...(uneasy[v.id] ? [uneasy[v.id]] : []), ...(under.rules ?? [])] };
  }
  Object.assign(content.enemies, depthEnemies, farEnemies, jobEnemies, nativeEnemies);
  Object.assign(content.fight!.tempers, depthTempers, farTempers, jobTempers, nativeTempers, marauderTempers);
  content.fight!.moves = moves;
  // The far countries' own robbers and wolves are heard and smelt as any others are.
  const own = marauders(content);
  Object.assign(content.enemies, own);
  const [heard, smelt] = [content.sounds!.words, content.brew!.words.keen.kinds];
  for (const e of Object.values(own)) {
    for (const k of ['next', 'here', 'under', 'asleep']) if (heard[`${k}.${e.kin}`]) heard[`${k}.${e.id}`] = heard[`${k}.${e.kin}`];
    if (smelt[e.kin!]) smelt[e.id] = smelt[e.kin!];
  }
}
