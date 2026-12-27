// Ragna Toft's burial. The old reaver was told the ford, at first light, with the spears left on the
// far side; so she lies on the far bank until then, with the three of them by her. It was the Thane
// who asked for her, and they do not bring her over without the Thane: a first light that nobody came
// to is stood through, and she is brought over when the Thane does come, by day. If they were fought
// for her, she goes under the same stone the morning after the Elder has heard whose mother she was.

import type { CharDef, Cond, DawnDef, Effect, NpcDef, Rule, SceneDef, ThingDef } from '../../engine/types';

const FOUGHT: Cond = { flag: 'bier.fought' };
const BURIED: Cond = { flag: 'bier.buried' };
/** What the big man at the Hanging Tree asked to have told to him. */
export const MESSAGE: Cond[] = [{ flag: 'stopped.heard' }, { not: { flag: 'stopped.told' } }];

/** They are on their way in with her, or at the ford with her, and it is not yet light. */
export const WAITING: Cond[] = [{ flag: 'bier.gone' }, { not: BURIED }];
/** The Elder sent the Thane about them, and pays when she is buried and not before. */
export const OWED: Cond[] = [...WAITING, { flag: 'bier.owed' }];
/** She came home to the ford, and was buried under the Toft stone. */
export const RAGNA_HOME: Cond[] = [{ flag: 'bier.gone' }, BURIED];
/** Marta knows whose mother she was, and has said where she can lie. */
export const RAGNA_KNOWN: Cond = { any: [{ flag: 'bier.yes' }, { flag: 'bier.sent' }, BURIED] };

/** Standing on the far bank with her: not once she is being brought over. */
const STANDING: Cond[] = [...WAITING, { not: { flag: 'ragna.now' } }];

const NEWS = ' She is under the Toft stone, by the barrow door.';

const NOW = (now: string): Cond => ({ flag: 'ragna.now', is: now });

/** She is brought over, as the Thane stands there: over the bridge, and up to the barrow with everybody, and under the stones. */
const bury = (how: string): Effect[] => [
  { big: true }, { veil: true }, { run: 'fullLight' }, { set: 'ragna.now', to: 'over' }, { goto: 'ford', x: 196, y: 150, dir: 'left' }, { sound: 'quest' },
  { say: `${how} The old man cries, and does not wipe it.` },
  { set: 'ragna.now', to: 'stones' }, { goto: 'barrow', x: 150, y: 158, dir: 'left' },
  { say: 'You walk up to the barrow with them, behind the sledge, and there are stones to carry. Marta carries one, and Odd two at a time, and then doors open, and half the village is carrying them. Nobody asked it to.' },
  { set: 'bier.buried' }, { set: 'bier.seen' }, { run: 'bierHome' }, { set: 'bounty.news', to: NEWS },
  { say: 'When it is done the old man takes the key from round his neck, and hangs it on the cairn. Then they go back over the bridge, the way they came.' },
  { set: 'ragna.now', to: false }, { muster: true },
];

export const ragnaDawn: DawnDef['events'] = [
  { if: [...WAITING, { at: ['ford'] }], promised: 'bier.buried', do: bury('First light. The three of them leave their spears standing on the far bank, and bring her over. Marta is waiting for them in the middle of the bridge, as if she owned it.') },
  { if: [...WAITING, { at: ['village', 'inn', 'hall', 'barrow', 'farm', 'hut', 'tarn', 'home_*'] }], do: [{ note: 'It is first light. They are at the ford with her, and will not bring her over without you.' }] },
  { if: WAITING, promised: 'bier.buried', do: [{ set: 'bier.light' }, { set: 'bounty.news', to: ' They are at the ford with her, and will not bring her over until you come.' }] },
  { if: [{ flag: 'bier.sent' }, { not: BURIED }, { not: { flag: 'bier.gone' } }], trace: 'barrow', do: [{ set: 'bier.buried' }] },
];

