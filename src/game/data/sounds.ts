import type { SoundDef, SoundsDef } from '../../engine/types';

// What can be heard, and what LISTEN says of it. A sound tells the truth: whatever is heard in the
// place next door is there, and a wolf that howls at night is a wolf, that way and that far off.

export const sounds: SoundsDef = {
  howls: 'wolf',
  props: {
    sheep: { s: 'sheep', every: [260, 900], vol: 0.36 },
    drip: { s: 'drip', every: [44, 170], vol: 0.5 },
  },
  // A long way off in the stone, a stone settling.
  under: [{ s: 'settle', every: [500, 1800], vol: 0.34 }],
  words: {
    'howl.near': 'A wolf howls, close by, to the %w.',
    'howl.off': 'A wolf howls, not far off, to the %w.',
    'howl.far': 'A long way off to the %w, a wolf howls.',
    held: 'Nothing. No wind, no snow coming down, not one thing moving against another.',
    'wind.0': 'Hardly any wind.',
    'wind.1': 'The wind, not much of it, going over.',
    'wind.2': 'The wind, leaning on everything.',
    'wind.3': 'The wind. It does not stop to breathe.',
    rain: 'Rain, on snow, which is a sound like something being wiped.',
    snow: 'Snow coming down: a hiss, if you hold your breath for it.',
    fog: 'Everything close by sounds closer than it is.',
    trees: 'The pines, all saying the same thing.',
    under: 'Stone, and your own breath coming back off it.',
    roof: 'The wind, outside, trying the door.',
    room: 'A roof over you, and the quiet that goes with one.',
    fire: 'A fire, talking to itself.',
    water: 'The river, close, loud and in a hurry.',
    thaw: 'And under it water: dripping, running, talking to itself under the ice.',
    settling: 'Under it, the creak of snow settling.',
    nothing: 'Nothing else.',
    lost: 'If there is anything else out there, the wind has it.',
    beyond: 'To the %w,',
    here: 'Here,',
    'under.ground': 'Under the ground,',
    below: 'Below,',
    above: 'Above,',
    too: 'And there,',
    'heard.near': 'And wolves, close by to the %w: you heard one not long ago.',
    'heard.off': 'And wolves, not far off to the %w: you heard one not long ago.',
    'heard.far': 'And wolves, a long way off to the %w: you heard one not long ago.',
    'next.wolf': 'wolves: a yelp, and then a good deal of growling about it.',
    'next.bear': 'something very big, breathing, and turning over stones.',
    'next.bandit': 'voices, kept low, and a pot being scraped.',
    'next.archer': 'voices, kept low, and a pot being scraped.',
    'next.chief': 'a big voice, telling somebody else what to do.',
    'next.wight': 'feet in the snow, slow and even, and no breath with them.',
    'next.rimewalker': 'ice, creaking, as if it had knees.',
    'under.wight': 'feet on stone, slow and even, and no breath with them.',
    'under.bear': 'something very big, breathing in its sleep.',
    'here.wolf': 'Close by, a wolf, breathing through its teeth.',
    'asleep.bear': 'Close by, something very big, breathing in its sleep.',
    'here.bear': 'Close by, a bear, blowing like a bellows.',
    'here.wight': 'Here, slow feet, and no breath.',
    'here.bandit': 'Close by, somebody sniffing, and trying not to.',
    'here.raven': 'A raven, passing remarks.',
    'here.deer': 'Close by, teeth, tearing at moss.',
  },
};

/** What can be heard of each trade while there is light to work by, out in the yard. */
const byDay = (d: SoundDef): SoundDef[] => [{ ...d, if: [{ settle: 'settled' }, { open: true }, { night: false }] }];
export const workSounds: Record<string, SoundDef[]> = {
  woodcutter: byDay({ s: 'axe', every: [26, 44], vol: 0.4 }),
  stonecutter: byDay({ s: 'chisel', every: [12, 34], vol: 0.3 }),
  herder: byDay({ s: 'sheep', every: [200, 620], vol: 0.36 }),
  burner: byDay({ s: 'axe', every: [60, 150], vol: 0.32 }),
};
