// Ragna Toft's burial. The old reaver was told the ford, at first light, with the spears left on the
// far side; so she lies on the far bank until then, with the three of them by her, and whoever
// waits there with them sees it done. If they were fought for her, she goes under the same stone the
// morning after the Elder has heard whose mother she was.

import type { CharDef, Cond, DawnDef, NpcDef, Rule, SceneDef, ThingDef } from '../../engine/types';

const FOUGHT: Cond = { flag: 'bier.fought' };
const BURIED: Cond = { flag: 'bier.buried' };

/** They are on their way in with her, or at the ford with her, and it is not yet light. */
export const WAITING: Cond[] = [{ flag: 'bier.gone' }, { not: BURIED }];
/** She came home to the ford, and was buried under the Toft stone. */
export const RAGNA_HOME: Cond[] = [{ flag: 'bier.gone' }, BURIED];
/** Marta knows whose mother she was, and has said where she can lie. */
export const RAGNA_KNOWN: Cond = { any: [{ flag: 'bier.yes' }, { flag: 'bier.sent' }, BURIED] };

const NEWS = ' She is under the Toft stone, by the barrow door.';

export const ragnaDawn: DawnDef['events'] = [
  { if: [...WAITING, { at: ['ford'] }], do: [
    { set: 'bier.buried' }, { set: 'bier.seen' }, { set: 'bounty.news', to: NEWS }, { muster: true }, { sound: 'quest' },
    { say: 'First light. The three of them stick their spears in the snow on the far bank, and bring her over. Marta is waiting for them in the middle of the bridge, as if she owned it. The old man cries, and does not wipe it.\n\nThere are stones to carry, up to the barrow. Marta carries one, and Odd two at a time, and then doors open, and half the village is carrying them. Nobody asked it to.\n\nWhen it is done the old man takes the key from round his neck, and hangs it on the cairn. Then they go back over the bridge, the way they came.' },
  ] },
  { if: [...WAITING, { at: ['village', 'barrow'] }], do: [{ note: 'It is hardly light, and half the village is going up to the barrow with a stone each.' }] },
  { if: WAITING, do: [{ set: 'bier.buried' }, { set: 'bounty.news', to: NEWS }] },
  { if: [{ flag: 'bier.sent' }, { not: BURIED }], do: [{ set: 'bier.buried' }] },
];

const reaver = { skin: 'skin', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', beard: true } as const;

export const ragnaFolk: Record<string, CharDef> = {
  mournerman: {
    id: 'mournerman', name: 'The old reaver', nouns: ['mourner', 'reaver', 'bandit', 'man'],
    spec: { ...reaver, hair: 'white', hairStyle: 'long', tunic: 'red', size: 1.05 },
    look: 'The old reaver, standing at the end of the sledge with one hand on the load, looking over the water at the smoke.',
    talk: '"First light, she said." The old reaver has not sat down. "We\'ll stand."',
    topics: { ragna: '"She\'d have been in there by now, and told them what was wrong with it." He pats the hide.' },
    menu: [{ label: 'Wait with them for first light', say: 'wait for first light' }],
  },
  bearerman: {
    id: 'bearerman', name: 'The reaver', nouns: ['reaver', 'bandit', 'man'],
    spec: { ...reaver, hair: 'brown', hairStyle: 'hood', tunic: 'grey' },
    look: 'One of the two who pulled the sledge, with his spear stuck in the snow beside him.',
    talk: 'The reaver looks at the old man, and leaves it to him.',
    menu: [{ label: 'Wait with them for first light', say: 'wait for first light' }],
  },
};

export const ragnaFord: { npcs: NpcDef[]; things: ThingDef[]; rules: Rule[]; when: NonNullable<SceneDef['when']> } = {
  npcs: [
    { char: 'mournerman', x: 238, y: 158, dir: 'up', if: WAITING },
    { char: 'bearerman', x: 262, y: 166, dir: 'left', if: WAITING },
    { char: 'bearerman', x: 280, y: 154, dir: 'left', pose: 'sit', if: WAITING },
  ],
  things: [{ id: 'bier', nouns: ['sledge', 'ragna'], x: 256, y: 152, reach: 60, if: WAITING, try: ['wait for first light'], look: 'The sledge, and the long shape under the hide, with its head toward Hollowmere.' }],
  rules: [{ on: ['wait', 'wait *', 'sleep', 'sleep *', 'sit', 'sit *'], if: WAITING, do: [{ run: 'pass', arg: 'light' }] }],
  when: [{ if: WAITING, props: [{ t: 'sledge', v: 'bier', x: 256, y: 152 }] }],
};
