import type { Cond, Rule, WeatherDef } from '../../engine/types';

// The weather out in the country. Each kind does something a player can learn: the wind takes the
// warmth faster, cloud keeps the night's cold in, falling snow fills prints and the wind scours
// them, fog and snow shut in what can be seen (both ways), and a spark will not take in a wind on
// open ground. It changes a spell at a time; what comes next can be read in the sky, and by those
// who live with it.

export const weather: WeatherDef = {
  // Three hours of the game's clock: a minute of play.
  slot: 1200,
  kinds: {
    clear: {
      wind: 0.8, sight: 0, fall: 0, cloud: false, bite: 1, night: 1.4,
      look: ['The sky is clear and hard, and the snow shines under it.', 'A clear day: you can see a long way, and the cold comes straight down out of the blue.'],
      lookNight: ['A hard clear night, every star out, and the frost setting hard under them.', 'The sky is clear and the night is cold: nothing between you and the stars to keep the warmth in.'],
      sky: 'Clear, and a long way up. Nothing between you and it, which is why it is so cold.',
      comes: ['The cloud breaks up and blows away. The sky is clear.', 'The last of the cloud goes, and the sky is clear and hard.'],
      time: 'The sky is clear.',
    },
    overcast: {
      wind: 0.7, sight: 0, fall: 0, cloud: true, bite: 0.9, night: 0.4,
      look: ['The cloud has come down low and grey over everything.', 'Cloud from one edge of the sky to the other, grey and even, and the light coming from nowhere in particular.'],
      lookNight: ['Cloud hides the moon and the stars. A darker night, but not so cold.'],
      sky: 'Grey, low and even. It keeps the worst of the cold in, like a lid on a pot.',
      comes: ['Cloud comes over and covers the sky.', 'The sky clouds over, grey from edge to edge.'],
      time: 'The sky is grey.',
    },
    snow: {
      wind: 0.6, sight: 260, fall: 1, cloud: true, bite: 0.95, night: 0.45,
      look: ['Snow is falling, light and steady.', 'A thin snow is coming down, and the far side of the place has gone soft at the edges.'],
      sky: 'Grey, and the snow coming out of it a flake at a time.',
      comes: ['It has started to snow.', 'Snow begins to fall: a few flakes, and then more.'],
      time: 'It is snowing.',
    },
    heavy: {
      wind: 1.2, sight: 150, fall: 2, cloud: true, bite: 1, night: 0.45,
      look: ['Snow is coming down thick and fast, and you cannot see far through it.', 'Heavy snow, falling straight and quiet. Anything a little way off is a grey shape in it.'],
      sky: 'There is no sky: only snow, coming out of a grey that starts just over your head.',
      comes: ['The snow thickens until you can hardly see across the place.', 'It is snowing hard now, big flakes, falling thick.'],
      time: 'It is snowing hard.',
    },
    wind: {
      wind: 2.2, sight: 220, fall: 0, cloud: false, bite: 1, night: 1.2,
      look: ['A hard wind is blowing, and the snow runs along the ground in front of it like smoke.', 'The wind has got up. It lifts the snow off the ground and throws it at your back.'],
      sky: 'Clear, or near enough, with rags of cloud going over fast. The wind is all down here.',
      comes: ['The wind is getting up.', 'The wind rises, and the snow starts to run along the ground.'],
      time: 'A hard wind is blowing.',
    },
    blizzard: {
      wind: 2.8, sight: 85, fall: 3, cloud: true, bite: 1.1, night: 0.5,
      look: ['A blizzard: the wind is driving the snow sideways, and you can see only a few strides through it.', 'The storm is on you: snow driven flat by the wind, and nothing to be seen beyond a few strides.'],
      sky: 'There is no sky, only the snow going past sideways, faster than you could run.',
      comes: ['The storm comes on, the wind and the snow together, and the world closes in.', 'A blizzard. You can hardly see your own feet.'],
      time: 'A blizzard is blowing.',
    },
    fog: {
      wind: 0.2, sight: 95, fall: 0, cloud: true, bite: 1.05, night: 0.6,
      look: ['Freezing fog: everything a little way off is lost in it, and rime is growing on every twig.', 'A white fog has come down. Sound carries in it. Nothing else does.'],
      sky: 'Fog, white and close. You cannot tell where the snow stops and the air starts.',
      comes: ['A fog comes down, white and cold.', 'Mist rises off the snow and thickens into fog.'],
      time: 'There is a freezing fog.',
    },
    // Only once the winter has broken.
    rain: {
      wind: 0.9, sight: 260, fall: 1, cloud: true, bite: 1, night: 0.5,
      look: ['It is raining, steadily, and the ground is running with it.', 'Rain is coming down, and the far side of the place has gone soft at the edges.'],
      sky: 'Grey, with rain coming out of it. Not snow: rain.',
      comes: ['It has started to rain.', 'The rain comes on.'],
      time: 'It is raining.',
    },
  },
  next: {
    clear: [['clear', 0.5], ['overcast', 0.25], ['wind', 0.12], ['fog', 0.13]],
    overcast: [['overcast', 0.35], ['snow', 0.35], ['clear', 0.15], ['fog', 0.1], ['wind', 0.05]],
    snow: [['snow', 0.35], ['heavy', 0.25], ['overcast', 0.25], ['clear', 0.1], ['fog', 0.05]],
    heavy: [['heavy', 0.3], ['blizzard', 0.3], ['snow', 0.3], ['overcast', 0.1]],
    wind: [['wind', 0.35], ['blizzard', 0.25], ['clear', 0.3], ['overcast', 0.1]],
    blizzard: [['blizzard', 0.4], ['heavy', 0.3], ['wind', 0.2], ['snow', 0.1]],
    fog: [['fog', 0.35], ['overcast', 0.3], ['clear', 0.25], ['snow', 0.1]],
  },
  // The first day is kind to somebody new to the country; then each kind of weather comes round
  // once before long, the first storm last, and foretold.
  first: ['overcast', 'snow', 'snow', 'overcast', 'clear', 'clear', 'clear', 'overcast', 'fog', 'fog', 'overcast', 'clear', 'wind', 'wind', 'clear', 'overcast', 'snow', 'heavy', 'blizzard', 'heavy', 'snow', 'overcast'],
  // Once the winter has broken the weather goes on, and it is another weather: rain (which is snow
  // above the snow line), mild days, a wind with no edge to it, and mist off the wet ground.
  thaw: {
    first: ['rain', 'overcast', 'rain', 'clear', 'clear', 'wind', 'overcast', 'rain', 'fog', 'clear', 'clear', 'overcast'],
    next: {
      clear: [['clear', 0.55], ['overcast', 0.3], ['wind', 0.15]],
      overcast: [['overcast', 0.3], ['rain', 0.4], ['clear', 0.3]],
      rain: [['rain', 0.4], ['overcast', 0.3], ['clear', 0.15], ['fog', 0.15]],
      wind: [['wind', 0.3], ['clear', 0.4], ['rain', 0.3]],
      fog: [['clear', 0.6], ['overcast', 0.4]],
    },
    kinds: {
      clear: {
        look: ['The sky is clear, and there is some warmth in the sun.', 'A clear day, and mild. Everything that can drip is dripping.'],
        lookNight: ['A clear night, and not a hard one. Water is running somewhere in the dark.', 'The stars are out, and the puddles have them too.'],
        sky: 'Clear, and a softer blue than it was.',
        comes: ['The cloud breaks up, and the sun comes out.', 'The last of the cloud goes over, and the sky is clear.'],
      },
      overcast: {
        look: ['Grey cloud from edge to edge, moving.', 'The cloud is low, and the air under it is mild and wet.'],
        lookNight: ['Cloud hides the moon and the stars. It is a mild night, and a dark one.'],
        sky: 'Grey, low, and going somewhere.',
      },
      wind: {
        look: ['A west wind is blowing, wet and strong, with no edge to it.', 'The wind has got up, and the puddles run in front of it.'],
        sky: 'Rags of cloud, going over fast.',
        comes: ['The wind is getting up.', 'The wind rises, out of the west.'],
      },
      fog: {
        look: ['Mist is coming up off the wet ground, and everything a little way off is lost in it.', 'A white mist has come down. You can hear water in it on every side.'],
        sky: 'Mist, white and close.',
        comes: ['A mist comes up off the wet ground.', 'Mist rises, and thickens.'],
        time: 'There is a mist.',
      },
    },
    gone: ['rimeice'],
  },
  // The old watchtower, the Hanging Tree and the Giant's Table keep the weather their stories are told in.
  keep: ['tower', 'hangtree', 'dolmen'],
  exposed: ['open', 'mere', 'shrine', 'pass'],
  plants: { rimeice: 'clear', amber: 'blown', starwort: 'clear', crowberry: 'bare', moss: 'bare' },
  words: {
    filledTracks: 'Whatever prints there were here, the new snow has filled them in. There is nothing to read until something walks this way again.',
    scouredTracks: 'The wind has scoured the snow smooth here. Whatever prints there were, it has taken them.',
    rainedTracks: 'Whatever prints there were here, the rain has washed them out. There is nothing to read until something walks this way again.',
    rainedFollow: 'There is nothing left to follow: the rain has washed the prints out.',
    rainedTrail: 'The prints you were following have been washed out by the rain.',
    noFireRain: 'The rain puts it out as fast as it catches. Get in among trees, or rocks, or wait for it to stop.',
    filling: 'The prints on the ground are losing their edges already.',
    filledFollow: 'There is nothing left to follow: the new snow has filled the prints in.',
    scouredFollow: 'There is nothing to follow. The wind has wiped the snow clean.',
    lostTrail: 'The prints you were following are gone under the new snow.',
    sweep: 'VETH. The word goes over the ground like a broom: the new snow lifts off it in a sheet and blows away, and the old crust is bare again, with whatever marks it has.',
    solBreak: 'For a moment the cloud tears open over you, and there is sun on the snow.',
    solNight: 'For a moment the cloud tears open over you, and it is broad day on the snow, at this hour. Then there are stars in the gap.',
    solNightLook: 'The cloud is torn open overhead, for now, and there are stars in the gap.',
    solFog: 'For a moment the fog thins and lifts, as if the sun had looked through it, and you can see a long way.',
    solStorm: 'For a moment the sun shows through the storm, a pale coin, and the snow goes gold in it.',
    solLook: 'The cloud is torn open overhead, for now, and the sun is on the snow.',
    window: 'A lit window shows through it, to the %s.',
    windowHere: 'The lit window shows through it, as plain as a lantern.',
    solFogLook: 'The fog is lifted for now, as if the sun had looked through it.',
    vethFog: 'The word goes out across the snow, and the fog goes with it, torn open for a little way.',
    iskaSnow: 'The snow stops in the air all round you, and the wind with it.',
    stillLook: 'The falling snow stands still in the air all round you, every flake, and the wind is holding its breath.',
    noSpark: 'The wind takes every spark before it can catch. Not out here in the open: get in among trees, or rocks, or wait for it to drop. A fire lit by a spell would take.',
    noFire: 'Not in this. The storm would have a fire out of your hands before it caught. In among trees or rocks it might take; out here, nothing will.',
    ring: 'There is a ring round the moon.',
    backing: 'The wind has backed round into the north-east, and it smells of snow.',
    tops: 'The far tops have gone soft and grey, as if somebody were rubbing them out.',
    ravensLow: 'The ravens are keeping low, and quiet.',
    fogComing: 'The snow is smoking: a mist is rising off it in the hollows.',
    clearing: 'There is a brightness low down under the edge of the cloud.',
    noSigns: 'Nothing in it says anything different is coming.',
    waitHot: 'You keep close in to where it is warm, and turn the other side to it now and then, and wait. It is hours before the storm blows itself out. The snow never gets as far as the ground here.',
    waitFire: 'You keep the fire fed and your back to the wind, and wait. It is hours before the storm blows itself out, and the fire sees you through it.',
    waitRoof: 'You sit it out under the roof, listening to the wind try the door. Hours later it blows itself out.',
    waitOpen: 'You hunker down with your back to it, and wait. It is a long time before the storm blows itself out, and the cold has had all that time to get in.',
    notStorm: 'It is not blowing hard enough to sit out. Walk on.',
    valley: 'In the valley the weather is the valley\'s own: still, and a little snow. Out past it is another matter.',
  },
};

