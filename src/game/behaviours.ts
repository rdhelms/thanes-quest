// Named behaviours: the few things rooms and items need that the rule language cannot express.
// Data refers to them by name with { run: 'name' }.

import { hostile, mend, threat } from '../engine/combat';
import { beaten } from '../engine/foes';
import { gainSkill, hasPerk } from '../engine/growth';
import { goodBed, regarded } from '../engine/goals';
import { listen } from '../engine/heard';
import { depart, goHome, lure, payOff, smokedOut, spare, tollTaken } from '../engine/leave';
import { pay, soldFor } from '../engine/price';
import { claim, goInside, indoorsOf, placeNow } from '../engine/home';
import { cellOf, depthOf, findNear, holdAt, homes, lair, parseWild, passBetween, roomOf, sights, toward, wayTo, wildId } from '../engine/frontier';
import { pointOut } from '../engine/asked';
import { toldAt } from '../engine/glimpse';
import { all, run } from '../engine/rules';
import { DAY_LENGTH, type Behaviour, type Sim } from '../engine/sim';
import { pileHere, takePile } from '../engine/matter';
import { burns, camp, coldOn, deadwood, douse, drift, feed, fireNear, hotHere, inLee, kindle, stage, treesHere, useDeadwood, warm, wornWarmth } from '../engine/cold';
import { makeById, smokeHang, smokeSettle, smokeTake } from '../engine/make';
import { carrierSays, listed, needs, settleAsk, settled, settleDo, settleGive, settleMark, settlePane, settlePay, settleSleep, settleTalk, settleTest, settleWait, tamed, type Step } from '../engine/settle';
import type { ActorState, Want } from '../engine/types';
import { FEASTING } from './data/big';
import { nearestGround } from '../engine/walk';
import { awaits, waitFor } from '../engine/waiting';
import { noFireHere, skylineLost, stormLeft } from '../engine/weather';
import { nearestUnder, nearestVault, parseVaultRoom, planUnder, vaultId } from '../engine/vaults';
import { countryOf } from '../engine/works';
import { farKept, spoils } from './data/spoils';

export { wayTo };

/** What Odd charges for the next tempering, having done `n` already. */
export const TEMPER_COST = (n: number): number => 40 + 30 * n;
/** The same, less what charcoal saves him, once somebody burns it out in the country. */
const temperCost = (sim: Sim, n: number): number => TEMPER_COST(n) - (settleTest(sim, 'trade:burner') ? 10 : 0);

/** The kinds of place the Elder sends a Thane to, and the kinds the folk of the steadings tell of. Their words are in the game's text. */
export const BOUNTY_KINDS = ['camp', 'deadwood', 'crags', 'ruin'];
/** Is this a place the Elder could send somebody to: with something living in it by day, that is there as things stand, and that nobody has been at yet? */
export const wantsDoing = (sim: Sim, x: number, y: number): boolean =>
  !sim.state.rooms[wildId(x, y)]?.dead.length &&
  !tamed(sim, wildId(x, y)) &&
  !!roomOf(sim.content, wildId(x, y))?.spawns?.some((s) => !s.when && sim.content.enemies[s.kind]?.ai !== 'prey' && !sim.content.enemies[s.kind]?.habit && !(sim.content.enemies[s.kind]?.undead && sim.atRest()) && all(sim, s.if));
/** Can whatever keeps a place be got to go without coming to blows: all of it for silver, or all for meat, or by the sun's name? */
export function peaceable(sim: Sim, id: string): boolean {
  const kinds = (roomOf(sim.content, id)?.spawns ?? []).filter((s) => !s.when && all(sim, s.if)).map((s) => sim.content.enemies[s.kind]).filter((e) => e && e.ai !== 'prey' && !e.habit);
  const sun = kinds.filter((e) => e.undead);
  const rest = kinds.filter((e) => !e.undead);
  return (!sun.length || sim.p.words.includes('word:sol')) && rest.every((e) => e.leaves && e.leaves === rest[0].leaves);
}
/** Who is at the bottom of each kind of way down, and whether the thaw puts them to rest. */
const LAST: Record<string, { rests: boolean }> = { barrow: { rests: true }, undercroft: { rests: true }, mine: { rests: false }, cellar: { rests: false }, rootway: { rests: false }, drowned: { rests: false }, windstair: { rests: false }, oldforge: { rests: false } };
/** The nearest way down that still has somebody at the bottom of it to be dealt with. */
export function jobUnder(sim: Sim): { x: number; y: number; kind: string; under: string; name?: string } | null {
  const at = nearestUnder(sim.content, (plan) => !!LAST[plan.def.id] && !sim.state.flags[`${plan.id}.slain`] && !(LAST[plan.def.id].rests && sim.atRest()));
  return at && { x: at.x, y: at.y, kind: at.plan.def.id, under: at.plan.id, ...(at.plan.def.way ? { name: at.plan.name.replace(/^The /, 'the ') } : {}) };
}
/** She names it: the job is that place, or what is under it, and it is on the map. */
export function setJob(sim: Sim, found: { x: number; y: number; kind: string; under?: string; name?: string }, who: string): void {
  const f = sim.state.flags;
  const def = roomOf(sim.content, wildId(found.x, found.y))!;
  const n = Number(f['bounty.n'] ?? 0);
  f['bounty.room'] = def.id;
  // What was news of the last of them is not news of this one.
  delete f['bounty.news'];
  if (found.under) f['bounty.under'] = found.under;
  else delete f['bounty.under'];
  f['bounty.name'] = found.name ?? def.name;
  f['bounty.way'] = wayTo(found.x, found.y);
  f['bounty.what'] = sim.text(`bounty.what.${found.kind}`);
  f['bounty.pay'] = 25 + 15 * n;
  f.goal = def.id;
  delete f['bounty.done'];
  sim.say(sim.fill(sim.text(`bounty.offer.${found.kind}`)), who);
  f['quest:bounty'] = 0;
  sim.setQuest('bounty', 1);
  sim.note('The place is marked on your map.');
}
const RUMOUR_KINDS = ['camp', 'shrine', 'ruin', 'steading', 'crags'];

/** A way down within a few screens that has not been pointed out, or been to the bottom of. */
function wayDownNear(sim: Sim, X: number, Y: number): { x: number; y: number; kind: string } | null {
  let best: { x: number; y: number; kind: string } | null = null;
  for (let r = 1; r <= 4 && !best; r++)
    for (let y = Y - r; y <= Y + r; y++)
      for (let x = X - r; x <= X + r; x++) {
        if (best || Math.max(Math.abs(x - X), Math.abs(y - Y)) !== r) continue;
        const plan = planUnder(sim.content, x, y);
        const id = wildId(x, y);
        if (plan && LAST[plan.def.id] && !sim.state.flags[`${plan.id}.slain`] && !sim.state.flags[`goal.${id}`] && !(LAST[plan.def.id].rests && sim.atRest())) best = { x, y, kind: plan.def.id };
      }
  return best;
}

/** The country past the north gate, where nothing burns and the coal will not wake until the word ends. */
const STILL = ['oldroad', 'windend', 'hanging', 'hollow'];

/** What the pack holds that could be handed over, as somebody turning it out would say it: the first few, and then the rest. */
function carried(sim: Sim): string {
  const all = Object.keys(sim.p.inv).filter((id) => spare(sim, id) > 0 && !sim.content.items[id]?.keep).map((id) => sim.named(id, spare(sim, id)));
  return all.length > 4 ? `${all.slice(0, 3).join(', ')}, and more besides` : listed(all);
}

/** Whoever holds a pass lets the player by: they go from it, and it is open. */
function letBy(sim: Sim, arg: string): void {
  // `id:gone`: they have left it, and nobody stays to stand aside.
  const [id, gone] = arg.split(':');
  const held = sim.rs.actors.filter((a) => a.id.startsWith(`${id}:hold`));
  sim.rs.actors = sim.rs.actors.filter((a) => !held.includes(a));
  sim.state.flags[`pass.${id}`] = true;
  if (!gone) sim.state.flags[`let.${id}`] = true;
  // Whoever stays on, once they have let the player by, is to be seen at once.
  if (sim.state.room === id) sim.muster();
  if (!sim.rs.actors.some((a) => a.kind === 'npc')) depart(sim, held);
  sim.award(`pass.${id}`, 5);
  sim.sound('quest');
}