const reaver = { skin: 'skin', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', beard: true } as const;

export const ragnaFolk: Record<string, CharDef> = {
  mournerman: {
    id: 'mournerman', name: 'The old reaver', nouns: ['mourner', 'reaver', 'bandit', 'man'],
    spec: { ...reaver, hair: 'white', hairStyle: 'long', tunic: 'red', size: 1.05 },
    look: 'The old reaver, standing at the end of the sledge with one hand on the load, looking over the water at the smoke.',
    lookWhen: [{ if: RAGNA_HOME, look: 'The old reaver, sitting on the ground by his mother\'s cairn with his back to the door-stone. There is no key round his neck now.' }],
    talk: [
      {
        if: MESSAGE,
        say: 'You tell him what the big man said, up at the Hanging Tree.\n\n"Stopped," says the old reaver. He looks at the key, turning on its thong. "He called me a fool in front of all of them. If I had been wrong, it would have been the right thing to call me."\n\nHe moves over, to make room, and you sit with him a while.',
        do: [{ set: 'stopped.told' }, { set: 'goal.reaver', to: false }],
      },
      { if: [...RAGNA_HOME, { flag: 'stopped.told' }], say: '"I go back over the bridge at dark," says the old reaver. "I\'m here by the time she\'d have been up."' },
      { if: RAGNA_HOME, say: '"They let me sit here," says the old reaver. "Nobody has said how long for, and I have not asked."' },
      { if: [{ flag: 'bier.light' }], say: '"She came down, and we stood, and you weren\'t by." The old reaver has not sat down. "It was you that asked for her. We\'ll stand again."' },
      { say: '"First light, she said." The old reaver has not sat down. "We\'ll stand."' },
    ],
    topics: {
      ragna: [{ if: RAGNA_HOME, say: '"Outside the door," says the old reaver. "She can hear who comes and goes."' }, { say: '"She\'d have been in there by now, and told them what was wrong with it." He pats the hide.' }],
      tree: [{ if: MESSAGE, say: '"The Tree," says the old reaver. "You have been up there. What does he say?"' }, { if: RAGNA_HOME, say: '"Our people are on it," says the old reaver. "I would not have her up there with them. She was afraid of heights."' }],
    },
    menu: [{ label: 'Wait with them for first light', say: 'wait for first light', if: WAITING }, { label: 'What the big man said', say: 'talk to the old reaver', if: MESSAGE }],
  },
  bearerman: {
    id: 'bearerman', name: 'The reaver', nouns: ['reaver', 'bandit', 'man'],
    spec: { ...reaver, hair: 'brown', hairStyle: 'hood', tunic: 'grey', holds: 'spear' },
    specWhen: [{ if: [{ any: [NOW('over'), NOW('stones')] }], spec: { holds: undefined } }],
    look: 'One of the two who pulled the sledge, with his spear standing in the ground beside him.',
    talk: 'The reaver looks at the old man, and leaves it to him.',
    menu: [{ label: 'Wait with them for first light', say: 'wait for first light' }],
  },
};

/** By her stone, by day, from the day after. */
const BY_HER: Cond[] = [...RAGNA_HOME, { flag: 'dawned.bier.buried' }, { night: false }];

export const ragnaBarrow: { npcs: NpcDef[]; when: NonNullable<SceneDef['when']> } = {
  npcs: [
    { char: 'mournerman', x: 104, y: 152, dir: 'left', pose: 'sit', if: BY_HER },
    // The morning she is buried: everybody with a stone to carry, and the three of them at the place.
    { char: 'mournerman', x: 104, y: 154, dir: 'left', if: [NOW('stones')] },
    { char: 'bearerman', x: 60, y: 166, dir: 'right', if: [NOW('stones')] },
    { char: 'bearerman', x: 42, y: 158, dir: 'right', if: [NOW('stones')] },
    { char: 'marta', x: 124, y: 146, dir: 'left', if: [NOW('stones')] },
    { char: 'odd', x: 174, y: 152, dir: 'left', if: [NOW('stones')] },
    { char: 'sigga', x: 192, y: 164, dir: 'left', if: [NOW('stones')] },
    { char: 'gorm', x: 214, y: 156, dir: 'left', if: [NOW('stones')] },
    { char: 'halla', x: 234, y: 166, dir: 'left', if: [NOW('stones')] },
  ],
  when: [{ if: [NOW('stones'), { not: BURIED }], props: [{ t: 'sledge', v: 'bier', x: 76, y: 150 }] }],
};

export const ragnaFord: { npcs: NpcDef[]; things: ThingDef[]; rules: Rule[]; when: NonNullable<SceneDef['when']> } = {
  npcs: [
    // Over the bridge with her: the two in front, him behind with his hand on the load, and the Elder in the middle of it.
    { char: 'marta', x: 160, y: 118, dir: 'down', if: [NOW('over')] },
    { char: 'bearerman', x: 154, y: 134, dir: 'up', if: [NOW('over')] },
    { char: 'bearerman', x: 167, y: 133, dir: 'up', if: [NOW('over')] },
    { char: 'mournerman', x: 170, y: 160, dir: 'up', if: [NOW('over')] },
    { char: 'mournerman', x: 238, y: 158, dir: 'up', if: STANDING },
    { char: 'bearerman', x: 262, y: 166, dir: 'left', if: STANDING },
    { char: 'bearerman', x: 280, y: 154, dir: 'left', pose: 'sit', if: STANDING },
  ],
  things: [{ id: 'bier', nouns: ['sledge', 'ragna'], x: 256, y: 152, reach: 60, if: WAITING, try: ['wait for first light'], look: 'The sledge, and the long shape under the hide, with its head toward Hollowmere.' }],
  rules: [
    // Whoever comes late, by day, has been waited for.
    { enter: true, if: [...STANDING, { flag: 'bier.light' }, { night: false }], do: bury('They have stood on the far bank since it got light, all three of them, and Marta in the middle of the bridge, as if she owned it. "He won\'t bring her over without you," she says.\n\nThey leave their spears standing on the far bank, and bring her.') },
    { on: ['wait', 'wait *', 'sleep', 'sleep *', 'sit', 'sit *'], if: WAITING, do: [{ run: 'pass', arg: 'light' }] },
  ],
  when: [
    { if: STANDING, props: [{ t: 'sledge', v: 'bier', x: 256, y: 152 }] },
    { if: [NOW('over')], props: [{ t: 'sledge', v: 'bier', x: 160, y: 150 }, { t: 'spears', x: 262, y: 160 }] },
  ],
};
