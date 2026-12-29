// The simulation. Headless and deterministic: no DOM, no clock, no Math.random. It takes intent
// messages, advances one fixed tick, and emits events. Everything it remembers is in `state`.

import { houseIn, houseName, indoorsOf } from './home';
import { notice } from './tidings';
import { building } from './build';
import { ENTER_CALM, hostile, inReach, inTheWay, keeping, keepsUp, mend, playerAttack, raiseGuard, swingHit, threat, updateCombat } from './combat';
import { command } from './commands';
import { campKey, campParts, canStride, coldThings, numbStep, passCold, updateCold } from './cold';
import { brokenKey, brokenThings, unbroken } from './matter';
import { without } from './directions';
import { toldAt } from './glimpse';
import { leavingTick, type Leaving } from './leave';
import { fitted } from './fitting';
import { thawDrawn, thawScene, thawed, inSeason } from './thaw';
import { brewEnter, brewLook } from './brew';
import { makeGiven, makeLook } from './make';
import { howls } from './heard';
import { rareTick } from './rare';
import { greatHands } from './greats';
import { cutHole, due, wildEnter, wildTick } from './wildlife';
import { roadKey, roadParts, settled, settleThings, settleTick, tamed } from './settle';
import { exposed, sharpEyed, plantShows, skylineLost, stormStep, stormy, sweep, weatherTick } from './weather';
import { cellOf, depthOf, fitFor, isPass, kindAt, parseWild, roomOf, standIn, stands, waysRound } from './frontier';
import { adoptGoals, goalsTick } from './goals';
import { adoptGrowth, freshSkills, hasPerk, perkTells, practiseOnce } from './growth';
import { journey, named } from './journey';
import { Parser } from './parser';
import { HEAVE, over } from './pack';
import { all, questKey, run } from './rules';
import { priced } from './price';
import { PW, Recent, footOf, type Scene } from './scene';
import { inSight, nearestGround } from './walk';
import { countryOf } from './works';
import type { CharDef, LayerDef, PropDef,
  GearSlot, Kept,
  ActorState, Board, Cond, Content, Dir, DoorDef, GameState, Intent, ItemDef, LookWhen, NpcDef, Pile, PlayerState, RoomDef, RoomState, SimEvent, SpawnDef, ThingDef, Value,
} from './types';

/** How close to a side edge the player gets before stepping into the next room. */
type Side = 'n' | 's' | 'e' | 'w';
const EDGE = 6;
/** How near a hunter must be to follow the player out of a room, and through how many rooms it will. */
const CHASE_RANGE = 150;
const CHASE_ROOMS = 12;

/** Somewhere to stand near: a point, and how close counts as within reach of it. */
export interface Spot {
  x: number;
  y: number;
  d: number;
}
export const TICKS_PER_SECOND = 20;
/** Ticks in a full day and night: eight minutes. */
export const DAY_LENGTH = 9600;

/** How many times it has begun to get light, by this tick: the end of the night, and a little before full day. */
export const daybreaks = (tick: number): number => Math.floor(tick / DAY_LENGTH + 0.18);

export type Behaviour = (sim: Sim, arg?: Value) => void;

/** The stamina every player starts with: what can be carried grows with stamina beyond this. */
const FIRST_SP = 30;

/** What lies on the ground is a thing whose id is this and the item's. */
export const PILE = 'ground:';

/** The small picture for a thing lying on the ground: its own, or one that suits its kind. */
export function iconOf(it: ItemDef): string {
  const byKind: Record<ItemDef['kind'], string> = {
    misc: 'sack', weapon: 'sword', shield: 'shield', bow: 'bow', armor: 'sack', trinket: 'amulet', wrap: 'pelt', gear: 'pelt', arrows: 'arrows', potion: 'potion', tome: 'tome', key: 'key', food: 'sack',
  };
  return it.icon ?? byKind[it.kind];
}

function newPlayer(c: Content): PlayerState {
  return {
    x: c.start.x, y: c.start.y, dir: c.start.dir, act: 'idle', frame: 0, t: 0, mdx: 0, mdy: 0, blocking: false,
    hp: 40, mp: 20, sp: FIRST_SP, maxHp: 40, maxMp: 20, maxSp: FIRST_SP,
    level: 1, xp: 0, skills: freshSkills(),
    inv: {}, weapon: null, shield: null, spells: [], words: [], cd: {}, gold: 0, inside: [], dead: false, hurtT: 0,
  };
}

/**
 * How many pictures are kept once made: the places round about, so that going back and forth is
 * quick, and no more, since each is over half a megabyte and a long game sees hundreds.
 */
const SCENES = 24;
/** Pictures by what they are of: a few, or (for tools that go everywhere) all there are. */
type Pictures = Pick<Map<string, Scene>, 'get' | 'has'> & { set(key: string, sc: Scene): unknown };

/** Done to somebody who is keeping their ground, or to spite them: there is no asking twice about it. */
const BOLD = ['attack', 'cast', 'shoot', 'charge', 'sneak', 'throw', 'guard'];

/** How far to one side a way round something is looked for: across the picture, and up and down it. */
const EASE = { across: 22, up: 12 };

export class Sim {
  state: GameState;
  /** Events since the last drain(). */
  private out: SimEvent[] = [];
  /** How many events have been sent since the last drain(): to look back at what a command said (see since). */
  mark(): number {
    return this.out.length;
  }
  /** The events sent since a mark, as they stand, to be read or reworded before anybody sees them. */
  since(n: number): SimEvent[] {
    return this.out.slice(n);
  }
  /** The same, taken back: nobody will see them. */
  cut(n: number): SimEvent[] {
    return this.out.splice(n);
  }
  readonly parser: Parser;
  /** Named behaviours that data can call with { run: name }. */
  behaviours: Record<string, Behaviour> = {};
  /** Enables debug commands (tp, give, set). */
  dev = false;
  /** Pictures already built, to be shared with a copy of this game. */
  get shared(): Pictures {
    return this.scenes;
  }
  /** Whoever is on their way out of the picture (see leave.ts). */
  leaving: Leaving[] = [];
  private scenes: Pictures = new Recent<Scene>(SCENES);
  /** Fights run on whether or not the player does anything about them (the shell says which: src/engine/shell.ts), so each blow is shown for longer. */
  live = false;
  /** The picture the player was last stood in: when it changes round them, they are stood clear of whatever arrived. */
  private sceneWas = '';

  constructor(readonly content: Content, opts: { seed?: number; saved?: GameState; behaviours?: Record<string, Behaviour>; scenes?: Pictures } = {}) {
    // Pictures already built by another game of the same content (they depend on nothing else): for tools that make a great many.
    if (opts.scenes) this.scenes = opts.scenes;
    if (opts.behaviours) this.behaviours = opts.behaviours;
    // The wild's own: VETH breaking the ice on a mere (see wildlife.ts).
    this.behaviours = { wildHole: (sim) => void cutHole(sim, 'veth'), skySweep: (sim) => sweep(sim), tracked: (sim, arg) => practiseOnce(sim, `track.${sim.state.room}`, 'tracking', Number(arg)), ...this.behaviours };
    this.parser = new Parser(content.vocab);
    for (const room of Object.values(content.rooms)) if (room.vocab) this.parser.addNouns(room.vocab);
    // Whatever the game itself calls something, a player can call it too: "the singed tome", "the
    // reaver chief", "Old Fenn". Only names made of words the game does not already read otherwise.
    for (const d of [...Object.values(content.items), ...Object.values(content.chars), ...Object.values(content.enemies)]) this.parser.addName(d.name, d.nouns[0]);
    for (const d of Object.values(content.items)) this.parser.addName(d.plural ?? `${d.name}s`, d.nouns[0]);
    if (opts.saved) {
      this.state = opts.saved;
      this.adopt(opts.saved);
    } else {
      const seed = opts.seed ?? 1;
      this.state = {
        v: 1, seed, rng: seed | 0, tick: 0, room: content.start.room, player: newPlayer(content),
        rooms: {}, flags: { ...content.flags, dawned: true }, scored: [], score: 0, won: false, feats: [], rewards: 0, rank: 0, looked: {},
      };
      this.enterRoom(content.start.room, content.start.x, content.start.y, content.start.dir);
    }
  }

  /**
   * Take up a saved game. Everything the simulation knows is in the state, so this is all a
   * restore is. A game saved by an older build may not quite fit this one: drop anyone the
   * content no longer knows, and make sure the player is not standing inside something that has
   * moved.
   */
  adopt(saved: GameState): void {
    this.state = structuredClone(saved);
    const rs = this.rs;
    if (rs) rs.actors = rs.actors.filter((a) => (a.kind === 'npc' ? this.content.chars[a.ref] : this.content.enemies[a.ref]));
    // Things the content no longer knows are no longer anywhere.
    const { inv } = this.state.player;
    for (const item of Object.keys(inv)) if (!this.content.items[item]) delete inv[item];
    for (const r of Object.values(this.state.rooms)) if (r.ground) r.ground = r.ground.filter((g) => this.content.items[g.item]);
    // A place that is no more (a cellar the country no longer has): what was put down there lies
    // where it was, above ground, and so does the hero, if that is where the game was left.
    const { room } = this.state;
    for (const [id, r] of Object.entries(this.state.rooms)) {
      if (!r.ground?.length || stands(this.content, id)) continue;
      const over = this.roomState(standIn(this.content, id));
      over.ground = [...(over.ground ?? []), ...r.ground.splice(0)];
    }
    if (!stands(this.content, room)) {
      delete this.state.rooms[room];
      this.enterRoom(standIn(this.content, room), PW / 2, 140);
      this.say(this.text('placeGone', this.room.name));
    } else if (!this.rs) {
      // The save says where the hero is and nothing about the place: it is as it is to anyone who walks in.
      this.enterRoom(room, this.p.x, this.p.y);
    }
    // Whatever was done before the game kept count of mornings was done long enough ago.
    if (!this.state.flags['dawned']) this.sleptOn();
    for (const { if: when, set, gone, back } of this.content.mend ?? []) {
      if (!all(this, when)) continue;
      Object.assign(this.state.flags, set);
      if (gone) this.setThing(gone, false);
      const rs = back && this.state.rooms[back[0]];
      if (rs) rs.dead = rs.dead.filter((id) => id !== back[1]);
    }
    this.state.flags['dawned'] = true;
    greatHands.moved?.(this);
    this.settle(this.scene());
    adoptGrowth(this);
    adoptGoals(this);
    // A game saved before packs had limits may be carrying more than a pack holds now. It can
    // still walk; it only cannot pick up more until something is put down.
    if (this.load() > this.limit()) this.note(this.text('overladen'));
  }

  // -------------------------------------------------------------------------------------------
  // Accessors

