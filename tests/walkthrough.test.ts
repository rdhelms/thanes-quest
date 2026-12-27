import { describe, expect, it } from 'vitest';
import { questKey } from '../src/engine/rules';
import { vaultRoomId, planUnder } from '../src/engine/vaults';
import { parseWild } from '../src/engine/frontier';
import { content } from '../src/game/content';
import { Bot, awardsOnOffer, game, offered, played, pointsOnOffer } from './helpers';

/**
 * STATES=<dir> npm test keeps the game as it stands at each point of the story, in <dir>, for
 * `npm run qa -- talk <dir>` and `npm run qa -- looks <dir>`.
 */
function keep(name: string, bot: Bot): void {
  const node = (globalThis as { process?: { env: Record<string, string | undefined>; getBuiltinModule(id: string): { writeFileSync(f: string, s: string): void } } }).process;
  const dir = node?.env.STATES;
  if (dir) node!.getBuiltinModule('node:fs').writeFileSync(`${dir}/${name}.json`, JSON.stringify(bot.sim.state));
}

/**
 * Plays the whole game from a new start, earning every point on offer, using nothing but the intents a
 * keyboard sends: no teleporting, no flags set by hand. If any room, rule, fight or quest is
 * broken, this fails.
 */
function playThrough(reloadEvery = 0, sloth = 0): Bot {
  const bot = new Bot(game());
  bot.reloadEvery = reloadEvery;
  bot.sloth = sloth;
  const { sim } = bot;
  const has = (item: string): boolean => (sim.p.inv[item] ?? 0) > 0;
  const said = (): string => bot.log.join(' ');

  // The ford, then down toward the one roof with smoke at it.
  bot.walkTo(196, 162, 20);
  expect(bot.say('read sign')).toContain('HOLLOWMERE');
  bot.travel('village');
  expect(bot.say('look')).toContain('smoke from only one');
  bot.walkTo(172, 126, 12);
  bot.say('take hatchet');
  bot.say('equip hatchet');
  expect(sim.p.weapon).toBe('hatchet');
  bot.meet('sigga');
  expect(bot.say('talk to sigga')).toContain('Kettle and Helm');
  bot.meet('odd');
  expect(bot.say('talk to the smith')).toContain("That's the trade");

  // Everybody is in the one room with a fire. The Elder comes down to look at the stranger.
  bot.door('inn');
  expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(4);
  bot.meet('halla');
  // She has what is needed for the road out in the same breath as the errand: nobody is sent back for it.
  const halla = bot.say('talk to halla');
  expect(halla).toContain('Who would miss you');
  expect(halla).toContain('never last past the bridge');
  expect(sim.state.flags[questKey('hearth')]).toBe(1);
  expect(has('flint') && has('coals')).toBe(true);
  bot.meet('gorm');
  expect(bot.say('talk to farmer')).toContain('seed grain');
  bot.meet('toke');
  expect(bot.say('talk to hunter')).toContain('Clear that wood');
  // Whoever asks Halla for the news hears what Toke has not said: his dog went out, and did not come back.
  bot.meet('halla');
  expect(bot.say('ask halla about work')).toContain('Ash');
  bot.meet('fenn');
  bot.say('talk to fenn');
  expect(bot.say('ask fenn about the tarn')).toContain('amulet');
  keep('a-cold-inn', bot);
  bot.door('village');

  // The hall: a girl under every fur in Hollowmere, and an errand.
  bot.door('hall');
  expect(said()).toContain('Not there');
  bot.meet('marta');
  expect(bot.say('talk to elder')).toContain('You, I can spare');
  expect(sim.state.flags[questKey('hearth')]).toBe(2);
  expect(String(sim.state.flags['goal.runa'])).toMatch(/^wild_/);
  bot.door('village');
  bot.walkTo(146, 124, 12);
  expect(bot.say('take wood')).toContain('dry all through');
  expect(has('log')).toBe(true);
  keep('b-errand', bot);
  // A fire will not take here. Not even laid properly, on the Elder's own hearth.
  bot.door('hall');
  bot.walkTo(160, 112, 10);
  expect(bot.say('lay the log on the hearth')).toContain("It won't take");
  expect(bot.say('light the fire')).toContain('while I');
  expect(bot.say('give the flint to the elder')).toContain('If you knew what they were saying');
  bot.door('village');

  // West: Toke's wood, where one of the two lying up is not a wolf. Called by her name, she comes;
  // and the wolf she ran with goes off up the hill without her.
  bot.travel('wild_-1_0');
  bot.truce.add('wolf');
  bot.truce.add('ash');
  bot.exit('w');
  expect(sim.state.room).toBe('pinewood');
  expect(bot.say('call ash')).toContain('walked into a wall');
  bot.truce.clear();
  expect(has('dog')).toBe(true);
  expect(sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead').length).toBe(0);
  // Below the pinewood, the three who took Gorm's grain. Asked rather than fought, they say what it
  // is for; Gorm works out the rest; and they bring it back themselves, and go to him.
  for (const k of ['eyvind', 'sigrun', 'oda']) bot.truce.add(k);
  bot.travel('camp');
  expect(bot.say('talk to robber')).toContain("You don't eat seed");
  bot.travel('village');
  bot.door('inn');
  bot.meet('gorm');
  expect(bot.say('talk to farmer')).toContain('He wants a field');
  bot.door('village');
  bot.travel('camp');
  expect(bot.say('talk to robber')).toContain('Halves');
  expect(has('grain')).toBe(true);
  bot.truce.clear();
  bot.walkTo(56, 162, 14);
  expect(bot.say('open chest')).toContain('None of it was theirs');
  bot.travel('ridge');
  bot.fight();
  bot.walkTo(152, 132, 12);
  expect(bot.say('touch the rune')).toContain('VETH');
  // Back through the village (the short way south runs through the robbers' camp, which wants a
  // word first), over the bridge, where the coals die, and on to the old watchtower, where a fire lights.
  bot.travel('village');
  bot.travel('ford');
  bot.travel('tower');
  expect(has('coals')).toBe(false);
  expect(said()).toContain('black and cold');
  bot.fight();
  bot.walkTo(100, 138, 12);
  expect(bot.say('read the stone')).toContain('ISKA');
  bot.walkTo(126, 152, 12);
  expect(bot.say('light a fire')).toContain('waiting all its life');
  bot.waitFor('word:iska');
  expect(bot.say('iska')).toContain('fixed as nails');
  expect(sim.state.flags['tower.fire']).toBe(false);

  // Out past the watchtower: Runa, and the black bottle.
  const runa = String(sim.state.flags['goal.runa']);
  bot.travel(runa);
  bot.meet('runa');
  expect(bot.say('talk to runa')).toContain('"If," says Runa');
  expect(has('bottle')).toBe(true);
  expect(bot.say('ask runa about the stone')).toContain('milk froze');
  expect(sim.state.flags[questKey('hearth')]).toBe(3);

  keep('c-bottle', bot);

  // Home by the tarn: freeze it, and take what the ice kept.
  bot.travel('tarn');
  bot.waitFor('word:iska');
  expect(bot.say('iska')).toContain('thickens');
  bot.walkTo(124, 137, 4);
  bot.say('take amulet');
  expect(has('amulet')).toBe(true);
  bot.door('hut');
  bot.walkTo(122, 150, 14);
  bot.say('take tome');
  expect(bot.say('read tome')).toContain('how fire is spoken to');
  bot.door('tarn');

  // The inn again: Toke's dog home and his bow given, twenty-five silver from Gorm (and no cheese,
  // with three more to feed), a book for the amulet, and a sword.
  bot.travel('village');
  bot.door('inn');
  bot.meet('toke');
  // A long walk can fill the pack with pelts; a player makes room for a bow and a book.
  while (bot.sim.load() + 6 > bot.sim.limit() && has('pelt')) bot.say('drop pelt');
  expect(bot.say('talk to hunter')).toContain("You'll get used to her");
  expect(has('bow')).toBe(true);
  bot.meet('gorm');
  expect(bot.say('talk to farmer')).toContain('twenty-five silver');
  while (bot.sim.load() + 6 > bot.sim.limit() && has('pelt')) bot.say('drop pelt');
  bot.meet('fenn');
  expect(bot.say('give amulet to fenn')).toContain('Light');
  bot.say('read tome');
  expect(sim.p.spells).toContain('light');
  bot.walkTo(44, 118, 16);
  bot.door('village');
  bot.meet('odd');
  sellAll(bot, 'pelt');
  if (sim.p.gold >= 25) {
    expect(bot.say('buy sword')).toContain('iron sword');
    bot.say('equip sword');
  }

  keep('d-before-hall', bot);
  // The hall. This time the word on her lips is one the stranger knows.
  bot.door('hall');
  expect(said()).toContain('You know that word');
  bot.walkTo(160, 112, 10);
  expect(bot.say('give the bottle to the girl')).toContain("She can't swallow");
  // She said the table, and the table it is: the bottle stays there, in the picture and in LOOK.
  expect(bot.say('put the bottle on the table')).toContain('where Marta can reach it');
  expect(has('bottle')).toBe(false);
  expect(bot.say('look at the table')).toContain("Runa's bottle");
  expect(bot.say('take the bottle')).toContain('Leave it');
  expect(bot.say('light the fire')).toContain('while I');
  bot.meet('marta');
  expect(bot.say('hold out the flint to the elder')).toContain('She stops.');
  expect(sim.state.flags[questKey('hearth')]).toBe(4);
  // Nobody walks out now.
  makeForTheDoor(bot);
  expect(sim.state.room).toBe('hall');
  expect(said()).toContain('You turn round');
  bot.walkTo(160, 112, 10);
  expect(bot.say('strike the flint')).toContain('It is the best noise you have heard');
  expect(sim.state.won).toBe(true);
  expect(has('ring')).toBe(true);
  expect(has('bottle')).toBe(false);
  // The village has come in to see whether it would take, and Tova is asleep. The night ends at the door.
  expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(7);
  expect(has('ember')).toBe(false);
  makeForTheDoor(bot);
  expect(said()).toContain("I'll keep the broom");
  expect(has('ember')).toBe(true);
  expect(sim.state.room).toBe('hall');
  expect(said()).toContain('smoke from every roof');
  keep('e-lit', bot);
  bot.meet('tova');
  expect(bot.say('talk to tova')).toContain('Biscuit');
  return bot;
}

/** Make for the hall door, at a time when something may turn the walker back from it. */
function makeForTheDoor(bot: Bot): void {
  try {
    bot.door('village');
  } catch {
    // Turned back: which is what was being found out.
  }
}

/** Sell every one of a thing to whoever is at hand, as long as they are buying. */
function sellAll(bot: Bot, item: string): void {
  for (let n = bot.p.inv[item] ?? 0; n > 0; n = bot.p.inv[item] ?? 0) {
    bot.say(`sell ${item}`);
    if ((bot.p.inv[item] ?? 0) >= n) throw new Error(`Nobody here would buy the ${item}: ${bot.log[bot.log.length - 1]}`);
  }
}

const STORY = ['hearth', 'stores', 'wolves', 'errand'];

describe('walkthrough', () => {
  it('can be played from the first screen to the end of the first saga', () => {
    const bot = playThrough();
    const { state } = bot.sim;
    expect(state.won).toBe(true);
    for (const id of STORY) expect(state.flags[questKey(id)], id).toBe(content.quests[id].done);
    expect(state.player.words.sort()).toEqual(['word:iska', 'word:veth']);
    expect(state.player.spells.sort()).toEqual(['flame', 'light']);
    expect(state.score).toBeGreaterThan(100);
    // QA=1 npm test prints how the story left the player, for judging pace.
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.QA) {
      const p = state.player;
      console.log(JSON.stringify({ minutes: Math.round(state.tick / 1200), level: p.level, maxHp: p.maxHp, gold: p.gold, score: state.score, skills: Object.fromEntries(Object.entries(p.skills).map(([k, v]) => [k, v.lv])), minHp: bot.minHp }));
    }
  }, 120_000);

  it('plays out identically every time', () => {
    expect(playThrough().sim.state).toEqual(playThrough().sim.state);
  }, 120_000);

  it('plays out identically when saved and restored every few seconds along the way', () => {
    // Nothing the game knows may live anywhere but in what is saved.
    expect(playThrough(37).sim.state).toEqual(playThrough().sim.state);
  }, 120_000);
});