/** Who reads the weather, and how they put it (first, how they put it once the thaw has come): Halla by the chimney, Ivar by his knees, Brekka by the beasts. */
const forecast = (lines: Record<'storm' | 'snow' | 'wind' | 'fog' | 'clearing' | 'fair', string>, mild: Record<'rain' | 'wind' | 'fair', string>): { if?: Cond[]; say: string }[] => [
  { if: [{ thaw: 1 }, { sky: 'ahead:rain' }], say: mild.rain },
  { if: [{ thaw: 1 }, { sky: 'ahead:wind' }], say: mild.wind },
  { if: [{ thaw: 1 }, { not: { sky: 'ahead:fog' } }, { not: { sky: 'ahead:clearing' } }], say: mild.fair },
  ...(['storm', 'snow', 'wind', 'fog', 'clearing'] as const).map((k) => ({ if: [{ sky: `ahead:${k}` }], say: lines[k] })),
  { say: lines.fair },
];

export const forecastTopics: Record<string, { if?: Cond[]; say: string }[]> = {
  halla: forecast({
    storm: `"There's a storm coming. I can hear it in the chimney before it's anywhere." She bangs the ladle on the pot. "If you're going out, go now and get where you're going. Or don't go."`,
    snow: `"Snow before long. The fire's drawing badly." She does not look up. "That's all the almanac I need."`,
    wind: `"Wind. The shutters have been talking all morning. It'll be blowing the snow about out there."`,
    fog: `"Fog. The smoke's lying down on the roofs instead of going up. Out there you'll not see your hand."`,
    clearing: `"It'll blow itself out by and by. They always do. It's the waiting that costs."`,
    fair: `"Fair, for a while. Don't thank me, I only run an inn."`,
  }, {
    rain: `"Rain." She listens to the chimney. "I'd forgotten the sound of it coming."`,
    wind: `"Wind, but a soft one. Good for the washing. There's six weeks of washing."`,
    fair: `"Fair, and mild with it. Don't thank me, I only run an inn."`,
  }),
  ivar: forecast({
    storm: `"My knees say a storm." He rubs one. "They've never been wrong, and I've never once been glad they were right. Get under something before it comes."`,
    snow: `"Snow coming. The left knee." He thinks about it. "The right one says a lot of snow, but the right one exaggerates."`,
    wind: `"Wind. You'll feel it on the open ground first. Keep to the trees and it can't find you."`,
    fog: `"Fog, by and by. The knees go quiet before a fog. Everything goes quiet."`,
    clearing: `"It's going off. The knees have stopped complaining, and they'd say if there was more."`,
    fair: `"Clear and cold. The knees are content, which is the worst news there is for your fingers. A clear night's the coldest night."`,
  }, {
    rain: `"Rain. Both knees." He sounds pleased about it. "I've not had a rain knee since autumn."`,
    wind: `"Wind, by and by. It'll dry the paths, if it does nothing else."`,
    fair: `"Fair. The knees have nothing to say, and nor have I."`,
  }),
  brekka: forecast({
    storm: `"Storm. The hares have gone to ground, and the hares know." She taps your chest with the knife. "When the beasts get under cover, you get under cover."`,
    snow: `"Snow. You can smell it." She sniffs. "It'll fill every print in the country, so if you're tracking anything, track it now."`,
    wind: `"Wind's backing. It'll blow. Prints on the open ground won't last the afternoon."`,
    fog: `"Fog coming. You'll walk past a wolf at twenty paces and neither of you the wiser. That can go either way."`,
    clearing: `"It's breaking. The beasts'll be out after it, and hungry."`,
    fair: `"Fair. A good day for tracking. A bad night for sleeping out: a clear night bites."`,
  }, {
    rain: `"Rain. It'll wash out every print in the country, so if you're tracking anything, track it now."`,
    wind: `"Wind. It won't touch a print in mud. It'll carry your smell a mile, though."`,
    fair: `"Fair. And mud. I never thought I'd be glad to see mud."`,
  }),
};

/** Asked of these by a row in their talk. */
export const forecastAsked = ['halla', 'ivar', 'brekka'];

/** Sitting a storm out. */
export const weatherRules: Rule[] = [
  { on: ['wait storm', 'sleep storm', 'sit storm', 'huddle storm'], if: [{ sky: 'storm' }, { calm: true }], do: [{ run: 'waitStorm' }] },
  { on: ['wait storm', 'sleep storm', 'sit storm', 'huddle storm'], if: [{ calm: false }], do: [{ say: 'Not with that about.' }] },
  { on: ['wait storm', 'sleep storm', 'sit storm', 'huddle storm'], if: [{ afield: false }], do: [{ say: String(weather.words.valley) }] },
  { on: ['wait storm', 'sleep storm', 'sit storm', 'huddle storm'], do: [{ say: String(weather.words.notStorm) }] },
];