  get p(): PlayerState {
    return this.state.player;
  }
  get room(): RoomDef {
    return roomOf(this.content, this.state.room)!;
  }
  get rs(): RoomState {
    return this.state.rooms[this.state.room];
  }

  /** Picture buffers for a room. Derived from its data and cached; never part of saved state. */
  scene(id = this.state.room, key?: string): Scene {
    if (this.standing?.id === id && !key) return this.standing.sc;
    key ??= this.sceneKey(id);
    const sc = this.scenes.get(key);
    if (sc) return sc;
    // (If it has been begun already, what there is left of it.)
    const work = this.drawing.get(key) ?? this.draws(id, key);
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
    }
  }
  /** What `f` does or finds out, the place it is in being looked up once and not each time it is asked after (which is dear: see sceneKey). */
  holding<T>(f: () => T): T {
    if (this.standing) return f();
    this.standing = { id: this.state.room, sc: this.scene() };
    try {
      return f();
    } finally {
      this.standing = null;
    }
  }
  private standing: { id: string; sc: Scene } | null = null;
  /** The scenes that have been begun and not finished (see src/ahead.ts). */
  private drawing = new Recent<Generator<void, Scene>>(4);
  /** The same a little at a time, to have it ready before anybody comes there. */
  *sceneSoon(id: string, key = this.sceneKey(id)): Generator<void> {
    if (!this.scenes.has(key) && !this.drawing.has(key)) this.drawing.set(key, this.draws(id, key));
    while (!this.scenes.has(key) && this.drawing.has(key) && !this.drawing.get(key)!.next().done) yield;
  }
  private *draws(id: string, key: string): Generator<void, Scene> {
    const def = roomOf(this.content, id)!.scene;
    // The player's own fire, or its ashes, is part of the picture where it was made; and so is what dead wood has not been taken.
    const fire = campParts(this, id);
    // Prints stand out to eyes made clear by a draught, or by the Light spell.
    const plain = sharpEyed(this);
    const thaw = thawDrawn(this, id);
    const roofed = def.kind === 'indoor';
    // Whatever was made of snow is gone by the summer.
    const stands = (ps?: PropDef[]): PropDef[] => (ps ?? []).flatMap((p) => inSeason(p, thaw, roofed) ?? []).filter((p) => thaw < 3 || !this.content.year!.gone.includes(p.t)).flatMap((p) => { const c = countryOf(this); return c ? c.drawn(this, id, p) ?? [] : p; });
    const sharp = (ls?: LayerDef[]): LayerDef[] | undefined => (plain ? ls?.map((l) => (l.t === 'prints' ? { ...l, plain: 1 } : l)) : ls);
    const sc = yield* building({ ...def, layers: sharp(def.layers)!, props: stands(unbroken(this, id, def.props)).filter((q) => !indoorsOf(this.content)?.gone(this, id, q)) }, [...(def.when ?? []).filter((w) => all(this, w.if)).map((w) => (plain && w.layers ? { ...w, layers: sharp(w.layers) } : w)).map((w) => (w.props ? { ...w, props: stands(w.props) } : w)), ...(fire.length ? [{ props: fire }] : []), ...roadParts(this, id), ...(indoorsOf(this.content)?.parts(this, id) ?? []).map((w) => (w.props ? { ...w, props: stands(w.props) } : w)), ...(countryOf(this)?.parts(this, id) ?? [])]);
    if (!roofed) thawScene(sc, thaw, [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7), def.horizon);
    this.scenes.set(key, sc);
    this.drawing.delete(key);
    return sc;
  }

  /** Identifies the room's picture as it stands now, including which conditional parts are showing. */
  sceneKey(id = this.state.room): string {
    const { when, kind } = roomOf(this.content, id)!.scene;
    const thaw = thawDrawn(this, id);
    return (when ? `${id}#${when.map((w) => (all(this, w.if) ? 1 : 0)).join('')}` : id) + campKey(this, id) + brokenKey(this, id) + roadKey(this, id) + (indoorsOf(this.content)?.key(this, id) ?? '') + (countryOf(this)?.key(this, id) ?? '') + (thaw ? `*${thaw}` : '') + (sharpEyed(this) && kind === 'outdoor' ? '^' : '');
  }

  /** What the place is called, on the screen: a house of the player's by the name they gave it. */
  placeName(): string {
    const { room, flags } = this.state;
    const wild = houseIn(this) ?? (flags[`post.${room}`] && room);
    return (wild && houseName(this.content, this.state.flags, wild)) || this.room.name;
  }

  /** Seeded random number in [0, 1). */
  rand(): number {
    let t = (this.state.rng = (this.state.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  drain(): SimEvent[] {
    const o = this.out;
    this.out = [];
    return o;
  }

  text(key: string, word = ''): string {
    return (this.content.text[key] ?? key).replace('%s', word);
  }

  /** How something looks just now: its usual description, unless events have changed it. */
  lookOf(def: { look: string; lookWhen?: LookWhen[]; also?: { look: string }[]; lookParts?: { if?: Cond[]; look: string }[] }): string {
    const base = def.lookWhen?.find((v) => all(this, v.if))?.look ?? this.toldHere(def).look;
    const more = def.lookParts?.filter((v) => all(this, v.if)).map((v) => v.look) ?? [];
    // Something that grows, carried: what has been found out about it.
    const id = (def as { id?: string }).id;
    if (id && this.content.items[id] === def) more.push(brewLook(this, id), makeLook(this, id));
    return [base, ...more].filter(Boolean).join(' ');
  }

  /** Of the ways something can be told (its own, and any `also`), the one this place has. */
  toldHere<T extends { look: string; about?: [string, string] }>(def: T & { under?: [string, string]; aboutWhen?: { if: Cond[]; about: [string, string] }[]; also?: { look: string; about?: [string, string] }[] }): { look: string; about?: [string, string] } {
    const now = def.aboutWhen?.find((v) => all(this, v.if));
    if (now) return { look: def.look, about: now.about };
    if (def.under && this.room.scene.kind !== 'outdoor') return { look: def.look, about: def.under };
    if (!def.also?.length) return def;
    const k = [...this.state.room].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const one = [def, ...def.also][k % (def.also.length + 1)];
    return { look: one.look, about: one.about ?? def.about };
  }

  /** What is worth offering to try on a thing, as things stand. */
  triesOf(def: { try?: string[]; tryWhen?: { if: Cond[]; try: string[] }[] }): string[] {
    return def.tryWhen?.find((v) => all(this, v.if))?.try ?? def.try ?? [];
  }

  /** Fill {flag.name} in a piece of text with that flag's value, as it stands (or stood at the start). */
  fill(text: string): string {
    return priced(this, text).replace(/\{([\w.]+)\}/g, (_, k: string) => String(this.state.flags[k] ?? this.content.flags?.[k] ?? ''));
  }

  // -------------------------------------------------------------------------------------------
  // Things the rule language can do

  /**
   * How things stood as each box was said. A rule tells what happens a step at a time, and does it a
   * step at a time, all in one tick; the boxes are read afterwards, at the player's own pace. So
   * that the picture never runs ahead of the words, each box keeps the moment it was said at, and
   * the picture shows that moment for as long as the box is up (see Shell.view).
   */
  private moments = new WeakMap<SimEvent, GameState>();
  /** The boxes whose moment is the one they were said at, whatever is done after them. */
  private held = new WeakSet<SimEvent>();
  /** The moment a box was said at. */
  momentOf(e: SimEvent): GameState | undefined {
    return this.moments.get(e);
  }
  /** The game as it stood at a moment, to be looked at and drawn, never played on. */
  asOf(at: GameState): Sim {
    return Object.create(this, { state: { value: at, writable: true } }) as Sim;
  }

  /** Something to be read, with the moment it is said at. */
  private tell(e: SimEvent): void {
    this.moments.set(e, this.moment());
    this.out.push(e);
  }

  /** As much of how things stand as the picture is drawn from. */
  private moment(): GameState {
    const s = this.state;
    this.posed();
    return { ...s, player: structuredClone(s.player), flags: { ...s.flags }, rooms: Object.assign(Object.create(s.rooms) as GameState['rooms'], { [s.room]: structuredClone(s.rooms[s.room]) }) };
  }

  /**
   * Carry out one thing (a rule, an answer, a command): its last words show how it leaves things,
   * whatever order it was written in. Words said before the player was taken somewhere else keep
   * to the place they were said in, and so do any that are marked to (see Effect).
   */
  telling<T>(carry: () => T): T {
    const from = this.out.length;
    try {
      return carry();
    } finally {
      const last = this.out.slice(from).reverse().find((e) => this.moments.has(e));
      if (last && !this.held.has(last) && this.moments.get(last)!.room === this.state.room) this.moments.set(last, this.moment());
    }
  }

  /** `who` names the speaker, when somebody is speaking. */
  say(text: string, who?: string, held?: boolean): void {
    text = this.seemly(this.told(text), who);
    const e: SimEvent = { t: 'say', text, who };
    if (held) this.held.add(e);
    this.tell(e);
    this.poses(text);
    // What has just been told can be asked after: "look at the frost", when frost was what was told of.
    if (!who && text.length > 40 && !text.includes('"')) this.heard = [text, ...this.heard].slice(0, 2);
    if (who) this.lastBy = who;
    if (who || text.includes('"')) this.spoken = [text, ...this.spoken.filter((t) => t !== text)].slice(0, 6);
  }
  /** Whoever a telling puts on their knees, or in a seat, or on their feet, is drawn so (see Content.poses). */
  private poses(text: string): void {
    const how = this.content.poses;
    if (!how || !this.rs) return;
    const told = text.replace(/"[^"]*"?/g, '"').replace(/["\s]+/g, ' ').trim();
    const pose = (verb: string): 'kneel' | 'sit' | 'idle' => (how.kneel.test(verb) ? 'kneel' : how.sit.test(verb) ? 'sit' : 'idle');
    const you = how.you.exec(told);
    if (you && !this.p.dead && !how.over.test(told.slice(you.index + 1))) this.state.flags['hero.pose'] = this.p.act = pose(you[1].toLowerCase()) as 'kneel' | 'sit';
    const folk = this.rs.actors.filter((a) => a.kind === 'npc');
    const name = (a: ActorState): string => this.content.chars[a.ref].name.split(' ')[0];
    for (const m of told.matchAll(how.they)) {
      // ("She" is whoever was last named before it, or the only one there is.)
      const last = folk.map((a) => ({ a, at: told.lastIndexOf(name(a), m.index) })).filter((x) => x.at >= 0).sort((x, y) => y.at - x.at)[0]?.a;
      const who = /^(?:He|She|They)$/.test(m[1]) ? last ?? (folk.length === 1 ? folk[0] : undefined) : folk.find((a) => name(a) === m[1]);
      if (who) who.act = pose(m[2]);
    }
  }
  /** A text as it is told here: with whatever it lets be seen of somebody's life that has been seen nowhere else. */
  told(text: string, flags = this.state.flags): string {
    return priced(this, thawed(this, toldAt(this.gravely(text), this.state.room, flags)));
  }
  /** A line that could be said anywhere: as it is said beside the dead, if it is a joke, and otherwise as it is true of the place (fitting.ts). */
  private gravely(text: string): string {
    const g = this.content.grave;
    const as = g?.says[text] ?? Object.entries(g?.starts ?? {}).find(([k]) => text.startsWith(k))?.[1];
    return as && g!.when.some((c) => all(this, c)) ? as : fitted(this, text);
  }
  /** The hero has spoken with them, at least once. */
  met(id: string): boolean {
    return [`${id}.met`, `word.s.${id}`, `did.ask.${id}.talk`].some((k) => this.state.flags[k] !== undefined);
  }
  /** What is said of somebody who is not to be had out of what they are at (asleep, say), instead of whatever they would have said. */
  busy(def: CharDef): string | undefined {
    return def.busy?.find((b) => all(this, b.if))?.say ?? this.asleep(def.id);
  }
  /** What is said of somebody put to sleep today (see country.ts), until the next morning. */
  asleep(id: string): string | undefined {
    const day = this.state.flags[`asleep.${id}`];
    return day !== undefined && day === this.state.flags['year.day'] ? this.content.country!.words.asleep.replaceAll('%w', this.content.chars[id].name.split(' ')[0]) : undefined;
  }
  /**
   * What somebody says, without what they cannot be doing just now (Content.doing): the clause of a
   * stage direction that has it, or the whole of it where that is all there is.
   */
  private seemly(text: string, who?: string): string {
    const d = this.content.doing;
    if (!d || !text.includes('"')) return text;
    const by = who ? Object.values(this.content.chars).find((c) => c.name === who)?.id : undefined;
    const not = Object.entries(d).filter(([id]) => (by ? id === by : id === this.talking || text.includes(id[0].toUpperCase() + id.slice(1))) && this.rs?.actors.some((a) => a.kind === 'npc' && a.ref === id)).flatMap(([, l]) => l.filter((x) => all(this, x.if)).map((x) => x.not));
    return not.length ? without(text, not) : text;
  }
  /** A text as it would be told here, for looking through: nothing is settled by it, since nobody has been told. */
  wouldTell(text: string): string {
    return this.told(text, { ...this.state.flags });
  }
  /** The last things told here, in the game's own voice. */
  heard: string[] = [];
  /** The last things anybody has said here, for whatever they mentioned to be asked about. Not saved. */
  spoken: string[] = [];
  /** The name of whoever last had something to say here: it is they who are being spoken to. Not saved. */
  lastBy: string | null = null;
  talked(char: string): void {
    this.talking = char;
    this.lastBy = this.content.chars[char]?.name ?? this.lastBy;
    this.out.push({ t: 'talk', char });
  }
  /** Whoever was last spoken with in this room: a bare "the walking dead" is said to them. Not saved. */
  talking: string | null = null;
  /** Who the line being carried out tells something that is no news the game knows of: by character. Not saved. */
  stated: string | null = null;
  /** The line being carried out, as it was sent. */
  typed = '';
  /** The nouns of the last line that named anything, here: what "it" means. */
  it: string[] = [];
  /** How many passing remarks have been made: lets a caller tell whether something already spoke up. */
  notes = 0;
  /** Pass an event straight out to whoever is showing the game. */
  emit(e: SimEvent): void {
    this.out.push(e);
  }

  note(text: string): void {
    this.notes++;
    this.out.push({ t: 'note', text: this.told(text) });
  }
  /**
   * Something worth knowing that can wait: what has been learned, a hint, the name of a quest. It is
   * shown once nothing else is going on, with the sound that goes with it.
   */
  tip(text: string, heard?: string): void {
    this.notes++;
    this.out.push({ t: 'note', text: this.told(text), aside: true, ...(heard ? { heard } : {}) });
  }
  /** Something a foe has begun, in words: to be read before anything else, and answered. */
  sign(text: string): void {
    this.notes++;
    this.out.push({ t: 'note', text: this.told(text), sign: true });
  }
  /** Something heard, and if it matters, how loud, from which side and how high. */
  sound(id: string, how: { vol?: number; pan?: number; k?: number } = {}): void {
    this.out.push({ t: 'sound', id, ...how });
  }
  /** A blow, to be felt: the browser shakes the picture, holds it for a moment, and on a phone buzzes. */
  impact(k: 'hit' | 'kill' | 'hurt' | 'block' | 'parry'): void {
    this.out.push({ t: 'impact', k });
  }
  /** A page to read. `heads` are the lines that head a section; a line that is only "\f" starts a new box. */
  /** Something earned, for the page to show, and sound, when there is a quiet moment for it. */
  gain(e: Omit<Extract<SimEvent, { t: 'gain' }>, 't'>): void {
    this.out.push({ t: 'gain', ...e });
  }
  page(title: string, lines: string[], heads?: number[], board?: Board): void {
    lines = lines.map((l) => toldAt(l, this.state.room, this.state.flags));
    this.tell({ t: 'page', title, lines, ...(heads?.length ? { heads } : {}), ...(board ? { board } : {}) });
  }
  showMap(): void {
    this.out.push({ t: 'map' });
  }

  /**
   * Into the pack, as many as it will hold. A first or better weapon goes straight into the hand,
   * a first shield onto the arm, and so on, and does not weigh on the pack there. Whatever will
   * not fit is left on the ground (where `dropAt` says, or at the player's feet) to be fetched
   * later. `took` is said in passing only if all of it was taken. Returns how many were.
   */
  give(item: string, n = 1, took?: string): number {
    const p = this.p;
    const def = this.content.items[item];
    // What goes into the hand always fits. What it displaces goes into the pack, even if that
    // leaves the pack too full to take anything more.
    const slot = def ? this.slotFor(def) : null;
    const fit = Math.min(n, (slot ? 1 : 0) + this.space(item));
    if (fit > 0) {
      p.inv[item] = (p.inv[item] ?? 0) + fit;
      if (slot === 'weapon') {
        if (p.weapon) p.other = p.weapon;
        p.weapon = item;
        this.note(this.text('equipped', def!.name));
      } else if (slot === 'shield') {
        p.shield = item;
        this.note(this.text('shieldHint'));
      } else if (slot === 'armor') {
        p.armor = item;
        this.note(this.text('equipped', def!.name));
      } else if (slot === 'trinket') {
        p.trinket = item;
        this.note(this.text('wearing', def!.name));
      } else if (def?.kind === 'tome' && this.state.flags['pack.at'] !== this.state.room) this.note(this.text(def.use?.some((e) => 'teach' in e && p.spells.includes(e.teach)) ? 'tomeKnown' : 'tomeHint'));
      if ((def?.carry ?? 0) > 0) this.note(this.text('canCarry', String(this.limit())));
    }
    if (fit < n) {
      const at = this.dropAt ?? { x: p.x + (p.dir === 'left' ? -14 : 14), y: p.y + 1 };
      this.putDown(item, n - fit, at.x, at.y);
      this.note(this.text(n - fit > 1 ? 'leftBehindMany' : 'leftBehind', this.named(item, n - fit, true)));
    } else if (took) this.note(took);
    if (fit > 0) makeGiven(this, item);
    return fit;
  }

  /** Where a thing given goes of its own accord: into the hand, onto the arm or the back; or, if null, into the pack. */
  private slotFor(def: ItemDef): 'weapon' | 'shield' | 'armor' | 'trinket' | null {
    const p = this.p;
    const held = p.weapon ? this.content.items[p.weapon] : null;
    if (def.kind === 'weapon' && (!held || (held.kind === 'weapon' && (def.power ?? 0) > (held.power ?? 0)))) return 'weapon';
    if (def.kind === 'shield' && !p.shield) return 'shield';
    if (def.kind === 'armor' && (def.power ?? 0) > (p.armor ? this.content.items[p.armor]?.power ?? 0 : 0)) return 'armor';
    if (def.kind === 'trinket' && !p.trinket) return 'trinket';
    return null;
  }

  // -------------------------------------------------------------------------------------------
  // Carrying

  /** Set while a fallen foe's belongings are handed over: what will not fit stays where it fell. */
  dropAt: { x: number; y: number } | null = null;

  /** Set while something is taken up over and above what the pack will hold (see pack.ts). */
  heaving = false;
  /** The line being carried out, as it was given. */
  doing = '';

  /** How heavy one of a thing is. A thing a story needs weighs nothing. */
  weight(item: string): number {
    const def = this.content.items[item];
    return !def || def.keep ? 0 : def.weight;
  }

  /** What so many of a thing weigh together. */
  bulk(item: string, n: number): number {
    return Math.ceil((this.weight(item) * n) / (this.content.items[item]?.per ?? 1));
  }

  /** Is this carried thing in hand or worn? Then it is on the player, not in the pack. */
  onPerson(item: string): boolean {
    const p = this.p;
    return p.weapon === item || p.shield === item || this.wearing().includes(item);
  }

  /** Everything worn, by item: armour, trinket, whatever is wrapped round, and mittens, hood, boots and snowshoes. */
  wearing(): string[] {
    const p = this.p;
    return [p.armor, p.trinket, p.wrap, ...Object.values(p.gear ?? {})].filter((id): id is string => !!id && (p.inv[id] ?? 0) > 0);
  }

  /** Does something worn keep this from being lost (the strength of a blow in numb hands, a step in deep snow)? */
  keeps(what: Kept): boolean {
    // A deep wind (a `wind` drunk) goes through drifts as if they were not there.
    if (what === 'drifts' && Number(this.state.flags.wind ?? 0) > this.state.tick) return true;
    return this.wearing().some((id) => this.content.items[id]?.keeps?.includes(what));
  }

  /** Put on something carried, in its place. Whatever was worn there already comes off, and is what is given back. */
  putOn(id: string): string | null {
    const p = this.p;
    const it = this.content.items[id];
    let was: string | null = null;
    if (it.kind === 'armor') [was, p.armor] = [p.armor ?? null, id];
    else if (it.kind === 'trinket') [was, p.trinket] = [p.trinket ?? null, id];
    else if (it.kind === 'wrap') [was, p.wrap] = [p.wrap ?? null, id];
    else if (it.kind === 'gear' && it.slot) {
      was = p.gear?.[it.slot] ?? null;
      p.gear = { ...p.gear, [it.slot]: id };
      // A save from when a muffler was worn as a cloak is has it there still.
      if (p.wrap === id) p.wrap = null;
    }
    return was && was !== id && p.inv[was] ? was : null;
  }

  /** Take one thing off, or out of the hand, whatever it is worn as. True if it was on. */
  takeOff(item: string): boolean {
    const p = this.p;
    const was = this.onPerson(item);
    if (p.weapon === item) p.weapon = null;
    if (p.shield === item) p.shield = null;
    if (p.armor === item) p.armor = null;
    if (p.trinket === item) p.trinket = null;
    if (p.wrap === item) p.wrap = null;
    for (const [slot, id] of Object.entries(p.gear ?? {})) if (id === item) delete p.gear![slot as GearSlot];
    return was;
  }

  /** How much is in the pack: everything carried but what is in hand or worn. */
  load(): number {
    let sum = 0;
    for (const [id, n] of Object.entries(this.p.inv)) sum += this.bulk(id, Math.max(0, n - (this.onPerson(id) ? 1 : 0)));
    return sum;
  }

  /** How much the pack can hold: more with stamina, and more with whatever the pack is carried in. */
  limit(): number {
    const carry = this.content.carry;
    if (!carry) return Infinity;
    let extra = 0;
    for (const [id, n] of Object.entries(this.p.inv)) if (n > 0) extra += this.content.items[id]?.carry ?? 0;
    return carry.base + Math.floor(Math.max(0, this.p.maxSp - FIRST_SP) * carry.stamina) + extra;
  }

  /** How many more of a thing the pack has room for (as many as are wanted, of a thing that weighs nothing). */
  space(item: string): number {
    const each = this.weight(item);
    if (each <= 0) return Infinity;
    const free = Math.floor((this.limit() * (this.heaving ? HEAVE : 1) - this.load()) / each);
    const per = this.content.items[item]?.per ?? 1;
    const have = this.p.inv[item] ?? 0;
    return Math.max(0, free < 0 ? 0 : (Math.ceil(have / per) + free) * per - have);
  }

  /** Would this many more of a thing be taken? Something that goes straight into the hand always is. */
  fits(item: string, n = 1): boolean {
    const def = this.content.items[item];
    return (def && this.slotFor(def) ? 1 : 0) + this.space(item) >= n;
  }

  /** "a wolf pelt", "3 wolf pelts"; or, with `the`, "the wolf pelt". */
  named(item: string, n: number, the = false): string {
    const def = this.content.items[item];
    const name = def?.one ?? def?.name ?? item;
    if (n !== 1) return `${n} ${def?.plural ?? `${name}s`}`;
    // "Gorm's cheese" is already particular.
    if (/^[A-Z]/.test(name)) return name;
    return the ? `the ${name}` : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
  }

  /** Leave some of a thing on the ground here, with any of the same already lying here. */
  putDown(item: string, n: number, x: number, y: number): void {
    if (n <= 0) return;
    const ground = (this.rs.ground ??= []);
    const pile = ground.find((g) => g.item === item);
    if (pile) pile.n += n;
    else {
      // Beside whatever else is lying there, not on top of it.
      const sc = this.scene();
      const away = x >= this.p.x ? 1 : -1;
      const spots = [0, 10, 20, 30, -10, -20].map((dx) => nearestGround(sc, Math.round(x + dx * away), Math.round(y), 12));
      const [px, py] = spots.find(([sx, sy]) => !ground.some((g) => Math.abs(g.x - sx) < 9 && Math.abs(g.y - sy) < 5)) ?? spots[0];
      ground.push({ item, n, x: px, y: py });
    }
  }

  /** What of a thing lies on the ground here. */
  pile(item: string): Pile | undefined {
    return this.rs.ground?.find((g) => g.item === item && g.n > 0);
  }

  /** Take up to `n` of what lies here, as many as the pack will hold. Returns how many. */
  pickUp(item: string, n: number): number {
    const pile = this.pile(item);
    if (!pile) return 0;
    const def = this.content.items[item];
    const fit = Math.min(n, pile.n, (def && this.slotFor(def) ? 1 : 0) + this.space(item));
    if (fit <= 0) return 0;
    pile.n -= fit;
    this.rs.ground = this.rs.ground!.filter((g) => g.n > 0);
    this.give(item, fit);
    return fit;
  }

  lose(item: string, n = 1): void {
    const left = (this.p.inv[item] ?? 0) - n;
    if (left > 0) this.p.inv[item] = left;
    else {
      delete this.p.inv[item];
      this.takeOff(item);
      if (this.p.nock === item) this.p.nock = null;
    }
  }

  award(id: string, points: number): void {
    if (this.state.scored.includes(id)) return;
    this.state.scored.push(id);
    this.state.score += points;
    this.gain({ k: 'points', points });
  }

  setQuest(id: string, stage: number): void {
    const key = questKey(id);
    const now = Number(this.state.flags[key] ?? 0);
    if (stage <= now) return;
    this.state.flags[key] = stage;
    const q = this.content.quests[id];
    if (!q) return;
    const news = now === 0 ? this.text('questStart', q.name) : stage >= q.done ? this.text('questDone', q.name) : '';
    if (news && this.questNews) this.questNews.push(news);
    else if (news) this.tip(news);
    this.sound('quest');
  }

  /** While a rule is being carried out, news of tasks begun and ended waits until what happened has been told. */
  questNews: string[] | null = null;

  teach(id: string): void {
    const list = id.startsWith('word:') ? this.p.words : this.p.spells;
    if (!list.includes(id)) list.push(id);
  }

  hurt(n: number, why: string): void {
    this.p.hp -= n;
    if (this.p.hp <= 0) this.die(why);
    // The first time things look bad, a reminder that there is something to be done about it.
    else if (this.p.hp < this.p.maxHp * 0.4 && !this.state.flags['hint.low'] && Object.keys(this.p.inv).some((id) => this.content.items[id]?.kind === 'potion')) {
      this.state.flags['hint.low'] = true;
      this.note(this.text('lowHint'));
    }
  }

  die(text: string): void {
    if (this.p.dead) return;
    this.p.dead = true;
    this.p.hp = 0;
    this.p.act = 'dead';
    this.p.mdx = this.p.mdy = 0;
    this.sound('death');
    // Somebody who was out past what they are up to is told that this was why.
    const at = parseWild(this.state.room);
    const fit = at ? fitFor(this.content, ...at) : 0;
    const far = this.p.level < fit - 1 ? this.content.frontier?.text.fellUnfit : undefined;
    this.tell({ t: 'died', text: this.told(text) + (far ? ' ' + far : '') });
  }

  win(text: string, end = false): void {
    this.state.won = true;
    this.sound('win');
    this.tell({ t: 'won', text, end });
  }

  /** Hide or show a thing. "room/thing" reaches into another room. */
  setThing(ref: string, visible: boolean): void {
    const [a, b] = ref.split('/');
    const roomId = b ? a : this.state.room;
    const thing = b ?? a;
    const rs = this.roomState(roomId);
    const add = (list: string[]): void => void (list.includes(thing) || list.push(thing));
    const drop = (list: string[]): void => void (list.includes(thing) && list.splice(list.indexOf(thing), 1));
    if (visible) {
      add(rs.shown);
      drop(rs.gone);
    } else {
      add(rs.gone);
      drop(rs.shown);
      // Something that grows back is gone from now: it comes again a while after this.
      if ((roomOf(this.content, roomId)?.things ?? []).find((t) => t.id === thing)?.regrow) (rs.goneAt ??= {})[thing] = this.state.tick;
    }
  }

  spawn(kind: string, x: number, y: number, level = 0): void {
    const def = this.content.enemies[kind];
    if (!def || (def.undead && this.atRest())) return;
    level = keepsUp(this, def, level);
    // Never inside anything: a creature called up into a pile of treasure would stand there for ever.
    [x, y] = nearestGround(this.scene(), x, y, 12);
    const a = this.makeActor(`dyn:${this.state.tick}:${this.rs.actors.length}`, 'enemy', kind, x, y, 'down', Math.round(def.hp * (1 + 0.25 * level)));
    a.ai.lv = level;
    a.ai.max = a.hp;
    this.rs.actors.push(a);
  }

  // -------------------------------------------------------------------------------------------
  // Looking things up

  /** Things currently present in the room. */
  things(): ThingDef[] {
    const rs = this.rs;
    const tick = this.state.tick;
    // What grows wild comes back a while after it was taken; a flower that opens only at night is not there by day.
    const gone = (t: ThingDef): boolean => rs.gone.includes(t.id) && !(t.regrow && tick - (rs.goneAt?.[t.id] ?? tick) >= t.regrow);
    const now = (t: ThingDef): boolean => !t.when || (t.when === 'night' ? this.daylight() <= 0.35 : this.daylight() > 0.35);
    // Some things that grow show only under a clear sky, or where no new snow lies; and what stands far off on the skyline is lost in a fog or a storm. (At the foot of a fall the ice needs no clear night.)
    const shows = (t: ThingDef): boolean => (!t.take || t.id.startsWith('fall.') || plantShows(this, t.take)) && !(t.id.startsWith('far.') && skylineLost(this));
    const here = (this.room.things ?? []).filter((t) => !gone(t) && now(t) && shows(t) && (!t.hidden || rs.shown.includes(t.id)) && all(this, t.if));
    // Whatever is drawn and is nothing of the room's own answers to its name all the same.
    here.push(...drawnThings(this.content, this.room, rs.broken).filter((t) => all(this, t.if)), ...brokenThings(this));
    // A fire the player made here, or its ashes; and dead wood to be had for the next one.
    here.push(...coldThings(this), ...(countryOf(this)?.things(this, this.state.room) ?? []));
    // The road trodden here since people came back to the country.
    const road = settleThings(this);
    if (road.length) return [...road, ...here.filter((t) => t.id !== 'path')].concat(this.lying());
    return here.concat(this.lying());
  }

  /** Whatever has been put down here, a thing like any other, to be looked at and taken up again. */
  lying(): ThingDef[] {
    const rs = this.rs;
    const here: ThingDef[] = [];
    for (const g of rs.ground ?? []) {
      const it = this.content.items[g.item];
      if (it && g.n > 0) here.push({ id: PILE + g.item, nouns: it.nouns, x: g.x, y: g.y, reach: 26, look: it.look, take: g.item, icon: iconOf(it), pile: g.n });
    }
    return here;
  }

  /** Is the player within reach of a point? Depth counts double, as the ground is foreshortened. */
  /** Let time go by, as it would standing still that long: wounds mend, breath comes back, and whatever is cooling down cools. */
  passTime(ticks: number): void {
    const p = this.p;
    this.state.tick += ticks;
    if (daybreaks(this.state.tick) > daybreaks(this.state.tick - ticks)) this.dawn();
    for (const k of Object.keys(p.cd)) p.cd[k] = Math.max(0, p.cd[k] - ticks);
    mend(this, ticks);
    p.sp = p.maxSp;
    passCold(this, ticks);
  }

  /** First light: what was done before it has been slept on, and what waited for it happens (see DawnDef). */
  private dawn(): void {
    const d = this.content.dawn;
    if (!d) return;
    this.sleptOn();
    for (const e of d.events) if (all(this, e.if)) run(this, e.do);
  }

  private sleptOn(): void {
    const f = this.state.flags;
    for (const mark of this.content.dawn?.marks ?? []) {
      const [flag, n] = mark.split('=');
      if (n ? Number(f[flag] ?? 0) >= Number(n) : f[flag]) f[`dawned.${mark}`] = true;
    }
  }

  within(x: number, y: number, d: number): boolean {
    return Math.hypot(this.p.x - x, (this.p.y - y) * 2) <= d;
  }

  /** Is the player near a thing or actor, named by id (or a character/enemy id)? */
  /**
   * Whether anything still keeps its own ground in a room: one of its spawns with a post that is
   * not down, or has been down long enough to be back. Asked of rooms the player is not in.
   */
  kept(id: string): boolean {
    const def = roomOf(this.content, id);
    const rs = this.state.rooms[id];
    // Nothing keeps a road that people use, nor a place they live.
    if (tamed(this, id)) return false;
    return (def?.spawns ?? []).some((s) => {
      if (!s.post || this.content.enemies[s.kind]?.undead || !all(this, s.if)) return false;
      if (!rs?.dead.includes(s.id)) return true;
      const fell = rs.deadAt?.[s.id];
      return !!s.respawn && fell !== undefined && this.state.tick - fell >= s.respawn;
    });
  }

  /** Where somebody is served from, if they stand behind something: that side of it, and not theirs. */
  across(actor: ActorState): Spot | null {
    const n = actor.kind === 'npc' ? this.room.npcs?.find((x) => x.across && x.char === actor.ref && x.x === actor.x && x.y === actor.y) : undefined;
    return n ? { x: n.across![0], y: n.across![1], d: 30 } : null;
  }

  isNear(id: string, d?: number): boolean {
    const thing = this.things().find((t) => t.id === id);
    const actor = thing ? undefined : this.rs.actors.find((a) => a.id === id || a.ref === id);
    if (this.squint && (thing || actor)) return true;
    const at = thing ? { x: thing.x, y: thing.y, d: d ?? thing.reach ?? 30 } : actor ? { x: actor.x, y: actor.y, d: d ?? 44 } : null;
    // What is not here at all cannot be walked up to.
    if (!at) return false;
    const side = actor && this.across(actor);
    if (this.within(at.x, at.y, at.d) || (side && this.within(side.x, side.y, side.d))) {
      if (this.probe) this.probe.hits++;
      return true;
    }
    if (!this.probe) return false;
    this.probe.misses.push(side ?? at);
    return this.probe.assume;
  }

  /**
   * Set while a command is being weighed rather than carried out: counts the things it found
   * within reach, lists those it found too far off, and can pretend the far ones are near, to
   * see what the answer would be from there. Never part of a saved game.
   */
  probe: { assume: boolean; hits: number; misses: Spot[] } | null = null;

  /** Set while a line that trades several of a thing is being carried out, one of them at a time. Never part of a saved game. */
  dealing = false;

  /** The line being carried out has been walked for already, and there was no getting there. */
  far = false;

  /** Ask whoever is sending the player's lines to walk within reach of a spot, and send this one again. */
  approach(at: Spot, line: string): void {
    const theirs = inTheWay(this, at);
    if (theirs && this.minded(theirs, line)) return;
    // (Something told to somebody is told them when they are reached, and not asked them.)
    this.out.push({ t: 'approach', ...at, line: this.stated ? this.typed : line });
  }

  /**
   * A walk for a line would go onto ground that somebody is keeping, and that is not what was asked
   * for: nobody walks into a fight to read a board, or to offer somebody half of what they have. True if
   * the line has been answered without it. Asked again, it is meant.
   */
  minded(theirs: ActorState, line: string): boolean {
    const key = `${this.state.room}|${line}`;
    if (this.dared !== key) {
      const r = this.parser.parse(line);
      const verb = r.ok ? r.verb : '';
      // What is written, or can be looked at, is made out from here; and an offer is made out loud.
      if (verb === 'read' || verb === 'look') {
        this.squint = true;
        command(this, line, false);
        this.squint = false;
        return true;
      }
      if (['give', 'haggle', 'ask', 'tell', 'talk'].includes(verb) && !this.squint) {
        this.squint = true;
        command(this, `talk to ${this.content.enemies[theirs.ref].nouns[0]}`, false);
        this.squint = false;
        return true;
      }
      if (!BOLD.includes(verb)) {
        this.dared = key;
        this.say(this.text('theirGround', this.content.enemies[theirs.ref].name));
        return true;
      }
    }
    return false;
  }

  /** The line last answered by who would have to be walked up to for it: said again, it is meant. */
  private dared = '';
  /** What is being done is done from where the player stands, however far off: a thing read across somebody's fire. */
  squint = false;

  /** Ask to be walked somewhere, as a click there would: through a door, or off an edge. */
  walk(x: number, y: number, door?: number, side?: Side): void {
    this.out.push({ t: 'walk', x: Math.round(x), y: Math.round(y), ...(door === undefined ? {} : { door }), ...(side ? { side } : {}) });
  }

  /**
   * How much daylight there is, from 1 (day) to 0 (deep night). The day turns with the game
   * clock: a long day, a short dusk, a night, a dawn.
   */
  daylight(ahead = 0): number {
    const phase = ((this.state.tick + ahead + DAY_LENGTH * 0.12) % DAY_LENGTH) / DAY_LENGTH;
    if (phase < 0.58) return 1;
    if (phase < 0.68) return 1 - (phase - 0.58) / 0.1;
    if (phase < 0.92) return 0;
    return (phase - 0.92) / 0.08;
  }

  /** True in a dark room when the player has no light. */
  isDark(): boolean {
    return !!this.room.dark && Number(this.state.flags.light ?? 0) <= this.state.tick && !(this.room.bright && all(this, this.room.bright)) && !this.wearing().some((id) => this.content.items[id]?.lights);
  }

  // -------------------------------------------------------------------------------------------
  // Rooms

  roomState(id: string): RoomState {
    return (this.state.rooms[id] ??= { actors: [], gone: [], shown: [], dead: [], shots: [] });
  }

  private makeActor(id: string, kind: 'npc' | 'enemy', ref: string, x: number, y: number, dir: Dir, hp: number): ActorState {
    return { id, kind, ref, x, y, dir, act: 'idle', frame: 0, t: 0, wait: 20, tx: x, ty: y, hp, ai: {} };
  }

  /** Everybody with a place in a room, and whoever is passing through it on the road. */
  folk(id = this.state.room): NpcDef[] {
    return [...(roomOf(this.content, id)?.npcs ?? []), ...(countryOf(this)?.passing(this, id) ?? [])];
  }

  /**
   * Let the room's people come and go as things now stand: whoever should be here and is not
   * arrives at their place, and whoever should not be has left.
   */
  muster(): void {
    const rs = this.rs;
    const due = this.folk().filter((n) => all(this, n.if));
    rs.actors = rs.actors.filter((a) => a.kind !== 'npc' || (!(a.ai.placed > 0) && due.some((n) => a.id === `npc:${n.char}`)));
    for (const n of due)
      if (!rs.actors.some((a) => a.id === `npc:${n.char}`)) rs.actors.push(this.makeActor(`npc:${n.char}`, 'npc', n.char, n.x, n.y, n.dir ?? 'down', 1));
  }

  /** Whoever sits or kneels, by a rule or by their place in the room, does so at once. */
  private posed(): void {
    const p = this.p;
    const pose = this.state.flags['hero.pose'];
    if ((pose === 'sit' || pose === 'kneel') && !p.dead) p.act = pose;
    for (const a of this.rs?.actors ?? []) {
      const def = a.kind === 'npc' ? this.placeOf(a.ref) : undefined;
      if (def?.pose && !(a.ai.placed > 0)) [a.act, a.dir] = [def.pose, def.dir ?? 'down'];
      else if (a.kind === 'npc' && this.asleep(a.ref)) a.act = 'sit';
      else if (a.kind === 'enemy' && a.act === 'idle' && a.ai.post > 0) {
        const sits = this.content.enemies[a.ref].sits;
        if ((sits && all(this, sits)) || this.room.spawns?.some((sp) => sp.id === a.id && sp.lies)) a.act = 'sit';
      }
    }
  }

  /** The one of somebody's places in this room that holds as things stand (they may be in it in more than one way). */
  private placeOf(char: string): NpcDef | undefined {
    const places = this.folk().filter((n) => n.char === char);
    return places.find((n) => all(this, n.if)) ?? places[0];
  }

  /**
   * Stand somebody somewhere in the room for as long as what is being told has them there: Marta come
   * the whole length of her hall, or in at the door of the inn. With no spot, back to their own place;
   * and whoever has none here, as things stand, is gone. Nobody is left out of place: the next muster
   * puts them back.
   */
  place(char: string, at?: { x: number; y: number; dir?: Dir; pose?: 'sit' | 'kneel' }): void {
    const rs = this.rs;
    const id = `npc:${char}`;
    const due = this.folk().find((n) => n.char === char && all(this, n.if));
    const to = at ?? due;
    rs.actors = rs.actors.filter((a) => a.id !== id);
    if (!to) return;
    // Nobody is stood where the hero already is, or somebody else: they would not be seen. They stand beside them.
    const taken = (x: number, y: number): boolean => [this.p, ...rs.actors.filter((o) => o.act !== 'dead')].some((o) => Math.abs(o.x - x) < 14 && Math.abs(o.y - y) < 7);
    let [x, y] = [to.x, to.y];
    if (at && taken(x, y)) {
      const sc = this.scene();
      const spot = [[24, 0], [-24, 0], [24, 8], [-24, 8], [40, 4], [-40, 4]].map(([dx, dy]) => [to.x + dx, to.y + dy]).find(([u, v]) => u > 12 && u < PW - 12 && !sc.blocked(u, v) && !taken(u, v));
      if (spot) [x, y] = spot;
    }
    const a = this.makeActor(id, 'npc', char, x, y, to.dir ?? 'down', 1);
    if (at) a.ai.placed = 1;
    if (at?.pose) a.act = at.pose;
    rs.actors.push(a);
  }

  /** Put whatever a spawn of the room puts here into the picture, at a spot: on arriving, or coming in while the player is here. */
  placeSpawn(s: SpawnDef, x: number, y: number): ActorState | null {
    const e = this.content.enemies[s.kind];
    if (!e) return null;
    const [sx, sy] = nearestGround(this.scene(), x, y, 12);
    const level = keepsUp(this, e, s.level ?? 0);
    const a = this.makeActor(s.id, 'enemy', s.kind, sx, sy, 'down', Math.round(e.hp * (1 + 0.25 * level)));
    a.ai.lv = level;
    a.ai.max = a.hp;
    if (s.post && !(s.hunts && this.p.level < s.hunts && !this.state.flags.gentle && !greatHands.calm?.(this))) [a.ai.post, a.ai.px, a.ai.py] = [s.post, sx, sy];
    // Whoever walks in is given a moment to see what is here before anything can come at them.
    a.ai.calm = Math.round(ENTER_CALM * (this.state.flags.gentle ? 1.5 : 1));
    this.rs.actors.push(a);
    return a;
  }

  /** Into a room. `said`: what is told of arriving there, before anything the place itself has to say. */
  enterRoom(id: string, x: number, y: number, dir?: Dir, said?: string): void {
    const def = roomOf(this.content, id);
    if (!def) return;
    const p = this.p;
    delete p.slip;
    delete p.next;
    // Whoever was in the room being left is rebuilt on return, so need not be remembered (or saved).
    const left = this.state.rooms[this.state.room];
    if (this.state.room !== id) (this.talking = this.lastBy = null), (this.it = []), (this.heard = []), (this.spoken = []);
    if (left && this.state.room !== id) {
      left.actors = [];
      left.shots = [];
      this.state.flags['hero.pose'] = false;
    }
    const first = !this.state.rooms[id];
    this.state.room = id;
    this.leaving = [];
    const rs = this.roomState(id);
    const sc = this.scene(id);

    // Whoever should be here right now. Rebuilt on every entry: characters return to their
    // posts, and anything not yet defeated is back on its feet.
    rs.actors = [];
    rs.shots = [];
    for (const n of this.folk(id))
      if (all(this, n.if)) rs.actors.push(this.makeActor(`npc:${n.char}`, 'npc', n.char, n.x, n.y, n.dir ?? 'down', 1));
    for (const s of def.spawns ?? []) {
      const e = this.content.enemies[s.kind];
      // Some things do not stay dead.
      const fell = rs.deadAt?.[s.id];
      if (s.respawn && fell !== undefined && this.state.tick - fell >= s.respawn) {
        rs.dead = rs.dead.filter((d) => d !== s.id);
        delete rs.deadAt![s.id];
      }
      if (!e || rs.dead.includes(s.id) || !all(this, s.if) || (e.undead && this.atRest())) continue;
      // Some things keep to the dark, and some to their own hours.
      if (!due(this, s)) continue;
      const [sx, sy] = nearestGround(sc, s.x, s.y, 12);
      this.placeSpawn(s, sx, sy);
    }
    // A snare set here shows what is in it.
    wildEnter(this);
    greatHands.moved?.(this);
    greatHands.enter?.(this);

    p.x = Math.max(EDGE + 1, Math.min(PW - EDGE - 2, x));
    p.y = Math.max(sc.walkTop + 1, Math.min(footOf() - 3, y));
    if (dir) p.dir = dir;
    p.inside = [];
    this.settle(sc);
    // Walking in from the side of the picture, nobody arrives where a tree hides them from whoever is playing.
    if (def.scene.kind === 'outdoor' && (p.x < 24 || p.x > PW - 25)) [p.x, p.y] = inSight(sc, p.x, p.y);
    // Nor from the top of it or the foot, behind a house: they come in by the end of the house instead.
    else if (def.scene.kind === 'outdoor' && (p.y <= sc.walkTop + 4 || p.y >= footOf() - 6)) [p.x, p.y] = inSight(sc, p.x, p.y, true);
    this.sceneWas = this.sceneKey(id);
    notice(this);
    // Standing in a doorway on arrival must not send the player straight back.
    p.inside = this.standingIn();
    // Whatever keeps ground out here is never come upon inside it: walking in over an edge, the
    // player arrives outside it, with room to go round. (Whoever holds a pass holds the gap, and
    // is left there.)
    for (const a of rs.actors) {
      const sp = def.spawns?.find((x) => x.id === a.id);
      // (What comes hunting is seen coming, too.)
      if (!sp?.warn || !(a.ai.post > 0 || sp.hunts)) continue;
      const room = a.ai.post > 0 ? a.ai.post + 30 : 100;
      if (!(a.ai.post > 0)) [a.ai.px, a.ai.py] = [a.x, a.y];
      const [ux, uy] = [a.ai.px - p.x, (a.ai.py - p.y) * 2];
      const d = Math.hypot(ux, uy);
      if (d >= room) continue;
      const [dx, dy] = d > 0.5 ? [ux / d, uy / d] : [p.x < PW / 2 ? 1 : -1, 0];
      const [nx, ny] = nearestGround(sc, Math.max(24, Math.min(PW - 25, p.x + dx * room)), Math.max(sc.walkTop + 4, Math.min(footOf() - 6, p.y + (dy * room) / 2)), 12);
      [a.x, a.y] = [a.x + nx - a.ai.px, a.y + ny - a.ai.py];
      [a.ai.px, a.ai.py] = [nx, ny];
      [a.x, a.y] = nearestGround(sc, a.x, a.y, 12);
    }

    // Arriving somewhere with a name of its own, or somewhere one was sent, is made plain: its name
    // across the picture, and, the first time or when it was sent for, a halt, so that nobody
    // walking with a thumb held down goes straight on through it without noticing.
    const sent = this.sentTo(id);
    const place = sent || named(this, id);
    this.out.push({ t: 'room', id, ...(place ? { place: thawed(this, this.placeName()), halt: first || sent } : {}) });
    if (said) this.say(said);
    // Arriving somewhere one was sent is worth saying.
    if (sent) this.note(this.text('atGoal', def.name));
    // A place that was only pointed out (marked under its own name) is no longer a mark once found.
    if (this.state.flags[`goal.${id}`] === id) this.state.flags[`goal.${id}`] = false;
    if (this.isDark()) this.say(this.text('dark'));
    // The room's own rules for arriving, then the game's.
    for (const r of [...(def.rules ?? []), ...this.content.rules]) if (r.enter && this.state.room === id && all(this, r.if)) run(this, r.do);
    this.warnUnfit();
    // A nose made keen by something drunk says what is about, on every side.
    if (this.state.room === id) brewEnter(this);
  }

  /** At a way out through a wall, somebody not up to the country past it is told so, before they are in it: once at each level they come at. */
  private warnUnfit(): void {
    const c = this.content;
    const at = parseWild(this.state.room);
    const said = c.frontier?.text.unfit;
    if (!at || !said || !isPass(c, ...at)) return;
    const fit = fitFor(c, ...at, 1);
    const told = `unfit.${fit}`;
    const before = this.state.flags[told];
    if (this.p.level >= fit - 1 || before === this.p.level) return;
    this.state.flags[told] = this.p.level;
    // The first time, it stops them: whoever holds the pass has something to say as well, and would talk over it.
    const line = said[fit - this.p.level > 4 ? 1 : 0];
    if (before === undefined) this.say(line);
    else this.tip(line);
  }

  /** Is the player out beyond the valley? Indoors counts as wherever the door leads out. */
  afield(): boolean {
    const at = cellOf(this.content, this.state.room);
    return !!at && depthOf(this.content, at[0], at[1]) > 0;
  }

  /** Has the player been sent to this place? Flags named "goal", or "goal.something", name such places. */
  sentTo(id = this.state.room): boolean {
    // (Where something hunted was last seen to have been is only that.)
    return Object.entries(this.state.flags).some(([k, v]) => v === id && (k === 'goal' || k.startsWith('goal.')) && !k.startsWith('goal.hunt.'));
  }

  /** Have the dead stopped walking? */
  atRest(): boolean {
    return !!this.content.rest && all(this, this.content.rest);
  }

  private footBlocked(sc: Scene, x: number, y: number): boolean {
    return sc.blocked(x, y) || sc.blocked(x - 4, y) || sc.blocked(x + 4, y);
  }

  /**
   * Make sure the player is standing on the room's real ground: not inside anything, and not in
   * a pocket cut off from the rest. If they are, move them to the nearest place that is.
   */
  private settle(sc: Scene): void {
    // Wherever they could have walked to is fine as it is, right up to the edges.
    [this.p.x, this.p.y] = nearestGround(sc, this.p.x, this.p.y, EDGE + 1);
  }

  private standingIn(): string[] {
    const { x, y } = this.p;
    const hit: string[] = [];
    (this.room.zones ?? []).forEach((z) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1 && hit.push(`zone:${z.id}`));
    (this.room.doors ?? []).forEach((d, i) => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1 && hit.push(`door:${i}`));
    return hit;
  }

  // -------------------------------------------------------------------------------------------
  // The tick

  step(intents: Intent[] = []): void {
    const p = this.p;
    if (p.dead) return;
    for (const it of intents) {
      if (it.t === 'move') {
        p.mdx = Math.sign(it.dx);
        p.mdy = Math.sign(it.dy);
        // Walking takes over from going back a step at a time.
        if (p.slip?.back && (p.mdx || p.mdy)) delete p.slip;
        if (p.mdx || p.mdy) delete p.next;
      } else if (it.t === 'attack') playerAttack(this, it.at);
      else if (it.t === 'block') {
        // Raising a guard takes a little breath, so it cannot simply be hammered.
        if (it.on && !p.blocking) {
          p.guardT = this.state.tick;
          raiseGuard(this);
          if (!hasPerk(this, 'ironarm')) p.sp = Math.max(0, p.sp - 1.5);
        }
        p.blocking = it.on;
        if (it.on) delete p.next;
      }
      else if (it.t === 'say' && it.from && it.from !== this.state.room) continue;
      else if (it.t === 'say') (this.stated = null), (this.typed = it.line), (this.far = !!it.far), this.telling(() => command(this, it.line, !!it.afoot));
      else if (it.t === 'ease') this.state.flags.gentle = it.gentle;
      else if (it.t === 'through') this.through(it.door);
      else if (it.t === 'journey') journey(this, it.to);
      if (p.dead) return;
    }
    // A room's picture can change while the player stands in it (a hearth lit, and a bed made up
    // where there was floor). Nobody is left standing inside what arrived.
    const picture = this.sceneKey();
    if (picture !== this.sceneWas) {
      this.sceneWas = picture;
      this.settle(this.scene());
    }
    this.state.tick++;
    if (this.leaving.length) leavingTick(this);
    goalsTick(this);
    if (daybreaks(this.state.tick) > daybreaks(this.state.tick - 1)) this.dawn();
    // Out of doors, the day's turning is worth a word.
    if (this.room.scene.kind === 'outdoor') {
      const phase = (t: number): number => ((t + DAY_LENGTH * 0.12) % DAY_LENGTH) / DAY_LENGTH;
      const [was, now] = [phase(this.state.tick - 1), phase(this.state.tick)];
      if (was < 0.6 && now >= 0.6) {
        this.note(this.text(this.state.flags['hint.night'] ? 'dusk' : 'firstDusk'));
        this.state.flags['hint.night'] = true;
      } else if (was < 0.94 && now >= 0.94) this.note(this.text('dawn'));
    }
    updateCold(this);
    weatherTick(this);
    this.updatePlayer();
    if (p.dead) return;
    this.updateActors();
    wildTick(this);
    rareTick(this);
    settleTick(this);
    if (this.state.tick % 20 === 0) countryOf(this)?.tick(this);
    howls(this);
    this.holding(() => updateCombat(this));
    greatHands.tick?.(this);
    if (p.dead) return;
    this.checkTriggers();
  }

  private updatePlayer(): void {
    const p = this.p;
    if (p.act === 'swing') {
      p.t++;
      p.frame = Math.min(2, p.t >> 1);
      if (p.t === 3) swingHit(this);
      if (p.t >= 8) {
        p.act = 'idle';
        p.t = 0;
      }
      return;
    }
    if (p.next && !(p.cd.bow > 0)) return playerAttack(this, p.next.at);
    // Out of the way of something, or going back from it a step at a time, facing it all the while.
    if (p.slip) {
      const { dx, dy, back } = p.slip;
      if (!back || this.state.tick % 2) {
        const sc = this.scene();
        const [nx, ny] = [p.x + dx, p.y + dy];
        if (back) this.tryStep(dx, dy);
        else if ((!dx || (nx > EDGE + 1 && nx < PW - 2 - EDGE)) && ny > sc.walkTop + 1 && ny < footOf() - 3 && !this.footBlocked(sc, nx, ny)) [p.x, p.y] = [nx, ny];
      }
      p.act = 'walk';
      p.t++;
      p.frame = Math.floor(p.t / 2) & 3;
      if (p.slip && --p.slip.n <= 0) delete p.slip;
      return;
    }
    // Holding a guard roots you to the spot and slowly tires you.
    if (p.blocking && p.sp > 0) {
      p.act = 'block';
      p.sp = Math.max(0, p.sp - 0.12);
      // The guard can always be turned to face a new threat.
      if (p.mdx || p.mdy) p.dir = p.mdx > 0 ? 'right' : p.mdx < 0 ? 'left' : p.mdy > 0 ? 'down' : 'up';
      // With practice a guard can be carried forward, slowly.
      if (hasPerk(this, 'steady') && (p.mdx || p.mdy) && this.state.tick % 2 === 0) {
        if (p.mdx) this.tryStep(p.mdx * 2, 0);
        if (p.mdy) this.tryStep(0, p.mdy);
      }
      return;
    }
    const { mdx, mdy } = p;
    // A rule can sit the player down, or put them on their knees (the flag `hero.pose`), until they move.
    const pose = this.state.flags['hero.pose'];
    if (!mdx && !mdy) {
      p.act = pose === 'sit' || pose === 'kneel' ? pose : 'idle';
      return;
    }
    if (pose) this.state.flags['hero.pose'] = false;
    p.dir = mdx > 0 ? 'right' : mdx < 0 ? 'left' : mdy > 0 ? 'down' : 'up';
    // Numb with cold, a step now and then does not come; nor, into the teeth of a storm on open ground.
    if (stormy(this) && exposed(this)) perkTells(this, 'headdown');
    const drag = greatHands.drag?.(this) ?? 0;
    if (numbStep(this) || stormStep(this) || (drag > 1 && this.state.tick % 4 === 0)) {
      p.act = 'walk';
      return;
    }
    const room = this.state.room;
    // Part of the way round something, and still held over the same way: the rest of it first, or each step round would be taken back by the next.
    const e = this.easing;
    if (e && e.mdx === mdx && e.mdy === mdy && (e.n > 0 ? this.tryStep(e.dx, e.dy) : e.n === 0 && this.tryStep(e.on[0], e.on[1]))) {
      e.n--;
      p.act = 'walk';
      p.frame = Math.floor(++p.t / 3) & 3;
      return;
    }
    this.easing = null;
    const mx = mdx ? this.tryStep(mdx * 2, 0) : false;
    let my = mdy && this.state.room === room ? this.tryStep(0, mdy) : false;
    // Out in the open country beyond the valley, with nothing about that means harm, a traveller
    // steps out: half as fast again, so that the wild between places is crossed at a walker's
    // pace and not a stroller's.
    // On snowshoes, over the drifts and not through them, a little further again. (And with a loaded sledge behind, no further.)
    if (!drag && (this.state.tick % 2 || (this.state.tick % 4 === 0 && this.keeps('drifts'))) && this.state.room === room && this.striding()) {
      if (mdx && mx) this.tryStep(mdx * 2, 0);
      if (mdy && this.state.room === room) my = this.tryStep(0, mdy) || my;
    }
    // Caught on the corner of something (a trunk, a boulder) with open ground just to one side:
    // ease round it, as anybody walking would, rather than stand pressing into it.
    if (!mx && !my && this.state.room === room) my = this.easeRound(mdx, mdy);
    p.act = 'walk';
    if (mx || my) p.t++;
    p.frame = Math.floor(p.t / 3) & 3;
  }

  /** The rest of the way round what the hero has walked into: `n` steps to the side of it, and then one on past it. */
  private easing: { dx: number; dy: number; mdx: number; mdy: number; n: number; on: [number, number] } | null = null;

  /**
   * Walking straight into something, find the nearest way round it within a few paces to either
   * side (as far off as a bridge can be missed by, with a thumb), and take a step toward it.
   * Nothing is found where the way is shut for more than that.
   */
  private easeRound(mdx: number, mdy: number): boolean {
    const p = this.p;
    const sc = this.scene();
    const clearTo = (sx: number, sy: number, n: number, step: number): boolean => {
      for (let k = step; k <= n; k += step) if (this.footBlocked(sc, p.x + sx * k, p.y + sy * k)) return false;
      return true;
    };
    // With the stick held aslant into a corner: the way round to either side of it, whichever there is.
    if (mdx && mdy) {
      const found = this.easeRound(mdx, 0) || this.easeRound(0, mdy);
      if (found && this.easing) Object.assign(this.easing, { mdx, mdy });
      return found;
    }
    if (mdx) {
      for (let d = 1; d <= EASE.up; d++)
        for (const s of [-1, 1]) {
          const y = p.y + s * d;
          if (y <= sc.walkTop || y >= footOf() - 2 || this.footBlocked(sc, p.x + mdx * 2, y) || !clearTo(0, s, d, 1)) continue;
          this.easing = { dx: 0, dy: s, mdx, mdy, n: d - 1, on: [mdx * 2, 0] };
          return this.tryStep(0, s);
        }
    } else {
      for (let d = 2; d <= EASE.across; d += 2)
        for (const s of [-1, 1]) {
          const x = p.x + s * d;
          if (x <= EDGE || x >= PW - 1 - EDGE || this.footBlocked(sc, x, p.y + mdy) || !clearTo(s, 0, d, 2)) continue;
          this.easing = { dx: s * 2, dy: 0, mdx, mdy, n: d / 2 - 1, on: [0, mdy] };
          return this.tryStep(s * 2, 0);
        }
    }
    return false;
  }

  /** Is this the open country beyond the valley, with nothing in it that means harm? */
  private striding(): boolean {
    const at = parseWild(this.state.room);
    return !!at && kindAt(this.content, at[0], at[1]) !== 'valley' && canStride(this) && !over(this) && (!stormy(this) || this.keeps('drifts')) && !this.rs.actors.some((a) => threat(this, a));
  }

  /** The shut side last walked at, so that it is said once. */
  private triedShut = '';

  /** That a side of the picture has no way out of it, and why, and which way round there is. */
  noWay(side: Side): string {
    const words = { n: 'north', s: 'south', e: 'east', w: 'west' };
    const round = waysRound(this.content, this.state.room, side);
    const { shut, scene } = this.room;
    const told = shut?.[side];
    const why = typeof told === 'string' ? told : told?.find((t) => all(this, t.if))?.text;
    // A wall drawn along that side is its own reason.
    const rock = scene.kind === 'outdoor' && scene.props.some((p) => p.t === 'scarp' && p.v?.includes(side));
    return (why ?? this.text(rock ? 'noWayRock' : 'noWay', words[side])) + (round.length ? this.text('roundBy', round.map((s) => words[s]).join(' or the ')) : this.wayThrough(side));
  }
  private wayThrough(side: Side): string {
    const near = greatHands.through?.(this.content, this.state.room, side);
    return near ? (this.content.frontier!.text.scarpRound ?? '').replace('%s', near) : '';
  }

  /** The held side last walked at, so that why it is shut is told in full once. */
  private triedHeld = '';

  /** Move the player if the ground allows, or into the next room at an edge. */
  private tryStep(dx: number, dy: number): boolean {
    const p = this.p;
    const sc = this.scene();
    const ex = this.room.exits ?? {};
    const nx = p.x + dx;
    const ny = p.y + dy;
    const leave = (side: Side, to: string | undefined, x: number, y: number, dir: Dir): boolean => {
      if (!to) {
        // Once each time in: whoever walks at a shut side is told why it is shut, and which way goes round.
        if (this.room.scene.kind === 'outdoor' && this.triedShut !== this.state.room + side) {
          this.triedShut = this.state.room + side;
          this.note(this.noWay(side));
        }
        return false;
      }
      // A held way is not passed while whoever holds it is still standing (not whatever came in after the player).
      // Stilled where they stand, they hold nothing: whoever walks by them while the word lasts
      // is through, and leaves them holding it still.
      const held = this.room.holds?.[side];
      const holders = held ? this.rs.actors.filter((a) => hostile(this, a) && !a.id.startsWith('dyn:')) : [];
      const able = holders.filter((a) => !((a.ai.frozen ?? 0) > 0));
      const ran = this.room.outrun?.[side];
      if (held && able.some((a) => !ran || inReach(this, a))) {
        // In full, and with the world stopped to read it, the first time; in passing, after that.
        if (ran && this.triedHeld !== this.state.room + side) {
          this.triedHeld = this.state.room + side;
          p.cd.held = 80;
          this.say(`${held}\n\n${this.room.holdHow ?? ''}${this.wayThrough(side)}`);
        } else if (!(p.cd.held > 0)) {
          p.cd.held = 80;
          this.note(held);
        }
        return false;
      }
      const slipped = able.length ? ran : holders.length ? this.room.slips?.[side] : undefined;
      const after = this.hunters(to);
      const [fromX, fromY] = [p.x, p.y];
      const from = this.state.room;
      this.enterRoom(to, x, y, dir);
      this.follow(after, from, side, fromX, fromY);
      if (slipped) this.state.flags.slipped = true, this.say(slipped);
      return true;
    };
    if (nx < EDGE) return leave('w', ex.w, PW - EDGE - 2, p.y, 'left');
    if (nx > PW - 1 - EDGE) return leave('e', ex.e, EDGE + 1, p.y, 'right');
    if (ny <= sc.walkTop) return leave('n', ex.n, p.x, footOf() - 4, 'up');
    if (ny >= footOf() - 2) return leave('s', ex.s, p.x, ex.s ? this.scene(ex.s).walkTop + 2 : 0, 'down');
    if (this.footBlocked(sc, nx, ny)) return false;
    p.x = nx;
    p.y = ny;
    return true;
  }

  /**
   * Whatever is hunting the player closely enough to come after them out of this room and into
   * another. Out in the wild, things do not forget a scent because it went out of sight; but
   * nothing follows anyone into the valley or a haven, nor away from a place it was set to keep.
   * Nor does anything leave a place the player was sent to deal with: what is there holds its
   * ground, so that the place cannot be emptied by walking through it. When the fighting is
   * gentle, walking out of the picture is always a way out of a fight.
   */
  private hunters(to: string): ActorState[] {
    if (!parseWild(this.state.room) || this.state.flags.gentle) return [];
    if (this.sentTo()) return [];
    const p = this.p;
    // The dead have somewhere to be: one picture behind the living they turn from, and go on north.
    let turned = false;
    const close = this.rs.actors.filter((a) => {
      const def = this.content.enemies[a.ref];
      // One keeping its own ground stays on it, whatever it was doing when the player left it.
      if (!def || !hostile(this, a) || keeping(this, a) || (a.ai.post ?? 0) > 0 || def.ai === 'boss' || (a.ai.frozen ?? 0) > 0 || !a.ai.seen || (a.ai.chase ?? 0) >= CHASE_ROOMS) return false;
      // A thing with a home of its own, that does not come back once beaten, stays where it was put.
      if (!a.id.startsWith('dyn:') && !(this.room.spawns ?? []).find((sp) => sp.id === a.id)?.respawn) return false;
      const after = (a.ai.lag ?? 0) > 0 || Math.hypot(a.x - p.x, (a.y - p.y) * 2) <= CHASE_RANGE;
      if (after && def.drift && (a.ai.chase ?? 0) >= 1) return !(turned = true);
      return after;
    });
    if (close.length && (!parseWild(to) || roomOf(this.content, to)?.haven || settled(this, to) || this.state.flags[`post.${to}.wall`] === 2)) {
      const shaken = this.content.frontier?.text.shaken;
      if (shaken) this.note(shaken);
      return [];
    }
    const turn = this.content.frontier?.text.deadTurn;
    if (turned && turn) this.note(turn);
    return close;
  }

  /**
   * Bring the hunters on after the player, who has just come in over the given side. Each comes in
   * over the same edge, as far behind as it was, and is a while about it: the slower, the longer.
   * A creature that came from the room it followed out of is gone from there until it would
   * have come back had it been killed.
   */
  private follow(hunters: ActorState[], from: string, side: Side, fromX: number, fromY: number): void {
    if (!hunters.length) return;
    const p = this.p;
    const left = this.state.rooms[from];
    const sc = this.scene();
    hunters.forEach((a, k) => {
      const def = this.content.enemies[a.ref]!;
      if (left && !a.id.startsWith('dyn:')) {
        left.dead.push(a.id);
        (left.deadAt ??= {})[a.id] = this.state.tick;
      }
      const behind = Math.hypot(a.x - fromX, (a.y - fromY) * 2);
      const [ox, oy] = [a.x - fromX, a.y - fromY];
      const [x, y] =
        side === 'e' ? [EDGE + 4, p.y + oy] : side === 'w' ? [PW - EDGE - 5, p.y + oy] : side === 'n' ? [p.x + ox, footOf() - 5] : [p.x + ox, sc.walkTop + 3];
      const [gx, gy] = nearestGround(sc, Math.max(EDGE + 4, Math.min(PW - EDGE - 5, x)), Math.max(sc.walkTop + 3, Math.min(footOf() - 5, y)), 10);
      const b = this.makeActor(`dyn:${this.state.tick}:after${k}`, 'enemy', a.ref, gx, gy, a.dir, a.hp);
      b.ai = { lv: a.ai.lv ?? 0, max: a.ai.max ?? a.hp, chase: (a.ai.chase ?? 0) + 1, seen: 1, lag: Math.round((a.ai.lag ?? 0) + behind / Math.max(0.3, def.run ?? def.speed)) + 2 };
      this.rs.actors.push(b);
    });
    if (!this.state.flags['hint.followed']) {
      this.state.flags['hint.followed'] = true;
      const said = this.content.frontier?.text.followed;
      if (said) this.note(said);
    }
  }

  private updateActors(): void {
    const sc = this.scene();
    for (const a of this.rs.actors) {
      if (a.kind !== 'npc') continue;
      // The one of their places that holds as things stand now (somebody may be in a room in more than one way).
      const def = this.placeOf(a.ref);
      const box = def?.wander;
      // Stood somewhere by what is being told: there they stay (see place).
      if (a.ai.placed > 0) continue;
      // Whoever sits or kneels stays as they are, and does not turn round for anybody.
      if (def?.pose) {
        a.act = def.pose;
        a.dir = def.dir ?? 'down';
        continue;
      }
      if (this.asleep(a.ref)) {
        a.act = 'sit';
        continue;
      }
      if (a.wait > 0) {
        a.wait--;
        a.act = 'idle';
        // Turn to face the player when they come close.
        if (this.within(a.x, a.y, 40)) {
          const dx = this.p.x - a.x;
          const dy = this.p.y - a.y;
          a.dir = Math.abs(dx) > Math.abs(dy) * 2 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
          if (box) a.wait = Math.max(a.wait, 10);
        }
        continue;
      }
      if (!box) {
        a.wait = 1000;
        continue;
      }
      const dx = a.tx - a.x;
      const dy = a.ty - a.y;
      if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1) {
        a.wait = 40 + Math.floor(this.rand() * 90);
        a.tx = box[0] + this.rand() * (box[2] - box[0]);
        a.ty = box[1] + this.rand() * (box[3] - box[1]);
        a.dir = 'down';
        continue;
      }
      a.act = 'walk';
      const horiz = Math.abs(dx) >= 1.5;
      a.dir = horiz ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      const nx = a.x + (horiz ? Math.sign(dx) : 0);
      const ny = a.y + (horiz ? 0 : Math.sign(dy) * 0.5);
      if (sc.blocked(nx, ny) || sc.blocked(nx - 4, ny) || sc.blocked(nx + 4, ny)) {
        a.tx = a.x;
        a.ty = a.y;
      } else {
        a.x = nx;
        a.y = ny;
      }
      a.t++;
      a.frame = Math.floor(a.t / 4) & 3;
    }
  }

  /**
   * Zones and doors fire once when stepped into. A door that was shut when it was stepped into
   * (marked with a "!" in `inside`) is gone through once it opens, as soon as the player presses
   * on into it, without first having to step off the threshold and back.
   */
  private checkTriggers(): void {
    const p = this.p;
    const now = this.standingIn();
    const refused = now.filter((id) => p.inside.includes(`${id}!`));
    const entered = now.filter((id) => !p.inside.includes(id) && !refused.includes(id));
    p.inside = now.map((id) => (refused.includes(id) ? `${id}!` : id));
    const room = this.room;
    const go = (d: DoorDef): void => {
      this.sound('door');
      this.enterRoom(d.to, d.x, d.y, d.dir);
      // Stop on the threshold, or a held key would walk straight back out.
      p.mdx = p.mdy = 0;
    };
    for (const id of entered) {
      if (this.room !== room || p.dead) return;
      const [kind, key] = id.split(':');
      if (kind === 'zone') {
        for (const r of room.rules ?? []) if (r.zone === key && all(this, r.if)) run(this, r.do);
      } else {
        const d = room.doors![Number(key)];
        if (all(this, d.if)) go(d);
        else {
          p.inside = p.inside.map((i) => (i === id ? `${id}!` : i));
          if (d.locked) this.say(d.locked);
        }
      }
    }
    // Every door is a threshold in a back wall, walked into by going up.
    for (const id of refused) {
      if (this.room !== room || p.dead || p.mdy >= 0) return;
      const d = room.doors![Number(id.split(':')[1])];
      if (all(this, d.if)) return go(d);
    }
  }

  /**
   * Go through a door the player stands at, as if they had walked on into it: for a walk that
   * ended on a threshold that was not open when it was reached, or was reached from the door's
   * own ground. Said to be shut if it is.
   */
  through(i: number): void {
    const d = this.room.doors?.[i];
    if (!d || !this.within((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, 14)) return;
    if (all(this, d.if)) {
      this.sound('door');
      this.enterRoom(d.to, d.x, d.y, d.dir);
      this.p.mdx = this.p.mdy = 0;
    } else if (d.locked) this.say(d.locked);
  }
}


const drawnCache = new WeakMap<RoomDef, ThingDef[]>();

/**
 * Things for whatever a room draws that none of its own things answers to: the boulder in the
 * corner, the fence along the back, the raven. Looked at from anywhere, and never in the way.
 */
export function drawnThings(c: Content, room: RoomDef, broken?: string[]): ThingDef[] {
  const kept = broken?.length ? undefined : drawnCache.get(room);
  if (kept) return kept;
  const out: ThingDef[] = [];
  const answers = (n: string): boolean => (room.things ?? []).some((t) => t.nouns.includes(n)) || out.some((t) => !t.if && t.nouns.includes(n));
  // What is only drawn at times (by day, once the fire is lit) is only there at those times.
  const all: [PropDef, ThingDef['if']][] = [...(room.scene.props ?? []).map((p): [PropDef, undefined] => [p, undefined]), ...(room.scene.when ?? []).flatMap((w) => (w.props ?? []).map((p): [PropDef, ThingDef['if']] => [p, w.if]))];
  for (const [p, when] of all) {
    const d = c.drawn?.[`${p.t}:${p.v}`] ?? c.drawn?.[p.t];
    if (!d || broken?.some((k) => k.replace('*', '') === `${p.t}:${p.x},${p.y}`)) continue;
    // Whatever of it the place already answers for is left to the place; the rest (the rag on a
    // waymark the place tells of) is told as the place tells the whole.
    const left = d.nouns.filter((n) => !answers(n));
    if (!left.length) continue;
    const whole = (room.things ?? []).find((t) => t.nouns.includes(d.nouns[0]));
    out.push({ id: `drawn.${p.t}`, nouns: left, x: p.x, y: p.y, reach: 400, look: whole ? whole.look : d.look, ...(when?.length ? { if: when } : {}), ...(d.of ? { of: d.of } : {}), ...(whole?.lookWhen ? { lookWhen: whole.lookWhen } : {}) });
  }
  if (!broken?.length) drawnCache.set(room, out);
  return out;
}