export const behaviours: Record<string, Behaviour> = {
  listen,
  /**
   * The first time the stranger has been fed at the inn, the Elder comes down to look at them:
   * unless they have been up to her hall already.
   */
  martaEnters: (sim) => {
    const f = sim.state.flags;
    if (f['marta.met']) return;
    f['marta.met'] = true;
    sim.place('marta', { x: 160, y: 112, dir: 'down' });
    sim.say(
      `The door opens and lets the cold in, and the room goes quiet. The woman who comes in is tall and thin and very straight in the back, with a purple muffler, the only colour about her. Somebody says "Elder," and gets up off a stool for her. She does not sit. She looks at you, and only at you, for long enough that you start to feel the cold again.`,
    );
    sim.say(
      `"Who would miss you?" she says.\n\nYou have no answer to that${f['sigga.met'] ? ' either' : ''}.\n\n"Good," she says. "Finish your bowl, and then come up to the hall. It's the long one across the square."`,
      undefined, true,
    );
    sim.place('marta');
    sim.setQuest('hearth', 1);
  },

  /**
   * The toll at a pass held for one: what they take is named the first time it is asked about, and
   * taken the second time (or at once, when the goods they take instead of silver are held out), and they let the traveller by. What is said of what the traveller has is
   * what the traveller has. Somebody with nothing they would take is told so, and whatever else they
   * will settle for is done.
   */
  payToll: (sim, arg) => {
    const [id, only] = String(arg ?? '').split(':');
    const at = parseWild(id);
    const toll = at ? holdAt(sim.content, at[0], at[1])?.toll : undefined;
    if (!toll || !sim.rs.actors.some((a) => a.id.startsWith(`${id}:hold`) && hostile(sim, a))) return;
    const f = sim.state.flags;
    const p = sim.p;
    if (only === 'free') return (f[`free.${id}`] = true), letBy(sim, id), gainSkill(sim, 'speech', 20);
    const { coin, goods, words } = tollTaken(sim, id);
    // Held out less than what is wanted ("offer him 100 silver"), they say so, and take none of it.
    const held = Number(/\b(\d+)\b/.exec(sim.typed ?? '')?.[1] ?? NaN);
    if (toll.short && !holdAt(sim.content, ...at!)?.cross && held < coin) return (f[`toll.${id}`] = true), sim.say(toll.short.replace('%o', String(held)).replace('%n', String(coin)));
    const fill = (text: string): string =>
      text.replace('%n', String(p.gold)).replace('%t', words).replace('%g', carried(sim));
    if (!coin && !goods.length) {
      sim.say(fill(toll.brokeHas && carried(sim) ? toll.brokeHas : toll.broke));
      if (toll.brokeDo) run(sim, toll.brokeDo);
      return;
    }
    // Goods that are taken instead of silver, and held out, need no asking for.
    // (Nor does a price that is held out, called what it is: "give him a penny".)
    const exact = !!toll.price && /\b(?:give|here|pay|hand|offer)\b.*\b(?:penny|coin|(?:one|1|a) silver|fare)\b/i.test(sim.typed ?? '');
    if ((!f[`toll.${id}`] && !exact && !(only === 'goods' && toll.instead)) || only === 'ask') {
      f[`toll.${id}`] = true;
      return void sim.say(fill(goods.length && toll.askGoods ? toll.askGoods : toll.ask));
    }
    // Somebody with a good name gets half of it back.
    const back = regarded(sim, 'half') ? Math.floor(coin / 2) : 0;
    const said = fill(goods.length && toll.paidGoods ? toll.paidGoods : toll.paid) + (back ? ` ${sim.text('tollHalf', String(back))}` : '');
    p.gold -= coin - back;
    for (const [g, n] of goods) sim.lose(g, n);
    letBy(sim, id);
    sim.say(said);
    gainSkill(sim, 'speech', 20);
  },

  /** What was just held out to somebody is taken. */
  handOver: (sim) => {
    const id = Object.keys(sim.p.inv).find((i) => sim.p.inv[i] > 0 && sim.it.some((n) => sim.content.items[i]?.nouns.includes(n)));
    if (id) sim.lose(id);
  },

  /** Whoever keeps this ground gets up and goes back where they came from. */
  goHome,

  /** Whoever keeps this ground paid to leave it (`ask`: only what they would want), or led off it with meat. */
  payOff: (sim, arg) => {
    if (payOff(sim, arg === undefined ? undefined : String(arg))) behaviours.bountyCheck(sim);
  },
  lure: (sim) => lure(sim),

  /** A pass, with nobody left to hold it: what is said if they all went down there, and what if some of them ran. */
  passWon: (sim, arg) => {
    const here = sim.rs.actors.filter((a) => a.id.includes(':hold') && (a.ai.bolt > 0 || a.ai.yield > 0));
    const driven = sim.content.fight!.words.passDriven;
    sim.say(!here.length ? String(arg) : sim.content.enemies[here[0].ref].ai === 'wolf' ? driven.wolf : driven.man);
  },

  /** Those holding a pass let the traveller by: they are gone from it, or stand aside, and it is open. */
  letBy: (sim, arg) => letBy(sim, String(arg ?? sim.state.room)),

  /**
   * Eldmark's register, at Tally Gap: read, or a name written in it. A name typed now is written as
   * typed; tapped, the book gets the name told to Tova, or the one she gave, or a mark.
   */
  register: (sim, arg) => {
    const f = sim.state.flags;
    if (arg === 'read') return void sim.say(`The register of Eldmark: births, marriages and deaths, in a hand that gets older down the pages, and then everybody who has come through this gap, where from, and what they paid. Near the bottom of the last page you find yourself, in your own hand: ${f['register.name']}.`);
    if (f['register.name']) return void sim.say('"You\'re in," says the old man, without looking up. "Once is enough. It\'s a register, not a copybook."');
    const typed = arg === 'named' ? String(f['said.name'] ?? '') : '';
    const told = String(f['tova.told'] ?? '');
    const given = ['', 'Biscuit', 'Door', 'Big Wolf', 'Even'][Number(f['tova.n'] ?? 0)] ?? '';
    const name = typed || told || given;
    const from = ' He reads it upside down. "From?" You find you do not know. He writes beside it, in his own hand: FROM THE VALLEY. "That will do," he says. "Most of them are from somewhere they\'ve left."';
    f['register.name'] = name || 'a stroke and a cross';
    sim.award('register.name', 2);
    sim.sound('take');
    if (typed) return void sim.say(`The old man turns the book round and holds out the pen. You write ${name}, as well as cold fingers let you.${from}`);
    if (told) return void sim.say(`The old man turns the book round and holds out the pen. You write ${name}, the name you told Tova, as well as cold fingers let you.${from}`);
    if (given) return void sim.say(`The old man turns the book round and holds out the pen. You have no name of your own to write, so you write the one Tova gave you: ${name}. The old man reads it upside down, and looks at you over the top of the book. "A child named you," he says. "Those are the ones that stick."`);
    sim.say('The old man turns the book round and holds out the pen. You have no name to write. You make a mark instead, a stroke and a cross. He looks at it a while. "That will do," he says. "Half the book is marks."');
  },

  /** A name told to Tova, in the player's own words. She keeps it; she does not use it. */
  nameTova: (sim) => {
    const f = sim.state.flags;
    const name = String(f['said.name'] ?? '');
    if (f['tova.told']) return void sim.say(`"I know," says Tova. "${f['tova.told']}. I'm keeping it for you."`);
    f['tova.told'] = name;
    const n = Math.max(1, Number(f['tova.n'] ?? 0));
    f['tova.n'] = n;
    const now = ['', 'Biscuit', 'Door', 'Big Wolf', 'Even'][n];
    sim.award('tova.told', 2);
    sim.say(`"${name}." Tova says it twice, to see how it goes. "That's your old one," she says. "From before you came in by the door. I'll keep it for you, in case you want it back." She looks at you hard. "But here you're ${now}."`);
  },

  /** A guard of the north gate, knocked down, gets up again; and is the harder for it. */
  guardRises: (sim) => {
    const def = sim.content.enemies.gateguard;
    for (const a of sim.rs.actors) {
      if (a.ref !== 'gateguard' || a.act !== 'dead') continue;
      sim.rs.dead = sim.rs.dead.filter((id) => id !== a.id);
      if (sim.rs.deadAt) delete sim.rs.deadAt[a.id];
      a.ai = { lv: (a.ai.lv ?? 0) + 2 };
      a.ai.max = Math.round(def.hp * (1 + 0.25 * a.ai.lv));
      a.hp = a.ai.max;
      a.act = 'idle';
      a.t = 0;
      a.ai.stun = 40;
    }
    sim.state.flags.kills = Math.max(0, Number(sim.state.flags.kills ?? 1) - 1);
    sim.note('He goes down. Then, without hurry, he gets up again, and goes back to his place in the row.');
  },

  /** The sun's name is said at the gate: the guards go back into their towers. */
  guardsGo: (sim) => {
    depart(sim, sim.rs.actors.filter((a) => a.ref === 'gateguard'), (a) => ({ x: a.x < 160 ? 112 : 208, y: 116 }));
  },

  /** The word ends. From here the weather is only weather; how soon Hollowmere knows it depends on how the news travels. */
  winterBreaks: (sim) => {
    sim.state.flags['winter.tick'] = sim.state.tick;
    sim.p.cd = {};
  },

  /**
   * The thaw reaches Hollowmere. Whoever walks home arrives after it; whoever is carried home in a
   * breath arrives before it, and it is half a day behind them.
   */
  thawComes: (sim) => {
    const f = sim.state.flags;
    // Not before the morning that the boy who was carried home is to be given his place.
    if (f['boy.home'] && !f['boy.laid'] && !f['dawned.boy.home']) return;
    if (!f['winter.broken'] || f['thaw.home']) return;
    // Nor to somebody who has gone on north, to see the town: the way home has still to be walked.
    if (['hollow', 'farroad', 'fartown'].includes(sim.state.room)) return;
    if (!f['coal.given'] && !f['home.walked'] && sim.state.tick - Number(f['winter.tick'] ?? 0) < DAY_LENGTH / 2) return;
    f['thaw.home'] = true;
    f['hall.thaw'] = true;
    f['north.news'] = FEASTING;
    // It arrives as the player does: the place is come into again, as the thaw has it, so that
    // everybody is where the feast puts them and nothing is described that is not there.
    sim.enterRoom(sim.state.room, sim.p.x, sim.p.y, sim.p.dir);
  },

  /**
   * A night's sleep by the Elder's hearth after the word has ended: it lasts until the thaw has come,
   * however late the word ended, so that one night is always enough.
   */
  sleepTillThaw: (sim) => {
    const f = sim.state.flags;
    behaviours.pass(sim, 'dawn');
    for (let i = 0; i < 3 && sim.state.tick - Number(f['winter.tick'] ?? 0) < DAY_LENGTH / 2; i++) behaviours.pass(sim, 'dawn');
  },

  /** The coal has carried somebody, and wants time by a fire. */
  emberReady: (sim) => {
    sim.state.flags['ember.ready'] = sim.state.tick + DAY_LENGTH / 2;
  },

  /** Reading and deciphering teaches Lore. */
  study: (sim, arg) => gainSkill(sim, 'lore', Number(arg ?? 12)),

  /** Somebody shows the player how a thing is done. `arg` is "skill=amount" of practice. */
  practise: (sim, arg) => {
    const [skill, amount] = String(arg).split('=');
    gainSkill(sim, skill, Number(amount) || 20);
  },

  /** A lit torch sees you through a couple of minutes of darkness. */
  lightTorch: (sim) => {
    const at = cellOf(sim.content, sim.state.room);
    if (!sim.state.flags['hearth.lit'] && at && !depthOf(sim.content, at[0], at[1])) {
      sim.say('You strike a light. The torch catches; and then the flame lies down flat along the pitch, as if a wind were on it, and goes out. Nothing burns in this valley just now.');
      return;
    }
    if (STILL.includes(sim.state.room) && !sim.state.flags['winter.broken']) {
      sim.say('Nothing will burn here. The sparks hang in the air like little red seeds, and go dark where they hang.');
      return;
    }
    sim.state.flags.light = sim.state.tick + 2400;
    // A flame, as a spell's light is not: some places care which.
    sim.state.flags.torch = sim.state.tick + 2400;
    sim.say('The pitch catches and the torch flares. The dark backs off a few paces and waits.');
  },

  /** The torch goes out, if one is burning (a spell's light does not), and `arg` says how. */
  snuff: (sim, arg) => {
    const f = sim.state.flags;
    const until = Number(f.torch ?? 0);
    if (until <= sim.state.tick) return;
    f.torch = 0;
    if (Number(f.light ?? 0) <= until) f.light = 0;
    sim.say(String(arg));
  },

  /** A deadline: `arg` is "flag=ticks", and the flag holds the tick that many from now (see the `due` condition). */
  until: (sim, arg) => {
    const [flag, ticks] = String(arg).split('=');
    sim.state.flags[flag] = sim.state.tick + (Number(ticks) || 0);
  },

  /** In a bed in somebody's house, that is. */
  goodBed,

  /** A night's sleep. */
  rest: (sim) => {
    const p = sim.p;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.sp = p.maxSp;
  },

  /**
   * Time passes: `arg` ticks of it, or with `dusk`, until the stars are out, or with `dawn`, until
   * the next morning has begun, or with `light`, until the first of the light. Whatever has a
   * deadline (a boon, a cooldown, a lit torch) has it all the same.
   */
  pass: (sim, arg) => {
    const phase = ((sim.state.tick + DAY_LENGTH * 0.12) % DAY_LENGTH) / DAY_LENGTH;
    const until = arg === 'dusk' ? 0.66 : arg === 'dawn' ? 0.01 : arg === 'light' ? 0.95 : null;
    const ticks = until !== null ? Math.round((((until - phase + 1) % 1) || 1) * DAY_LENGTH) : Number(arg ?? 0);
    // Whoever waits beside a fire of their own keeps it in.
    if (fireNear(sim)) feed(sim, sim.state.tick + ticks + 400);
    // Wounds mend and breath comes back, as they would have standing still that long.
    sim.passTime(ticks);
  },

  /** Nobody is brought over a bridge in the dark: first light, and light enough to see by. */
  fullLight: (sim) => {
    if (sim.daylight() < 1) while (sim.daylight() < 1) sim.state.tick += 20;
  },

  /** Wait until it is `night`, `day`, or `clear` overhead (or, by day, until the skyline can be seen). */
  waitTill: (sim, arg) => {
    const f = sim.state.flags;
    const fire = fireNear(sim);
    const roof = sim.room.scene.kind !== 'outdoor';
    f['hero.pose'] = 'sit';
    const from = sim.mark();
    if (arg === 'day' && sim.daylight() >= 0.35) behaviours.pass(sim, 'light');
    else if (arg === 'clear') {
      const what = sim.daylight() < 0.35 ? 'sky' : 'view';
      if (!skylineLost(sim) && !awaits(sim, 'sky')) return sim.say('It is as clear as it is going to be.');
      if (!waitFor(sim, what)) return sim.say('You wait two days for it, and it does not clear.');
      return sim.say(what === 'sky' ? 'You wait, looking up now and then. In the end the cloud goes over, and there are stars.' : 'You wait, looking out now and then. In the end it lifts, and you can see a long way.');
    } else waitFor(sim, arg === 'night' ? 'night' : 'day');
    // What came with the light has been told already, and is what was waited for.
    if (arg !== 'night' && sim.since(from).some((e) => e.t === 'say')) return;
    const by = fire ? 'You sit by the fire, and feed it, and wait. ' : roof ? 'You sit down and wait. ' : 'You wait, and stamp your feet, and wait. ';
    sim.say(by + (arg === 'night' ? 'The light goes.' : 'In the end it gets light.'));
  },

  /** A shrine in the wild: once a day it mends whoever asks, and stands over them for a while. */
  bless: (sim, arg) => {
    const key = `blessed.${arg}`;
    if (Number(sim.state.flags[key] ?? 0) > sim.state.tick) {
      sim.say('You say the words again. The stones are quiet. Whatever they give, they have given for today.');
      return;
    }
    const p = sim.p;
    sim.state.flags[key] = sim.state.tick + DAY_LENGTH;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    sim.sound('word');
    sim.award(`shrine.${arg}`, 2);
    gainSkill(sim, 'lore', 10);
    // Different rings were raised to different ends: which boon a shrine gives depends on the shrine.
    const at = parseWild(String(arg)) ?? [0, 0];
    const boon = ['ward', 'might', 'light'][Math.abs(at[0] * 3 + at[1] * 5) % 3];
    sim.state.flags[boon] = sim.state.tick + (boon === 'light' ? 4800 : 2400);
    sim.say(sim.text(`shrine.${boon}`));
    sim.note(sim.text(`shrine.${boon}.note`));
  },

  /** Somebody who walks the wild says what lies nearby. `arg` is who is speaking. */
  rumour: (sim, arg) => {
    const at = parseWild(sim.state.room);
    const who = String(arg ?? '');
    // Every other time it is a way down that nobody has been to the bottom of, if there is one near.
    const turn = Number(sim.state.flags.rumours ?? 0);
    sim.state.flags.rumours = turn + 1;
    const down = at && wayDownNear(sim, at[0], at[1]);
    const found = down ?? (at && findNear(sim.content, at[0], at[1], RUMOUR_KINDS, 4));
    // Each of them says it in their own words, where they have any: "Brekka the trapper" says rumour.kind.camp.brekka.
    const voice = who.split(' ')[0].toLowerCase();
    const said = (key: string): string => (sim.content.text[`${key}.${voice}`] ? `${key}.${voice}` : key);
    // A place with a name of its own is better worth telling of than a camp or a crag.
    const marks = Object.entries(sim.content.frontier?.grid ?? {})
      .filter(([id, cell]) => at && sim.content.text[`rumour.${id}`] && !sim.state.flags[`seen.${id}`] && Math.max(Math.abs(cell[0] - at[0]), Math.abs(cell[1] - at[1])) <= 7)
      // The nearest; but one that somebody else has already told of comes after the rest.
      .sort((a, b) => Number(!!sim.state.flags[`goal.${a[0]}`]) - Number(!!sim.state.flags[`goal.${b[0]}`]) || Math.hypot(a[1][0] - at![0], a[1][1] - at![1]) - Math.hypot(b[1][0] - at![0], b[1][1] - at![1]));
    if (at && marks.length && !(down && turn % 2)) {
      const [id, cell] = marks[0];
      // With a wall between, the way through it is worth more than the way to it.
      const pass = passBetween(sim.content, at, cell);
      const through = pass && sim.content.text['rumour.through'] ? '\n\n' + sim.content.text['rumour.through'].replace('%s', toward(pass[0] - at[0], pass[1] - at[1])) : '';
      sim.say(sim.text(said(`rumour.${id}`), toward(cell[0] - at[0], cell[1] - at[1])) + through, who);
      pointOut(sim, id);
      return;
    }
    if (!at || !found) sim.say(sim.text(said('rumour.kind.none')), who);
    else {
      sim.say(sim.text(said(`rumour.kind.${found.kind}`), toward(found.x - at[0], found.y - at[1])), who);
      pointOut(sim, wildId(found.x, found.y));
    }
  },

  /** On first meeting one of the frontier's folk: remember where they live, for the journal. */
  home: (sim, arg) => {
    const who = String(arg);
    const at = homes(sim.content)[who];
    if (!at) return;
    sim.state.flags[`${who}.home`] = roomOf(sim.content, wildId(at[0], at[1]))?.name ?? '';
    sim.state.flags[`${who}.way`] = wayTo(at[0], at[1]);
  },

  /** A creature with a lair of its own has been asked about: note where it is, and mark the map. */
  haunt: (sim, arg) => {
    const kind = String(arg);
    const at = lair(sim.content, kind);
    const h = sim.content.frontier?.haunts?.find((k) => k.kind === kind);
    const from = h && homes(sim.content)[h.near];
    if (!at || !from) return;
    sim.state.flags[`${kind}.name`] = roomOf(sim.content, wildId(at[0], at[1]))?.name ?? '';
    sim.state.flags[`${kind}.way`] = wayTo(at[0] - from[0], at[1] - from[1]);
    sim.state.flags[`goal.${kind}`] = wildId(at[0], at[1]);
    sim.note('The place is marked on your map.');
  },

  /** The barrow in the valley stays shut, and why; and the first time, where the nearest is that can be opened. */
  mound: (sim, arg) => {
    const f = sim.state.flags;
    const at = nearestVault(sim.content, 'barrow');
    const id = at && wildId(at[0], at[1]);
    const more = id && !f['mound.told'] && !f[`seen.${id}`] ? `\n\n${sim.text('mound.else', `${wayTo(at[0], at[1])} of Hollowmere`)}` : '';
    sim.say(sim.text(`mound.${String(arg)}`) + more);
    if (!more) return;
    f['mound.told'] = true;
    pointOut(sim, id!);
  },

  /** Somebody says where a place with a name of its own is: it goes on the map until it is found. */
  point: (sim, arg) => pointOut(sim, String(arg)),

  /** Mark where one of the frontier's folk lives on the map. */
  mark: (sim, arg) => {
    const at = homes(sim.content)[String(arg)];
    if (at) sim.state.flags[`goal.${arg}`] = wildId(at[0], at[1]);
  },

  /** The hearth-ember: breathed on, it brings its carrier home. Once in a while, and not from a fight. */
  emberHome: (sim) => {
    const f = sim.state.flags;
    if (sim.rs.actors.some((a) => threat(sim, a))) {
      sim.say('You fumble the horn box open. The coal dims, as if to say: not while something is trying to kill you.');
      return;
    }
    if (STILL.includes(sim.state.room) && !f['winter.broken']) {
      sim.say('You open the horn box, afraid, and the coal in it is dull as an old eye; but there is still a coal in it. You breathe on it. Nothing. Nothing burns here, and nothing wakes. You shut the lid.');
      return;
    }
    if (['village', 'hall', 'inn'].includes(sim.state.room)) {
      sim.say('You open the box. The coal glows contentedly. It is already where it wants to be.');
      return;
    }
    if (Number(f['ember.ready'] ?? 0) > sim.state.tick) {
      sim.say('The coal has gone grey, with only a thread of red at its heart. It has carried you once lately, and wants time by a fire before it will do it again.');
      return;
    }
    f['ember.ready'] = sim.state.tick + DAY_LENGTH / 2;
    const late = f['sol.said'] && !f['thaw.home'];
    sim.say(`You breathe on the coal. It flares; the snow, the ${late ? 'wind' : 'cold'} and the long way back all fold up like a letter.`);
    sim.sound('word');
    sim.enterRoom('hall', 160, 124, 'down', late
      ? 'When you can see again you are standing on the Elder\'s hearthstone, with broth in your nose. There is frost on the inside of the shutters, as there was when you left.'
      : 'When you can see again you are standing on the Elder\'s hearthstone, with smoke and broth in your nose. The coal has gone grey. It will want a while by its own fire before it does that again.');
  },

  /** The bell's note stays with whoever rang it: more mana, for good. */
  attune: (sim) => {
    sim.p.maxMp += 10;
    sim.p.mp = sim.p.maxMp;
  },

  /** Odd buys a spare trinket: whichever is carried but not being worn. */
  sellTrinket: (sim) => {
    const p = sim.p;
    const spare = Object.keys(p.inv).find((id) => sim.content.items[id]?.kind === 'trinket' && (p.trinket !== id || p.inv[id] > 1));
    if (!spare) {
      sim.say('"Take it off first, if you mean to sell it," says Odd. "I don\'t buy things off a customer\'s neck."', 'Odd the smith');
      return;
    }
    sim.lose(spare);
    if (p.trinket === spare && !p.inv[spare]) p.trinket = null;
    p.gold += 12;
    sim.sound('take');
    sim.say(`Odd weighs the ${sim.content.items[spare].name} in his palm, bites it, and shrugs. "Twelve silver. I can melt it or sell it on, and either way it's worth twelve."`);
  },

  /** Odd buys back something he made. `arg` is "item=price". What is in hand comes out of it first. */
  buyBack: (sim, arg) => {
    const [id, price] = String(arg).split('=');
    const p = sim.p;
    const it = sim.content.items[id];
    if (!it || !(p.inv[id] > 0)) return;
    sim.lose(id);
    p.gold += Number(price);
    sim.sound('take');
    sim.say(`Odd takes the ${it.name}, turns it over once, and grunts. "${price} silver. It'll be somebody else's soon enough. Most things are."`, 'Odd the smith');
  },

  /** Fenn takes back the books that have been read: they go back on his shelf, and teach a little on the way. */
  shelve: (sim) => {
    const p = sim.p;
    const read = Object.keys(p.inv).filter((id) => {
      const it = sim.content.items[id];
      const teach = it?.use?.find((e) => 'teach' in e);
      return it?.kind === 'tome' && teach && 'teach' in teach && (p.spells.includes(teach.teach) || p.words.includes(teach.teach));
    });
    if (!read.length) {
      sim.say('"Read it first," says Fenn, without looking up. "Then bring it back. That is the whole of the arrangement."', 'Old Fenn');
      return;
    }
    for (const id of read) sim.lose(id);
    sim.sound('take');
    gainSkill(sim, 'lore', 5 * read.length);
    sim.say(
      read.length > 1
        ? 'Fenn takes the books one at a time, looks at each spine, and finds each a gap on the shelf without seeming to look for one. "A book in a pack is only a weight," he says. "A book on a shelf is a book. Come and read them again whenever you like. You will not need to. That is rather the point."'
        : 'Fenn takes the book, looks at the spine, and slides it into a gap on the shelf that you would have sworn was not there a moment ago. "A book in a pack is only a weight," he says. "A book on a shelf is a book."',
      'Old Fenn',
    );
  },

  /** Sigga's mittens: a little more breath, for good. */
  mittens: (sim) => {
    sim.p.maxSp += 8;
    sim.p.sp = sim.p.maxSp;
  },

  /** Runa's tonic: a little more health, for good; and what the cold took out put back, and kept back for half a day. */
  /** Runa buys whatever has been picked out in the country (frostcaps have their own row): one at a time. */
  /** The pot that comes with the first thing Runa teaches, for whoever has none. */
  potToo: (sim) => {
    if (sim.p.inv.brewpot) return;
    sim.give('brewpot');
    sim.note(sim.text('potToo'));
  },
  sellPicked: (sim) => {
    const b = sim.content.brew;
    const ids = Object.keys(b?.plants ?? {}).filter((id) => id !== 'herb' && (sim.p.inv[id] ?? 0) > 0);
    if (!ids.length) return void sim.say('"You\'ve nothing I\'d buy," says Runa. "Frostcaps I\'ll always take."');
    sim.lose(ids[0]);
    sim.sound('take');
    sim.say(`Runa takes ${sim.named(ids[0], 1, true)}, and smells it. "{Price:runa.plant} silver. I'd have picked it myself, but my knees would rather you did."`);
    pay(sim, '+runa.plant');
    soldFor(sim, '+runa.plant');
  },

  /** Halla buys a draught that was brewed: one, the first in the pack. */
  sellBrew: (sim) => {
    const id = Object.keys(sim.p.inv).find((k) => k.startsWith('brew:') && sim.p.inv[k] > 0);
    if (!id) return;
    sim.lose(id);
    sim.sound('take');
    sim.say(`Halla unstops the ${sim.content.items[id]?.name ?? 'draught'}, smells it, and stops it again. "{Price:halla.brew} silver." It goes on the shelf behind her, with the red ones. "If anybody dies of it, I never saw you."`);
    pay(sim, '+halla.brew');
    soldFor(sim, '+halla.brew');
  },

  tonic: (sim) => {
    sim.state.flags.tonic = true;
    sim.p.maxHp += 5;
    sim.p.hp = Math.min(sim.p.maxHp, sim.p.hp + 5);
    warm(sim, 100);
    sim.state.flags['warm.until'] = sim.state.tick + DAY_LENGTH / 2;
  },

  // -------------------------------------------------------------------------------------------
  // The cold, and fires made out in the country

  /**
   * Make a fire where the player stands, out in the country: with wood from the trees here or wood
   * carried, lit with Halla's flint, a torch, or the Flame spell (`arg` 'flame': it has just been
   * cast, and says nothing if there is nothing it could light).
   */
  kindle: (sim, arg) => {
    const p = sim.p;
    const c = sim.content.cold!;
    const cast = arg === 'flame';
    const no = (text: string): void => void (cast || sim.say(text));
    if (sim.rs.actors.some((a) => threat(sim, a))) return no('Not with that about.');
    if (fireNear(sim)) {
      if (!cast && (p.inv[c.fuel] ?? 0) > 0) {
        sim.lose(c.fuel);
        // Anybody's fire takes wood; only one's own is reckoned up.
        if (camp(sim)?.room === sim.state.room) feed(sim, sim.state.tick + burns(sim));
        return sim.say('You put the wood on a stick at a time, the way Halla does, so as not to smother it. It will burn a good while yet.');
      }
      return no('There is a fire burning here already. Sit by it.');
    }
    const trees = treesHere(sim);
    const carried = (p.inv[c.fuel] ?? 0) > 0;
    const lies = deadwood(sim) > 0;
    const pile = !lies && !!pileHere(sim);
    if (!lies && !pile && !carried) return no(trees ? `${c.words.gatherNone} A fire would want wood carried here.` : 'There is nothing here that would burn: not a stick between the snow and the sky. Out in country like this, wood has to be carried. Where there are trees, there is wood to carry.');
    let how = cast ? 'flame' : p.inv.flint ? 'flint' : p.inv.torch ? 'torch' : p.spells.includes('flame') ? 'spell' : '';
    if (how === 'spell') {
      const cost = sim.content.spells.flame?.cost ?? 6;
      if (p.mp < cost) return no('You know the spell for it, but you have not the strength for a spell just now. Halla\'s flint would do it, or a torch.');
      p.mp -= cost;
      how = 'flame';
    }
    if (!how) return no('You have nothing to strike a light with. Halla\'s flint would do it, or a torch, or the Flame spell.');
    // In a wind on open ground a spark will not take, and in a storm nothing will.
    const gale = noFireHere(sim, how, trees);
    if (gale) {
      if (how === 'flame' && !cast) p.mp += sim.content.spells.flame?.cost ?? 6;
      return no(gale);
    }
    if (how === 'torch') sim.lose('torch');
    // Beside the hero, on the side he faces (or toward the middle), so that both can be seen; and he turns to it.
    const sc = sim.scene();
    const side = p.dir === 'left' ? -1 : p.dir === 'right' ? 1 : p.x > 160 ? -1 : 1;
    const [x, y] = nearestGround(sc, Math.max(20, Math.min(300, p.x + side * 24)), Math.max(sc.walkTop + 8, Math.min(160, p.y - 1)), 14);
    kindle(sim, x, y);
    p.dir = x < p.x ? 'left' : 'right';
    // An armful goes on it: of what lies here, or off the stack, or what was carried.
    if (lies) useDeadwood(sim);
    else if (pile) takePile(sim);
    else sim.lose(c.fuel);
    const first = !sim.state.flags['fire.made'];
    sim.state.flags['fire.made'] = true;
    if (first) sim.award('fire.made', 2);
    sim.sound('take');
    sim.state.flags['hero.pose'] = 'sit';
    const wood = lies ? 'lay dead wood on it, knocked free of snow' : pile ? 'lay on it the split logs that were left here' : 'lay on it the wood you carried here';
    const lit =
      how === 'flame' ? `You kick the snow off a patch of ground, ring it with stones and ${wood}. Then you say the spell into the sticks, and they go up all at once, with a sound like a sheet shaken out.`
      : how === 'torch' ? `You kick the snow off a patch of ground, ring it with stones and ${wood}, and push the torch in under it. The pitch does the rest.`
      : `You kick the snow off a patch of ground, ring it with stones and ${wood}. Then you strike the steel. Out here the spark takes: a flame stands up out of the sticks, and it stays up.`;
    // Where there is more of it, a traveller who knows the country takes an armful on for later.
    const more = !carried && deadwood(sim) > 0 && sim.fits(c.fuel) ? (useDeadwood(sim), sim.give(c.fuel), ' You break an armful more to carry, for somewhere there are no trees.') : '';
    const tip = first ? ' Sit by it a while, or sleep by it, if it is night.' : '';
    // A fire where beasts had lain, while they were off after meat: they will not have the place again.
    const off = smokedOut(sim);
    sim.say(lit + more + (off ? ' Whatever had its ground here will smell this for a week, and lie up somewhere else.' : tip));
    if (off && sim.state.flags['bounty.room'] === sim.state.room && !sim.state.flags['bounty.done']) {
      sim.state.flags['bounty.news'] = ` ${sim.text('bounty.smoked')}`;
      behaviours.bountyCheck(sim);
    }
  },

  // Houses with an inside (see engine/home.ts and engine/underroof.ts): made the player's own, and whatever is done in one.
  claim: (sim) => claim(sim),
  house: (sim, arg) => {
    const [what, ...of] = String(arg).split(':');
    // (The way in is there before what is behind the door has come.)
    if (what === 'in') return void (parseWild(sim.state.room) && goInside(sim, sim.state.room));
    indoorsOf(sim.content)?.do(sim, what, of.length ? of.join(':') : undefined);
  },

  /** What can be made, asked for by a rule: one recipe, by its id (see make.ts). */
  make: (sim, arg) => makeById(sim, String(arg)),
  /** Meat hung in the smoke at home (all of it, or one kind), and taken down; and the smoking brought up to date before the fire is put out. */
  smokeHang: (sim, arg) => smokeHang(sim, arg === undefined ? undefined : String(arg)),
  smokeTake: (sim) => smokeTake(sim),
  smokeSettle: (sim) => smokeSettle(sim),

  /** Kick snow over the player's own fire. */
  douseFire: (sim) => {
    douse(sim);
    sim.say('You kick snow over the fire until it stops hissing. A ring of stones and wet black ash.');
  },

  /** A storm sat out: by a fire, under a roof, or hunkered down in the open, until it blows itself out. */
  waitStorm: (sim) => {
    const w = sim.content.weather!.words;
    const left = stormLeft(sim);
    const fire = fireNear(sim);
    const roof = sim.room.scene.kind !== 'outdoor';
    if (fire) feed(sim, sim.state.tick + left + 400);
    if (!roof) sim.state.flags['hero.pose'] = 'sit';
    behaviours.pass(sim, left);
    sim.say(String(hotHere(sim) ? w.waitHot : fire ? w.waitFire : roof ? w.waitRoof : w.waitOpen));
  },

  /** An hour sat by a fire, out in the country, feeding it now and then. */
  sitOut: (sim) => {
    if (hotHere(sim)) {
      behaviours.pass(sim, 400);
      sim.state.flags['hero.pose'] = 'sit';
      return sim.say('You sit where it is warm for an hour, with nothing to feed and nothing to do. Your hands come back to you, and then the rest of you.');
    }
    feed(sim, sim.state.tick + 400 + 400);
    behaviours.pass(sim, 400);
    sim.state.flags['hero.pose'] = 'sit';
    sim.say('You sit by the fire for an hour and feed it now and then. Your hands come back to you, and then the rest of you.');
  },

  /** A night slept by a fire out in the country: built up, and fed in snatches till morning. */
  sleepOut: (sim, arg) => {
    if (arg === 'quilt') {
      sim.state.flags['hero.pose'] = 'sit';
      sim.say('You find what lee there is, get into the quilt with your boots on, and pull it over your head.');
      behaviours.pass(sim, 'dawn');
      behaviours.rest(sim);
      warm(sim, 100);
      return sim.say('It is morning, and there is frost on the outside of the quilt and none on the inside. You are whole, and warm through.');
    }
    sim.state.flags['hero.pose'] = 'sit';
    if (hotHere(sim)) {
      sim.say('You lie down as near to the heat as you can bear, and turn over whenever one side is done. Nothing comes near. It does not like it.');
      behaviours.pass(sim, 'dawn');
      behaviours.rest(sim);
      warm(sim, 100);
      sim.state.flags['slept.out'] = true;
      return sim.say('It is morning, and it has snowed in the night, everywhere but on you. You are whole, and warm through.');
    }
    feed(sim, sim.state.tick + DAY_LENGTH);
    sim.say('You build the fire up, lie down with your back to it, and sleep in snatches, waking to feed it. Something comes to the edge of the light once, and looks, and goes away again.');
    behaviours.pass(sim, 'dawn');
    behaviours.rest(sim);
    warm(sim, 100);
    // By morning it is down to embers.
    sim.state.flags['camp.out'] = sim.state.tick + 300;
    const first = !sim.state.flags['slept.out'];
    sim.state.flags['slept.out'] = true;
    sim.say(`In the grey of the morning it is down to embers, and you are whole, and warm through.${first ? ' It is the first night you have slept out in this country and woken up.' : ''}`);
  },

  /** Rubbing hands, stamping feet, hunkering down: it helps a little, for a while. */
  chafe: (sim, arg) => {
    const p = sim.p;
    if ((p.cd.chafe ?? 0) > 0) return sim.say(arg === 'huddle' ? 'You stay hunkered down with your back to the wind. It gets in more slowly while you do; a fire would do better.' : 'It helped the first time. It helps less each time after that. A fire would help more.');
    p.cd.chafe = 400;
    warm(sim, 5);
    sim.say(
      arg === 'stamp' ? 'You stamp your feet and swing your arms like somebody in a story about somebody cold. It helps, for a while.'
      : arg === 'huddle' ? 'You hunker down in the lee of whatever is nearest, with your back to the wind and your hands in your armpits. It gets in more slowly, as long as you stay put.'
      : 'You rub your hands together hard, and blow into them, and work your fingers until they sting. It helps, for a while.',
    );
  },

  /** "How cold am I?" Said straight, with what is worn and what would mend it. */
  feelCold: (sim) => {
    const s = stage(sim);
    const worn = wornWarmth(sim);
    const out = sim.room.scene.kind === 'outdoor' && sim.afield();
    if (!coldOn(sim)) return sim.say(sim.state.flags['winter.broken'] ? 'A wanderer with more road behind than coin ahead, and not cold. Not any more.' : 'A wanderer with more road behind than coin ahead. You are as warm as anybody is, this winter.');
    const by = fireNear(sim) || drift(sim) > 0;
    const how = by && s > 0 ? ['', 'Chilled still, but it is going out of you.', 'Cold through still: shaking, and stiff in the legs, and weak in the arm. But it is going out of you.', 'Numb still, hands and feet. But it is going out of you, slowly.'] : [
      out && drift(sim) < 0 ? 'Warm enough, for now. Out here it will not last.' : 'Warm enough.',
      'Chilled. Your hands know it, and it is getting further in. A fire would see it off, or a roof, or the valley.',
      'Cold through: shaking, stiff in the legs so that you cannot step out, and weak in the arm. Make a fire, if there is wood about; or get under a roof.',
      'Numb. You cannot feel your hands or your feet, and every step comes slower. The cold will not kill you by itself; it will leave you nothing to fight with. A fire.',
    ];
    const wear = worn >= 60 ? ' What you have on keeps most of the wind out.' : worn >= 30 ? ' What you have on keeps some of the wind out.' : worn > 0 ? ' What you have on keeps a little of the wind out.' : out ? ' Your cloak has seen better winters, and keeps out very little.' : '';
    const fire = fireNear(sim) && s > 0 ? ' The fire is getting into you.' : out && drift(sim) < 0 && inLee(sim) ? ' Close in under the wall here, you are out of the worst of the wind.' : '';
    sim.say(`${how[s]}${wear}${fire}`);
  },

  /** Something given put straight on, without a word about it: whoever gave it saw to that. */
  wrapIn: (sim, arg) => {
    const id = String(arg);
    if (sim.p.inv[id]) sim.putOn(id);
  },

  /** Odd improves what the player carries. `arg` is "weapon" or "armor". Each step costs more than the last. */
  /** What a find turned out to hold ("silver*14 ore*2"): the words of it are settled where it stands, as its telling is. */
  spoils: (sim, arg) => {
    for (const part of toldAt(String(arg ?? ''), sim.state.room, sim.state.flags).split(' ').filter(Boolean)) {
      const [what, n] = part.split('*');
      if (what === 'silver') sim.p.gold += Number(n ?? 1);
      else sim.give(what, Number(n ?? 1));
    }
  },

  /** The country coming back (see engine/settle.ts): `arg` is what is done, or said. */
  settle: (sim, arg) => {
    const [what, of] = String(arg).split(':');
    if (what === 'give') settleGive(sim, of as Want);
    else if (what === 'pay') settlePay(sim);
    else if (what === 'pane') settlePane(sim);
    else if (what === 'talk') settleTalk(sim);
    else if (what === 'carrier') carrierSays(sim);
    else if (what === 'mark') settleMark(sim);
    else if (what === 'ask') settleAsk(sim);
    else if (what === 'sleep') settleSleep(sim);
    else if (what === 'wait') settleWait(sim);
    else if (what === 'taken') sim.say(sim.content.settle!.words[settled(sim, placeNow(sim)) ? 'theirs' : 'taken']);
    else if (what === 'need') needs(sim);
    // Charcoal down the road makes Odd's work cheaper: the prices he has given are given again.
    else if (what === 'charcoal') for (const k of ['weapon', 'armor'] as const) sim.state.flags[`temper.${k}Cost`] = temperCost(sim, sim.p.temper?.[k] ?? 0);
    else settleDo(sim, what as Step);
  },

  // What the Elder has heard of, out in the country, and what is being said at the inn (engine/country.ts).
  country: (sim, arg) => countryOf(sim)?.marta(sim, String(arg)),
  gossip: (sim, arg) => countryOf(sim)?.gossip(sim, String(arg)),

  temper: (sim, arg) => {
    const p = sim.p;
    const what = arg === 'armor' ? 'armor' : 'weapon';
    const held = what === 'armor' ? p.armor : p.weapon;
    const item = held ? sim.content.items[held] : null;
    const temper = (p.temper ??= { weapon: 0, armor: 0 });
    const cost = temperCost(sim, temper[what]);
    if (!item || (what === 'weapon' && item.kind !== 'weapon')) {
      sim.say(what === 'armor' ? '"Temper what? You\'re wearing wool," says Odd. "I can\'t harden wool."' : '"Put a blade in your hand and I\'ll look at it," says Odd. "I don\'t do bows. Bows are carpentry."', 'Odd the smith');
      return;
    }
    // Mail can only be made so thick; an edge can always be made a little truer.
    const done = what === 'armor' ? (item.power ?? 0) + 4 * temper.armor >= 70 : temper.weapon >= 40;
    if (done) {
      sim.say('"There\'s nothing more I can do to that," says Odd, and for once he sounds sorry. "It\'s as good as iron gets. For anything better you\'d want a better smith, and there isn\'t one."', 'Odd the smith');
      return;
    }
    if (p.gold < cost) {
      sim.say(`"It's ${cost} silver for the work," says Odd, "and you're short of it. Charcoal costs, and my time costs more."`, 'Odd the smith');
      return;
    }
    p.gold -= cost;
    temper[what]++;
    sim.state.flags[`temper.${what}Cost`] = temperCost(sim, temper[what]);
    sim.sound('take');
    sim.award(`temper.${what}.${temper[what]}`, 1);
    sim.say(
      what === 'armor' && item.id !== 'mail'
        ? `Odd looks at the ${item.name} as if it had insulted him, takes your ${cost} silver anyway, and spends an hour sewing iron rings under the hide where a blade would land. "It'll turn more than it did. Don't tell anyone I sew."`
        : what === 'armor'
        ? `Odd takes the ${item.name} and your ${cost} silver, and for an hour the square rings. He closes every link that had opened and doubles the rings across the shoulders. "It'll turn more than it did. Try not to test it on purpose."`
        : `Odd takes the ${item.name} and your ${cost} silver. The forge roars; he draws the edge out, quenches it, and tests it on a hair from his own arm. "Better," he says, handing it back. From Odd, that is a poem.`,
    );
    sim.note(`${item.name} +${temper[what]}`);
  },

  /**
   * Toke's dog, called by her name in the pinewood: she comes, and the wolf she ran with goes
   * off up the hill without her. Nothing runs in that wood after.
   */
  ashComes: (sim) => {
    const f = sim.state.flags;
    const living = (ref: string): ActorState[] => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.ref === ref && a.act !== 'dead');
    const wolf = sim.rs.actors.some((a) => a.ref === 'wolf' && a.act !== 'dead' && !beaten(a));
    sim.say('You say her name. The grey dog stops as if she had walked into a wall. Her ears come up, and her head goes over on one side, and for a long moment she only looks at you.');
    // (She is at the hero's heel, and drawn there, from now on.)
    const ash = living('ash');
    sim.rs.actors = sim.rs.actors.filter((a) => !ash.includes(a));
    f['ash.called'] = true;
    f['ash.named'] = true;
    f['pinewood.clear'] = true;
    f['wolves.news'] = ' Ash is at your heel. Toke will want to see her.';
    sim.give('dog');
    sim.sound('quest');
    sim.say('Then she comes, low, with her tail going, the last of the way on her belly, and puts her nose into your hand and leaves it there.');
    depart(sim, living('wolf'), 'n');
    if (wolf) sim.say('The wolf stands a while longer under the pines, watching her. Then it turns and goes off up the hill toward the ridge, by itself.');
  },

  /**
   * The three below the pinewood are told what Gorm said: they give back the sack for the Thane to
   * carry, and go up to the farm, or while there is only one fire in the valley, to the inn.
   */
  thievesGo: (sim) => {
    const f = sim.state.flags;
    sim.say(
      `You tell them what Gorm said: the east field, and the roof, and the harvest at halves.\n\nNobody says anything. The youngest looks at the big man, and the big man looks at the fire${f['camp.fire'] ? '' : ' that is not burning'}, for a long time. Then he lays the sword down in the snow and gets up, slowly, the way a man gets up who has sat in the cold for a week.\n\n"Halves," he says. "He'll be robbed."`,
    );
    sim.setThing('sack', false);
    f['stores.news'] = ' They have given the sack back, for you to carry to Gorm, and gone to him with everything they own.';
    sim.give('grain');
    sim.say(
      `The woman with the bow takes the arrow off the string. She picks the sack up off the chest herself and puts it into your arms. "You carry it in," she says. "He'll want to see it come back over his own doorstep. Not in our hands."`,
    );
    depart(sim, sim.rs.actors.filter((a) => a.kind === 'enemy' && ['eyvind', 'sigrun', 'oda'].includes(a.ref)), 'n');
    f['thieves.farm'] = true;
    // The youngest of them had been keeping something back from the other two.
    if (!f['orun.camp']) sim.p.gold += 12;
    f['orun.camp'] = true;
    sim.sound('quest');
    sim.say(
      `They go up out of the hollow with everything they own on their backs, which is not much. The youngest comes back at a run and pushes a sock into your hand, heavy with silver. "I was keeping it," she says. "Don't tell the others." Then she runs after them.`,
    );
  },

  /**
   * The old reaver is told what Marta said: the ford at first light, the spears on the far side,
   * and the Toft stone. They take the sledge, and go.
   */
  bierGo: (sim) => {
    const f = sim.state.flags;
    sim.say(
      `You tell the old reaver: the ford at first light, the spears left on the far side, and the Toft stone by the barrow door.\n\nHe hears it out without moving. Then he takes his hand off the sledge, for the first time since you came, and rubs his face with it.\n\n"Toft," he says. "She never told us that." Something happens to his face that might be a smile. "Outside the door. She'd have liked that better. She never would sit where she was told."`,
    );
    depart(sim, sim.rs.actors.filter((a) => a.kind === 'enemy' && ['mourner', 'bearer'].includes(a.ref)), 's');
    f['bier.gone'] = true;
    f['bounty.news'] = '';
    f['goal.ragna'] = 'ford';
    sim.sound('quest');
    sim.say(
      `The two younger reavers put their shoulders to the traces, and the sledge goes out of the hollow, south, toward Hollowmere, with the old man walking beside it with his hand on the load.`,
    );
    // The Elder's work is done when she is buried, and not before: until then it is the ford that wants the Thane.
    if (f['bounty.room'] === sim.state.room && !f['bounty.done']) {
      f['bier.owed'] = true;
      delete f.goal;
      sim.setQuest('bounty', 3);
    }
    sim.note('The Elder will be at the ford at first light, and you are wanted there. It is marked on your map, and you can wait there for the light.');
  },

  /** Ragna is under her stone, with the Thane there to see it: that is what the Elder said she would pay for. */
  bierHome: (sim) => {
    const f = sim.state.flags;
    f['goal.ragna'] = false;
    if (!f['bier.owed']) return;
    f['bounty.done'] = true;
    f['quest:bounty'] = 2;
  },

  /**
   * Whoever kept the bottom of a way down (`arg`, an enemy's id) is done with: anybody who was with
   * them is as well, and what they were keeping is the player's. The next of the things that kind of
   * foe keeps, or once all of those have been had, silver and a draught.
   */
  keepings: (sim, arg) => {
    const f = sim.state.flags;
    const kind = String(arg);
    const at = parseVaultRoom(sim.state.room);
    const plan = at && planUnder(sim.content, at[0], at[1]);
    if (!plan || f[`${plan.id}.slain`]) return;
    f[`${plan.id}.slain`] = true;
    f[`slain.${kind}`] = Number(f[`slain.${kind}`] ?? 0) + 1;
    for (const a of sim.rs.actors) {
      if (a.kind !== 'enemy' || a.ref === kind || a.act === 'dead') continue;
      const undead = sim.content.enemies[a.ref]?.undead;
      if (undead) [a.act, a.t, a.hp] = ['dead', 0, 0];
      else a.ai.bolt = 1;
      if (!a.id.startsWith('dyn:') && !sim.rs.dead.includes(a.id)) sim.rs.dead.push(a.id);
    }
    sim.sound('quest');
    // (What is kept in the far countries is counted by itself: see farFeats.)
    const mark = farKept.includes(kind) ? 'farspoil' : 'spoil';
    const next = spoils[kind]?.find((id) => !f[`${mark}.${id}`]);
    const silver = Math.round((next ? 20 : 45) * (1 + plan.level / 3));
    sim.p.gold += silver;
    if (next) {
      f[`${mark}.${next}`] = true;
      sim.say(sim.text('spoils.found', sim.named(next, 1)).replace('%d', String(silver)));
      sim.give(next);
      sim.say(sim.content.items[next].look);
    } else {
      sim.say(sim.text('spoils.more').replace('%d', String(silver)));
      sim.give('potion');
    }
    sim.award(`${plan.id}.slain`, 8);
    if (f['bounty.under'] !== plan.id || f['bounty.done']) return;
    f['bounty.done'] = true;
    sim.setQuest('bounty', 2);
    sim.note("That is the Elder's work done. She will want to hear of it.");
  },

  /** The Elder names a place in the wild that wants dealing with. `arg` is who is speaking. */
  bountyOffer: (sim, arg) => {
    const f = sim.state.flags;
    const who = String(arg ?? '');
    if (f['bounty.room']) {
      // Sent before the thaw to a place that only the dead kept: it has seen to itself, and she wants to be told so.
      const at = roomOf(sim.content, String(f['bounty.room']));
      const rested = !f['bounty.under'] && sim.atRest() && !!at?.spawns?.length && at.spawns.every((s) => s.when || sim.content.enemies[s.kind]?.undead || sim.content.enemies[s.kind]?.habit || sim.content.enemies[s.kind]?.ai === 'prey') && at.spawns.some((s) => sim.content.enemies[s.kind]?.undead);
      sim.say(sim.fill(sim.text(f['bounty.done'] ? 'bounty.remindDone' : rested ? 'bounty.remindRest' : 'bounty.remind')), who);
      return;
    }
    const n = Number(f['bounty.n'] ?? 0);
    // Each task lies further out than the last, and is somewhere still in need of it.
    const fresh = (x: number, y: number): boolean => wantsDoing(sim, x, y);
    // Further out each time at first, starting just beyond the valley; after that, anywhere in the
    // far country that still wants it.
    const edge = sim.content.frontier?.valley?.reach ?? 1;
    const ring = n < 10 ? edge + 1 + n : edge + 5 + ((n * 5) % 9);
    // The first time, it is the reavers with the sledge, who have been sitting there a fortnight.
    // Every other time it is something under the ground: that is where the worst of it lives.
    const deep = n % 2 === 1 && !f.gentle ? jobUnder(sim) : null;
    if (deep) return setJob(sim, deep, who);
    const bier = n === 0 ? [...sights(sim.content)].find(([, s]) => s.id === 'bier')?.[0] : undefined;
    const at = bier && parseWild(bier);
    // Whoever has asked for gentle fights is sent first where it can be done without one.
    const words = (x: number, y: number): boolean => fresh(x, y) && peaceable(sim, wildId(x, y));
    const found = at && fresh(at[0], at[1]) ? { x: at[0], y: at[1], kind: 'bier' } : (f.gentle ? findNear(sim.content, 0, 0, BOUNTY_KINDS, 20, ring, words) : null) ?? findNear(sim.content, 0, 0, BOUNTY_KINDS, 20, ring, fresh);
    if (!found) sim.say(sim.text('bounty.none'), who);
    else setJob(sim, found, who);
  },

  /** Called when a room is cleared: was it the one the Elder asked about? */
  bountyCheck: (sim) => {
    const f = sim.state.flags;
    if (f['bounty.room'] !== sim.state.room || f['bounty.done'] || f['bier.owed'] || f['bounty.under']) return;
    f['bounty.done'] = true;
    sim.setQuest('bounty', 2);
    sim.note("That is the Elder's work done. She will want to hear of it.");
  },

  /**
   * Come to the place the Elder named, and whatever she wanted gone from there is gone: moved on
   * with the thaw, or by itself. That is what she wanted to know, and it is done.
   */
  bountyGone: (sim) => {
    const f = sim.state.flags;
    if (f['bounty.room'] !== sim.state.room || f['bounty.done'] || f['bounty.under']) return;
    // Led off it for a day is not gone.
    if (Number(f[`left.${sim.state.room}`] ?? 0) > sim.state.tick) return;
    // The reavers with the sledge have business of their own, and that is not done by their being elsewhere.
    if (sights(sim.content).get(sim.state.room)?.id === 'bier') return;
    if (sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.ai !== 'prey')) return;
    f['bounty.done'] = true;
    f['bounty.news'] = ` ${sim.text('bounty.goneNews')}`;
    sim.setQuest('bounty', 2);
    sim.say(sim.text('bounty.gone'));
  },

  /** The Elder pays for finished work. */
  bountyPay: (sim, arg) => {
    const f = sim.state.flags;
    const n = Number(f['bounty.n'] ?? 0);
    // The reavers' mother, one way or the other: she was brought over with the Thane there, or will be buried in the morning now that the Elder has heard of her.
    const bier = f['bier.told'] ? '' : f['bier.owed'] && f['bier.seen'] ? 'bier.paySeen' : f['bier.named'] && !f['bier.gone'] ? 'bier.payFought' : '';
    if (bier) f['bier.told'] = true;
    if (bier === 'bier.payFought') f['bier.sent'] = true;
    sim.say(sim.fill(sim.text(bier || 'bounty.pay')), String(arg ?? ''));
    sim.p.gold += Number(f['bounty.pay'] ?? 0);
    sim.award(`bounty.${n}`, 5);
    sim.sound('quest');
    f['bounty.n'] = n + 1;
    // What the saga says of it: nothing, where it had seen to itself, or was the reavers' mother, who is sung of by name.
    if (!f['bounty.news'] && f['bounty.what'] !== sim.text('bounty.what.bier')) [f['bounty.last'], f['bounty.far']] = [`${f['bounty.what']} ${f['bounty.name']}`, f['bounty.way']];
    for (const k of ['bounty.room', 'bounty.under', 'bounty.done', 'bounty.news', 'bier.owed', 'goal']) delete f[k];
    f['quest:bounty'] = 0;
  },

};

