// What things cost (see engine/price.ts). In the winter a skin is worth more than in the thaw, and
// so is meat; whoever has come back to the country and sends something down the road brings the
// price of it down; and a buyer gives less, for a while, for more of what they have been sold.

import type { Cond, PriceDef } from '../../engine/types';

const THAW: Cond = { flag: 'winter.broken' };
const from = (trade: string): Cond => ({ settle: `trade:${trade}` });

/** Dearer in the village while there is hardly any of it there, and cheaper while there is plenty (engine/stores.ts). */
const going = (good: string, low = 1, plenty = -1): NonNullable<PriceDef['by']> => [{ if: [{ country: `low:${good}` }], add: low }, { if: [{ country: `plenty:${good}` }], add: plenty }];

/** What somebody gives for a skin, a haunch or a handful of something: less once the winter is over, if `thaw` says so. */
const fetches = (base: number, thaw = 0, by: PriceDef['by'] = []): PriceDef => ({ base, fetches: true, by: [...(thaw ? [{ if: [THAW], add: thaw }] : []), ...by] });

/** Anybody who lives out in the country: the same prices, a little apart. */
const folk = (who: string, pelt: PriceDef['by'] = []): Record<string, PriceDef> => ({
  [`${who}.pelt`]: fetches(4, -1, pelt),
  [`${who}.bearskin`]: fetches(10, -2),
  [`${who}.foxpelt`]: fetches(3, -1),
  [`${who}.herb`]: fetches(2),
  [`${who}.venison`]: fetches(4, -1),
  [`${who}.char`]: fetches(2),
  [`${who}.hare`]: fetches(1),
  [`${who}.ptarmigan`]: fetches(1),
});

export const prices: Record<string, PriceDef> = {
  'halla.potion': { base: 6, by: [{ if: [from('carter')], add: -1 }, ...going('draught', 2)] },
  'halla.torch': { base: 3, by: [{ if: [from('burner')], add: -1 }, ...going('light')] },
  'halla.smokedmeat': { base: 3, by: [{ if: [from('hunter')], add: -1 }, ...going('food')] },
  'halla.venison': fetches(4, -1, going('food', 2)),
  'halla.herb': fetches(2),
  'halla.hare': fetches(2, 0, going('food')),
  'halla.ptarmigan': fetches(1, 0, going('food', 1, 0)),
  'halla.char': fetches(2, 0, going('food')),
  'halla.brew': fetches(3, 0, going('draught', 2)),
  'folk.potion': { base: 7, by: [{ if: [from('carter')], add: -1 }] },
  // Once there is a cart to take them down to the south, Brekka can sell her skins on.
  ...folk('brekka', [{ if: [from('carter')], add: 1 }]),
  ...folk('ivar'),
  ...folk('runa'),
  'runa.plant': fetches(2),
  'odd.pelt': fetches(3, -1, going('hide', 2)),
  'odd.bearskin': fetches(8, -2, going('hide', 3, -2)),
  'odd.foxpelt': fetches(2, 0, going('hide')),
  'odd.bar': fetches(14),
  // A bag of nails: dearer until there is charcoal to be had for making them.
  'odd.tool': { base: 8, by: going('iron', 2) },
  'odd.nails': { base: 5, by: [{ if: [from('burner')], add: -1 }, ...going('iron', 2)] },
  // The first draught Runa teaches comes with the makings of it, and with a pot for whoever has none.
  'runa.first': { base: 4, by: [{ if: [{ not: { has: 'brewpot' } }], add: 2 }] },
  // What a reaver sitting on a camp or a roof wants to leave it: so much a head.
  'reaver.leave': { base: 5 },
  'halla.pane': { base: 9, by: [{ if: [from('carter')], add: -2 }] },
  'halla.cloth': { base: 5, by: [{ if: [from('herder')], add: -2 }] },
  // What a settler is short of, sent for: more in the winter, when it has to come over the snow.
  'settle.share': { base: 8, by: [{ if: [THAW], add: -2 }] },
  'runa.recipe': { base: 3 },
  'runa.mend': { base: 12 },
};

// On a market day there are more people wanting things than things.
for (const [id, def] of Object.entries(prices)) if (def.fetches && /^(?:halla|odd)\./.test(id)) def.by = [...(def.by ?? []), { if: [{ country: 'raise:market' }], add: 1 }];
