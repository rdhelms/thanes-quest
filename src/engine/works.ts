// What goes on in the country once the story is over is worked by a part of the game that is fetched
// last (src/game/after.ts, country.ts). The rest of the engine asks for it here, and does without it
// until it has come, or in a game that has none.

import type { CountryWorks } from './types';
import type { Sim } from './sim';

let works: CountryWorks | undefined;

export const setWorks = (w: CountryWorks): void => void (works = w);

export const countryOf = (sim: Sim): CountryWorks | undefined => (sim.content.country ? works : undefined);
