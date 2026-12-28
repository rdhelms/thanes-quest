// What can be done under the towers of the far countries, and with what is brought up out of them, that
// nothing else in the game does: a weapon tempered by the player's own hand at a forge nobody let go
// out, and a horn that the weather stops to listen to. (Rooms: game/data/deepfar.ts.)

import { greatHands } from './greats';
import { skyHere, skyOn, STORMY } from './weather';

/** As far as an edge can be brought, by anybody (Odd's own limit). */
const TRUE = 40;
/** How long the sky stays clear for the horn, and how long until it will hear it again. */
const [CLEAR, AGAIN] = [3600, 9600];

greatHands.runs = {
  ...greatHands.runs,

  /** One heat at the old forge: the weapon in hand a step truer, for nothing. */
  handforge: (sim) => {
    const { p, state } = sim;
    const item = p.weapon && sim.content.items[p.weapon];
    if (!item || item.kind !== 'weapon') return sim.say('It wants a weapon in your hand: something with some iron in it, or at least some weight.');
    const temper = (p.temper ??= { weapon: 0, armor: 0 });
    if (temper.weapon >= TRUE) return sim.say('You lay it on the anvil, and look along it, and there is nothing left to do to it. You put the hammer back.');
    temper.weapon++;
    state.flags[`${state.room}.worked`] = true;
    sim.sound('block');
    sim.say(`You put the ${item.name} in the fire until it is the colour of the fire, and lay it on the anvil, and lift the hammer. You have only ever watched Odd do this. You hit it where it seems to want hitting. When it has stopped hissing you try the edge on a hair, and there are two hairs.`);
    sim.note(`${item.name} +${temper.weapon}`);
    sim.award(`forged.${state.room}`, 4);
  },

  windhorn: (sim) => {
    const f = sim.state.flags;
    const t = sim.state.tick;
    if (!skyOn(sim) || !skyHere(sim)) return sim.say('You blow it. It makes no noise at all, and there is no weather in here to notice.');
    if (Number(f['horn.again'] ?? 0) > t) return sim.say('You blow it. The sky has heard it once already today, and goes on with what it was doing.');
    const rough = STORMY.includes(skyHere(sim)!) || skyHere(sim) === 'fog' || skyHere(sim) === 'snow' || skyHere(sim) === 'rain';
    f['sky.calm'] = t + CLEAR;
    f['horn.again'] = t + AGAIN;
    sim.sound('quest');
    sim.say(rough ? 'You blow it, and there is no sound. It goes on being no sound, wider and wider, out over the country; and where it goes the snow stops in the air, and thinks, and comes straight down, and the cloud opens like a hand.' : 'You blow it, and there is no sound. A long way off, some weather that was coming here thinks better of it.');
  },
};