describe('a slower hand', () => {
  it('can still finish the first saga, if not comfortably', () => {
    // A player who dithers most of a second after every swing, and never once raises a guard.
    const bot = playThrough(0, 14);
    expect(bot.sim.state.won).toBe(true);
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.QA) console.log('SLOW ' + JSON.stringify(bot.minHp));
  }, 120_000);
});

describe('a Thane', () => {
  it('can go north to where the wind stops, and come home, and do everything else there is to do', async () => {
    const { homes, lair, roomOf } = await import('../src/engine/frontier');
    // Saved and restored every few seconds throughout, as a real player's game would be.
    const bot = playThrough(61);
    const { sim } = bot;
    const has = (item: string): boolean => (sim.p.inv[item] ?? 0) > 0;
    const cell = (at: [number, number]): string => `wild_${at[0]}_${at[1]}`;
    /** Whatever the journal says just now must have every blank filled in. */
    const journalReads = (): void => {
      for (const q of Object.values(content.quests)) {
        const stage = Number(sim.state.flags[questKey(q.id)] ?? 0);
        if (!stage || !q.stages[stage]) continue;
        const line = sim.fill(q.stages[stage]);
        expect(line, q.name).not.toMatch(/\{|  | ,| \.|at , /);
        // A blank with a value given in the content is an aside, there until it is cleared on purpose.
        for (const hole of q.stages[stage].match(/\{[\w.]+\}/g) ?? []) if (content.flags?.[hole.slice(1, -1)] === undefined) expect(String(sim.state.flags[hole.slice(1, -1)] ?? content.flags?.[hole.slice(1, -1)] ?? ''), `${q.name} ${hole}`).not.toBe('');
      }
    };
    const elder = (): void => {
      bot.travel('village');
      bot.door('hall');
      bot.meet('marta');
    };

    keep('f-morning', bot);
    // The morning after: it is colder every day, and the Elder can count.
    bot.meet('marta');
    expect(bot.say('talk to elder')).toContain("He'll be half right");
    expect(sim.state.flags[questKey('north')]).toBe(1);
    expect(bot.say('ask the elder about her name')).toContain('nine years old');
    bot.door('village');
    expect(bot.say('look')).toContain('smoke standing straight up from every roof');
    // Odd is at his forge, and has something to say that is not about iron.
    bot.meet('odd');
    expect(bot.say('talk to the smith')).toContain('for the sword');
    if (!has('sword')) {
      expect(bot.say('buy sword')).toContain('iron sword');
      bot.say('equip sword');
    }
    bot.door('inn');
    bot.walkTo(44, 118, 16);
    expect(bot.say('put the hatchet in the chest')).toContain('You put the hatchet in the chest');
    bot.meet('halla');
    expect(bot.say('talk to halla')).toContain('A day and a night');
    while (sim.p.gold >= 6 && (sim.p.inv.potion ?? 0) < 3 && sim.fits('potion')) bot.say('buy potion');
    bot.door('village');

    // Fenn, on his knees on the shore, and his sum.
    bot.travel('tarn');
    bot.door('hut');
    expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(1);
    expect(bot.say('look')).toContain('moonstone');
    bot.meet('fenn');
    expect(bot.say('ask fenn why')).toContain('Do the sum');
    expect(sim.state.flags[questKey('north')]).toBe(2);
    expect(sim.state.flags['goal.dolmen']).toBe('dolmen');
    // A Thane who has VETH already is not sent to learn it.
    expect(sim.fill(content.quests.north.stages[2])).toContain('Giant\'s Table');
    expect(sim.fill(content.quests.north.stages[2])).not.toContain('VETH');
    journalReads();
    expect(bot.say('return the books to fenn')).toContain('on a shelf is a book');
    bot.door('tarn');

    keep('g-sum', bot);
    // The Elder's work: out to wherever she names, and back to be paid. It is how a Thane comes by silver.
    const work = (): void => {
      elder();
      bot.say('talk to elder');
      if (!sim.state.flags['bounty.room']) bot.say('ask elder about work');
      const target = String(sim.state.flags['bounty.room']);
      const pay = Number(sim.state.flags['bounty.pay']);
      journalReads();
      bot.door('village');
      bot.travel(target);
      const under = sim.state.flags['bounty.under'];
      if (under) {
        // How to get down there is vaults.test.ts's business: this is what is at the bottom.
        const [x, y] = parseWild(target)!;
        const plan = planUnder(content, x, y)!;
        const deep = plan.rooms.findIndex((_, k) => roomOf(content, vaultRoomId(x, y, k))!.spawns?.some((s) => content.enemies[s.kind].phases));
        const light = sim.state.flags.light;
        sim.state.flags.light = 1e9;
        const back = [sim.p.x, sim.p.y] as const;
        sim.enterRoom(vaultRoomId(x, y, deep), 60, 150);
        bot.fight();
        bot.say('look');
        expect(sim.state.flags[`${under}.slain`]).toBe(true);
        sim.enterRoom(target, ...back);
        if (light) sim.state.flags.light = light;
        else delete sim.state.flags.light;
      }
      expect(sim.state.flags['bounty.done']).toBe(true);
      elder();
      const gold = sim.p.gold;
      expect(bot.say('talk to elder')).toContain(`${pay} silver`);
      expect(sim.p.gold).toBe(gold + pay);
      bot.door('village');
    };
    // The first time, the reavers she names are bringing their dead home, and would sooner ask than fight.
    elder();
    bot.say('talk to elder');
    if (!sim.state.flags['bounty.room']) bot.say('ask elder about work');
    const dell = String(sim.state.flags['bounty.room']);
    // Come at it from the side nearest home, so the way there does not run through it.
    const far = (id: string): number => id.split('_').slice(1).reduce((a, n) => a + Math.abs(Number(n)), 0);
    const [side, next] = (Object.entries(roomOf(content, dell)!.exits!) as ['n' | 's' | 'e' | 'w', string][]).sort((a, b) => far(a[1]) - far(b[1]))[0];
    const back = ({ n: 's', s: 'n', e: 'w', w: 'e' } as const)[side];
    const bier = (): void => {
      bot.door('village');
      bot.travel(next);
      bot.exit(back);
      expect(sim.state.room).toBe(dell);
    };
    bot.truce.add('mourner');
    bot.truce.add('bearer');
    bier();
    keep('g1-dell', bot);
    expect(bot.say('talk to reaver')).toContain('my mother');
    journalReads();
    elder();
    expect(bot.say('talk to elder')).toContain('Ragna Toft');
    bier();
    expect(bot.say('talk to reaver')).toContain('sit where she was told');
    bot.truce.clear();
    // She is put in the ground at first light, not before, and nobody is paid for it before.
    expect(sim.state.flags['bounty.done']).toBeFalsy();
    elder();
    expect(bot.say('talk to elder')).toContain('First light');
    expect(bot.say('ask elder about work')).toContain('First light');
    expect(sim.state.flags['bounty.room']).toBe(dell);
    bot.door('village');
    expect(sim.state.flags['bier.buried']).toBeFalsy();
    // A first light the Thane did not come to is stood through, and she is brought over when he does.
    bot.say('wait until dawn');
    expect(sim.state.flags['bier.buried']).toBeFalsy();
    bot.travel('ford');
    expect(sim.state.flags['bier.seen']).toBeTruthy();
    expect(sim.state.flags['bounty.done']).toBe(true);
    elder();
    expect(bot.say('talk to elder')).toContain('stone');
    bot.door('village');
    bot.meet('odd');
    sellAll(bot, 'pelt');
    work();
    bot.meet('odd');
    sellAll(bot, 'pelt');
    work();
    bot.meet('odd');
    sellAll(bot, 'pelt');
    if (sim.p.gold >= 45) expect(bot.say('buy mail')).toContain('Forty-five');
    work();
    bot.meet('odd');
    sellAll(bot, 'pelt');
    sim.p.gold = Math.max(sim.p.gold, 60);
    expect(bot.say('buy longsword')).toContain('Sixty silver');
    if (!has('mail')) {
      sim.p.gold = Math.max(sim.p.gold, 45);
      bot.say('buy mail');
    }
    expect(bot.say('sell the sword back')).toContain('10 silver');
    sim.p.gold = Math.max(sim.p.gold, 40);
    expect(bot.say('have my sword tempered')).toContain('Better');
    expect(sim.p.temper?.weapon).toBe(1);
    bot.door('inn');
    bot.walkTo(44, 118, 16);
    expect(bot.say('put bow in chest')).toContain('You put the hunting bow in the chest');
    expect(bot.say('look in the chest')).toContain('a hatchet, a hunting bow');
    bot.meet('halla');
    expect(bot.say('ask halla about the news')).toContain('Brekka');
    // Out to Robbers' Gap in the west wall, where Ulf has a word for Halla, and back with it.
    bot.door('village');
    for (const k of ['ulf', 'bandit', 'archer']) bot.truce.add(k);
    bot.travel('wild_-6_3');
    expect(bot.say('ask the reaver about hollowmere')).toContain('sorry about the bench');
    bot.truce.clear();
    bot.travel('village');
    bot.door('inn');
    bot.meet('halla');
    expect(bot.say('ask halla about ulf')).toContain('drinks all of it');
    bot.door('village');
    bot.travel('tarn');
    bot.door('hut');
    bot.meet('fenn');
    if (sim.p.gold >= 15) {
      bot.say('buy mend');
      bot.say('read tome');
    }
    bot.door('tarn');

    // Ivar's message, and Marta's answer.
    const at = homes(content);
    bot.travel(cell(at.ivar));
    bot.meet('ivar');
    bot.say('talk to ivar');
    expect(bot.say('ask ivar about the elder')).toContain('not dead yet');
    elder();
    expect(bot.say('tell the elder about ivar')).toContain('grey glove');
    journalReads();
    bot.door('village');
    bot.travel(cell(at.ivar));
    bot.meet('ivar');
    keep('g2-glove', bot);
    expect(bot.say('give the glove to ivar')).toContain('boar-spear');
    expect(sim.p.weapon).toBe('spear');
    // He asks whether she made it new, and is told.
    expect(bot.say('tell ivar the truth')).toContain('have to be told');

    // Brekka's bear.
    bot.travel(cell(at.brekka));
    bot.meet('brekka');
    bot.say('talk to brekka');
    expect(bot.say('ask brekka about bears')).toContain('Greyback');
    journalReads();
    bot.travel(cell(lair(content, 'greyback')!));
    expect(sim.state.flags[questKey('greyback')]).toBe(2);
    journalReads();
    bot.travel(cell(at.brekka));
    bot.meet('brekka');
    expect(bot.say('talk to brekka')).toContain('keep you warm');
    expect(sim.p.armor).toBe('bearcloak');
    // The spear and the cloak have taken the place of the longsword and the mail, which only weigh
    // the pack down now: they are left with Brekka, who has a use for everything.
    expect(bot.say('drop mail')).not.toContain('not');
    bot.say('drop longsword');
    // A bearskin is ten silver to Brekka, and a great deal of room in a pack.
    if (has('bearskin')) bot.say('sell bearskin');
    // Six wolf pelts are worth more to Brekka than to anybody: she makes a pack of them.
    const wolves = (x: number, y: number): boolean =>
      !!roomOf(content, cell([x, y]))?.spawns?.some((s) => s.kind === 'wolf' && !s.when) && !sim.state.rooms[cell([x, y])]?.dead.length;
    for (let r = 3; r <= 7 && (sim.p.inv.pelt ?? 0) < 6; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r && (sim.p.inv.pelt ?? 0) < 6; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && wolves(x, y)) {
            bot.travel(cell([x, y]));
            bot.fight();
            // A bear met on the way is worth less than the room its skin takes up.
            if (has('bearskin')) bot.say('drop bearskin');
          }
    expect(sim.p.inv.pelt ?? 0, `${sim.load()}/${sim.limit()} ${JSON.stringify(sim.p.inv)} wolves killed ${sim.state.flags['wolves.killed']}`).toBeGreaterThanOrEqual(6);
    bot.travel(cell(at.brekka));
    bot.meet('brekka');
    const room = sim.limit();
    expect(bot.say('give the pelts to brekka')).toContain('They can carry yours');
    expect(sim.limit()).toBe(room + 20);

    // Frostcaps for Runa: gathered wherever they grow nearest.
    const patches: string[] = [];
    for (let r = 2; r <= 6 && patches.length < 3; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++)
          if (Math.max(Math.abs(x), Math.abs(y)) === r && patches.length < 3 && (roomOf(content, cell([x, y]))?.things ?? []).some((t) => t.id === 'herb')) patches.push(cell([x, y]));
    for (const id of patches) {
      bot.travel(id);
      const herb = sim.room.things!.find((t) => t.id === 'herb')!;
      bot.walkTo(herb.x, herb.y + 3, 14);
      bot.say('pick frostcaps');
    }
    expect(sim.p.inv.herb).toBe(3);
    bot.travel(cell(at.runa));
    bot.meet('runa');
    expect(bot.say('talk to runa')).toContain('She swallowed it');
    expect(bot.say('trade frostcaps for a tonic')).toContain('mortar');
    const hp = sim.p.maxHp;
    bot.say('drink tonic');
    expect(sim.p.maxHp).toBe(hp + 5);
    expect(has('tonic')).toBe(false);

    // A bell in the ice, to the east.
    bot.travel('bellmere');
    bot.waitFor('word:iska');
    expect(bot.say('iska')).toContain('out to the bell');
    bot.walkTo(160, 142, 4);
    const mana = sim.p.maxMp;
    expect(bot.say('ring the bell')).toContain('one note');
    expect(sim.p.maxMp).toBe(mana + 10);

    keep('h-before-table', bot);
    // South, beyond the first wall: the Giant's Table, which keeps what it has until dark.
    bot.travel('dolmen');
    bot.walkTo(160, 136, 10);
    if (sim.daylight() >= 0.35) expect(bot.say('read the rune')).toContain('WHEN THE SUN IS GONE');
    while (sim.daylight() >= 0.35) bot.step();
    bot.fight();
    bot.walkTo(160, 136, 10);
    expect(bot.say('read the rune')).toContain('tastes like summer');
    expect(sim.p.words).toContain('word:sol');
    expect(sim.state.flags[questKey('north')]).toBe(3);
    expect(sim.state.flags['goal.gate']).toBe('northgate');

    keep('i-sol', bot);
    // It is a month back north the way you came. The coal is quicker.
    bot.fight();
    expect(bot.say('breathe on the coal')).toContain("Elder's hearthstone");
    expect(sim.state.room).toBe('hall');
    expect(bot.log.join(' ')).toContain('Wipe your feet');
    bot.meet('tova');
    expect(bot.say('ask tova about her knitting')).toContain('but worse');
    // Talked to, she gives the Thane what she made of it, for the road north, and puts it on them herself.
    expect(bot.say('talk to tova')).toContain('hole for your head');
    expect(sim.p.gear?.neck).toBe('muffler');
    bot.door('village');
    bot.door('inn');
    bot.meet('halla');
    while (sim.p.gold >= 6 && (sim.p.inv.potion ?? 0) < 8 && sim.fits('potion')) bot.say('buy potion');
    bot.door('village');

    keep('j-home-sol', bot);
    // North: the tree of ropes.
    bot.travel('hangtree');
    bot.walkTo(174, 136, 14);
    expect(bot.say('cut down the ropes')).toContain('faces turned north');

    // The gate in the last wall. Its guards are not to be fought; they are to be told.
    bot.truce.add('gateguard');
    bot.travel('wild_0_-9');
    bot.rest();
    bot.waitFor('word:sol');
    bot.exit('n');
    expect(sim.state.room).toBe('northgate');
    expect(bot.log.join(' ')).toContain('lift what is left of their spears');
    expect(bot.say('sol')).toContain('They cannot bear it');
    expect(sim.rs.actors.length).toBe(0);
    expect(sim.state.flags[questKey('north')]).toBe(4);

    keep('k-gate', bot);
    // The stone Fenn looked sixty years for, and what it shows on the road.
    bot.exit('n');
    expect(sim.state.room).toBe('oldroad');
    bot.walkTo(214, 140, 12);
    expect(bot.say('read the rune')).toContain('ORUN');
    bot.waitFor('word:orun');
    expect(bot.say('orun')).toContain("a child's");
    expect(sim.state.flags[questKey('north')]).toBe(5);

    // Where the wind stops. The hanging snow does not move aside for a shoulder.
    bot.exit('n');
    expect(sim.state.room).toBe('windend');
    expect(bot.log.join(' ')).toContain('the way the snow stopped at the watchtower');
    expect(() => bot.exit('n')).toThrow();
    expect(sim.state.room).toBe('windend');
    expect(bot.say('light a fire')).toContain('little red seeds');
    expect(bot.say('breathe on the coal')).toContain('dull as an old eye');
    bot.waitFor('word:veth');
    expect(bot.say('veth')).toContain('pushes a path open');
    bot.exit('n');
    expect(sim.state.room).toBe('hanging');
    expect(bot.say('look at the raven')).toContain('wings half open');
    expect(() => bot.exit('n')).toThrow();
    bot.waitFor('word:veth');
    expect(bot.say('veth')).toContain('a small dry sound');
    bot.exit('n');

    keep('l-hollow', bot);
    // The hollow.
    expect(sim.state.room).toBe('hollow');
    expect(bot.log.join(' ')).toContain('You look at your own hand');
    expect(sim.state.flags[questKey('north')]).toBe(6);
    bot.waitFor('word:orun');
    expect(bot.say('orun')).toContain('halfway out of him, not finished');
    // Two things that could be done, and are thought about, and are not done.
    bot.waitFor('word:sol');
    expect(bot.say('sol')).toContain('You have not said it');
    expect(sim.p.cd['word:sol'] ?? 0).toBe(0);
    expect(bot.say('take the boy')).toContain('You take your hands back');
    expect(bot.say('give the coal to the woman')).toContain('She does not look at it');
    // Her word, said with her; and the way home, given away.
    bot.waitFor('word:iska');
    bot.meet('kneeler');
    expect(bot.say('iska')).toContain('Her lips stop');
    expect(bot.say('breathe on the coal')).toContain('It takes one');
    expect(bot.say('sol')).toContain('nobody left to say it to');
    expect(bot.say('give the coal to the woman')).toContain('the print of two knees');
    expect(has('ember')).toBe(false);
    expect(sim.rs.actors.length).toBe(0);
    expect(sim.state.flags['winter.broken']).toBe(true);
    expect(sim.state.flags[questKey('north')]).toBe(7);

    // It is a very long way back on foot, and it is told, not walked: the thaw goes south faster.
    expect(offered(sim)).not.toContain('kneel beside her');
    bot.exit('s');
    expect(sim.state.room).toBe('village');
    expect(bot.log.join(' ')).toContain('Fourteen days, on foot');
    expect(bot.say('look')).toContain('the smell of a feast');
    expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(0);

    keep('m-thaw-home', bot);
    // Hollowmere, and the end of the bench nearest the door: offered from the doorway, to anyone who never types.
    bot.door('hall');
    expect(bot.log.join(' ')).toContain('Shut the door');
    // Everybody, the three from the farm that was helped among them, and Ivar, in the chair by Marta's hearth, since he was told.
    expect(sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort()).toEqual(['eyvind', 'fenn', 'gorm', 'halla', 'ivar', 'marta', 'oda', 'odd', 'sigga', 'sigrun', 'toke', 'tova']);
    expect(offered(sim).filter((o) => !o.startsWith('talk to')).slice(0, 4)).toEqual(['sit down', 'look', 'leave', 'drink from the cup']);
    // Chosen at the door, it walks over to the bench before anything is done there.
    // The cup first: it is drunk from sitting down, so the first press sits, and the second drinks.
    const told = played(sim, 'drink from the cup', () => !!sim.state.flags['home.sat']);
    expect(told).toContain('It came back without you');
    expect(told).not.toContain('Not there');
    expect(Math.hypot(sim.p.x - 80, (sim.p.y - 156) * 2)).toBeLessThan(30);
    expect(has('ember')).toBe(true);
    expect(offered(sim)).toContain('drink from the cup');
    const silver = sim.p.gold;
    const done = played(sim, 'drink from the cup', () => !!sim.state.flags['home.cup']);
    expect(done).toContain('Halla fills it again');
    // The task is done with it; that is said in passing, and not in a box over the telling.
    expect(sim.state.flags['quest:north']).toBe(8);
    expect(done).not.toContain('Where the Wind Stops');
    expect(sim.state.flags['home.cup']).toBe(true);
    expect(sim.p.gold).toBe(silver);
    bot.meet('marta');
    expect(bot.say('ask the elder about the cup')).toContain('Yours');
    bot.door('village');
    expect(bot.say('look')).toContain('a drip at every eave');
    expect(sim.rs.actors.filter((a) => a.kind === 'npc').length).toBe(5);
    expect(bot.say('deeds')).toBe('');

    keep('n-feast', bot);
    // The barrow, where a place was kept swept.
    bot.travel('barrow');
    bot.waitFor('word:orun');
    expect(bot.say('look')).toContain('trodden into slush by a great many feet');
    expect(bot.say('orun')).toContain('not empty any more');
    // Back north, after: the gate, the tree, and what the thaw has uncovered.
    bot.travel('northgate');
    expect(bot.say('look')).toContain('like men at the end of a long watch');
    bot.travel('hangtree');
    expect(bot.say('look')).toContain('They went north');
    bot.waitFor('word:orun');
    expect(bot.say('orun')).toContain('a lid');
    bot.walkTo(204, 140, 12);
    expect(bot.say('open chest')).toContain('Seventy silver');
    expect(has('torc')).toBe(true);

    // Loose ends, for every last point: Fenn hears where his stone was, and sells his last books; the cache by the watchtower.
    bot.travel('tarn');
    bot.door('hut');
    bot.meet('fenn');
    expect(bot.say('talk to fenn')).toContain('On the far side of the gate');
    sim.p.gold = Math.max(sim.p.gold, 60);
    for (const book of ['mend', 'frost', 'ward']) {
      if (sim.p.spells.includes(book)) continue;
      // A full pack takes no books: what the road home filled it with is put down first.
      while (!sim.fits(`tome${book[0].toUpperCase()}${book.slice(1)}`) && has('pelt')) bot.say('drop pelt');
      bot.say(`buy ${book}`);
      bot.say('read tome');
      bot.say('return the books to fenn');
    }
    expect(sim.p.spells.sort()).toEqual(['flame', 'frost', 'light', 'mend', 'ward']);
    bot.door('tarn');
    bot.travel('tower');
    bot.say('orun');
    bot.walkTo(150, 160, 12);
    expect(bot.say('open chest')).toContain('forty silver');

    keep('o-end', bot);
    // Nothing the content offers has been left undone.
    for (const q of Object.values(content.quests)) if (!q.repeats) expect(sim.state.flags[questKey(q.id)], q.name).toBe(q.done);
    for (const id of awardsOnOffer().keys()) expect(sim.state.scored, id).toContain(id);
    expect(sim.state.score).toBeGreaterThan(pointsOnOffer());
  }, 120000);
});

describe('beyond the map', () => {
  it('can be walked, fought through and walked back from', () => {
    const bot = new Bot(game('farm', 160, 140));
    const { sim } = bot;
    // Kitted out as someone who has finished the first saga would be.
    sim.give('longsword');
    sim.give('mail');
    sim.give('potion', 6);
    sim.teach('word:iska');
    sim.p.maxHp = sim.p.hp = 90;
    sim.p.skills.blade.lv = 20;
    bot.fight();
    const visited: string[] = [];
    for (let i = 0; i < 3; i++) {
      bot.exit('e');
      visited.push(sim.state.room);
      bot.fight();
      if ((sim.room.things ?? []).some((t) => t.id === 'cache')) {
        const chest = sim.room.things!.find((t) => t.id === 'cache')!;
        bot.walkTo(chest.x, chest.y + 4, 14);
        expect(bot.say('open chest')).toContain('silver');
      }
    }
    // Off the east edge of the valley, one ring further out each time.
    expect(visited).toEqual(['wild_3_0', 'wild_4_0', 'wild_5_0']);
    expect(sim.state.score).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 3; i++) bot.exit('w');
    expect(sim.state.room).toBe('farm');
  });
});

