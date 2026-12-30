// The data model. Everything a room, character, item or quest is made of is a plain record
// defined here: no functions, so content can be stored, sent, validated and generated.

import type { Choices } from './raise';
import type { CountryDef } from './country';
import type { Behind, FaceSpec, Mood } from './face';
import type { MouthDef } from './mouths';
import type { AgainDef } from './again';
import type { OddmentsDef } from './oddments';
import type { SenseDef } from './sense';
import type { Sim } from './sim';
import type { RampName } from './palette';
import type { TuneDef } from './tune';

export type Dir = 'down' | 'up' | 'left' | 'right';
export type Value = number | string | boolean;

// ---------------------------------------------------------------------------------------------
// Pictures

export interface LayerDef {
  t: string;
  pts?: number[][];
  [k: string]: Value | number[][] | undefined;
}

export interface PropDef {
  t: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  seed?: number;
  x1?: number;
  y1?: number;
  lit?: number;
  /** How far on it is, or how many of them. */
  n?: number;
  ramp?: RampName;
  /** Variant name, where a prop has several looks. */
  v?: string;
  /** For what is built by stages: which of two ways each of them was done, a figure to each. */
  ways?: string;
  /** Of a camp, and struck with its tents when somebody else has the place. */
  camp?: true;
  /** Drawn in this order among the props instead of by its foot: for something on top of a nearer prop's ground. */
  z?: number;
}

export interface LightDef {
  x: number;
  y: number;
  r: number;
  i: number;
  /** What it does to the stone it falls on: a fire's light, a rune's, or only the day's. */
  kind: 'warm' | 'glow' | 'day';
}

export interface SceneDef {
  kind: 'outdoor' | 'indoor';
  horizon?: number;
  /** Highest (smallest y) line the ground can be walked on. */
  walkTop: number;
  /**
   * Ground that counts as the room's own though something cuts it off from the middle (water
   * across a gallery, say): points on it, such as where doors set the player down.
   */
  grounds?: [number, number][];
  layers: LayerDef[];
  props: PropDef[];
  lights?: LightDef[];
  ambient?: number;
  /** Extra props and lights present only while conditions hold (an opened door, a lit hearth). */
  when?: { if: Cond[]; props?: PropDef[]; lights?: LightDef[]; layers?: LayerDef[] }[];
}

/** Somebody's face, as it is at one moment: all that the painting of it needs. */
export interface Look {
  /** Whose: the id of a character or an enemy, and the name. */
  who: string;
  name: string;
  mood: Mood;
  behind: Behind;
  spec: FaceSpec;
  seed: number;
}

export interface Faces {
  /** Whose face goes with these words: whoever they are said by (`who`, as over a box), or the one person quoted in them. */
  of(sim: Sim, who: string | undefined, text: string): Look | null;
  w: number;
  h: number;
  /** The face, as colours of the palette, `w` by `h`. */
  draw(look: Look): Uint8Array;
}

export type Held = 'bow' | 'spear' | 'axe' | 'rake' | 'buckets' | 'knife' | 'cup' | 'pen' | 'lamb' | 'shield' | 'knives';

export interface CharSpec {
  body?: 'human' | 'wolf' | 'bear' | 'deer' | 'sheep' | 'hare' | 'fox' | 'bird' | 'rat' | 'boar' | 'icebear' | 'lion' | 'wyrm' | 'redwyrm' | 'palewyrm' | 'sledge' | 'troll' | 'pike' | 'eagle' | 'cinderback' | 'borer' | 'clawback' | 'owl' | 'clinker' | 'hound' | 'fxarc' | 'fxring' | 'fxline' | 'fxspray' | 'fxroar' | 'fxshield' | 'fxghost';
  /** Drawn this many times life size (1 if absent). For beasts, `skin` is the colour of the coat. */
  size?: number;
  skin: RampName;
  hair: RampName;
  hairStyle: 'short' | 'long' | 'crown' | 'bald' | 'hood';
  beard?: boolean;
  tunic: RampName;
  legs: RampName;
  boots: RampName;
  collar?: RampName;
  cloak?: RampName;
  /** A muffler wound round the neck, its end hanging. */
  scarf?: RampName;
  /** A pelt over the shoulders, short of a cloak. */
  mantle?: RampName;
  /** Mittens, over the hands. */
  mitts?: RampName;
  /** A fur hood, up over the head. */
  hood?: RampName;
  /** Snowshoes, strapped under the boots. */
  rackets?: RampName;
  /** A shirt of rings over the tunic. */
  mail?: boolean;
  dress?: boolean;
  apron?: RampName;
  eyes?: RampName;
  hunch?: boolean;
  /** A pack on the back, by how full it is: 1 to 3. */
  pack?: number;
  armed?: boolean;
  /** What is in the hands, or carried: drawn so, standing, walking or sitting. */
  holds?: Held;
  /** A bow slung across the back. */
  slung?: boolean;
  /** Shift every clothing tone (negative = darker). */
  bias?: number;
  outline?: RampName;
  ragged?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Rules: "when this happens, if these hold, do these"

export type Cond =
  | { flag: string; is?: Value; min?: number }
  /** Carrying this many of a thing (or, with a trailing *, of anything whose id starts so: "brew:*"). */
  | { has: string; n?: number }
  /** There is room in the pack for one more of a thing. */
  | { fits: string }
  /** This much silver, or as much as something costs (a price's id: see Content.prices). */
  | { gold: number | string }
  | { near: string; d?: number }
  | { quest: string; is?: number; min?: number; max?: number }
  | { knows: string }
  /** This effect of this plant has been found out (Content.brew): 'herb:warm'. */
  | { learnt: string }
  | { skill: string; min: number }
  /** True after dark (or, with false, by day). */
  | { night: boolean }
  /** True when nothing hostile is left alive in the room (or, with false, when something is). */
  | { quiet: boolean }
  /** True when nothing is out to hurt the player: anything hostile here is only keeping its own ground (or, with false, when something is after them). */
  | { calm: boolean }
  /** True while the player is in one of these rooms (one with a trailing * is any whose id starts so: "home_*"). */
  | { at: string[] }
  /** True out beyond the valley (or, with false, inside it, indoors included). */
  | { afield: boolean }
  /** True once the game's clock has reached the tick this flag holds (or it was never set). */
  | { due: string }
  /** True while the player is short of health (or, with false, whole). */
  | { hurt: boolean }
  /** True where the player can see: out of doors, or in a dark place with a light (or, with false, in the dark without one). */
  | { lit: boolean }
  /** True while something still keeps its own ground in this room (out in the wild), whether or not the player is there. */
  | { kept: string }
  /** True while the player carries something with an edge: a weapon (or, with false, nothing of the kind). */
  | { armed: boolean }
  /** True out of doors (or, with false, under a roof or under the ground). */
  | { open: boolean }
  /** True while the cold has got into the player at least this far: 1 chilled, 2 cold, 3 numb (see Content.cold). */
  | { cold: number }
  /** True while there is a fire burning within reach of the player (or, with false, none). */
  | { fire: boolean }
  /** True where there is wood to be had for a fire, here or carried (or, with false, none). */
  | { wood: boolean }
  /** True where a draught could be brewed now: a pot, a fire, and two different things to brew (Content.brew). */
  | { brewable: boolean }
  /** Carrying a pot and two different things to brew (whether or not there is a fire). */
  | { brewkit: boolean }
  /** True while one of these animals (an enemy id, or * for any that lives wild) is in sight here; with `held`, only one ISKA holds still. */
  | { life: string; held?: boolean }
  /** One of the wild's own questions (see wildlife.ts): a snare here, a hole in the ice, somewhere a snare or a hole could be made. */
  | { wild: string }
  /** One of the weather's own questions (see weather.ts): 'now:<kind>', 'ahead:<storm|snow|wind|fog|clearing|fair>', 'filled', 'veiled', 'storm', 'on'. */
  | { sky: string }
  /** The thaw has got at least this far here: 1 begun, 2 well on (see thaw.ts). */
  | { thaw: number }
  /** One of making's own questions (see make.ts): 'here', 'meat', 'hung', 'smoked', 'ready:<recipe>'. */
  | { make: string }
  /**
   * One of the country's own questions, once it is coming back (see settle.ts): 'on', 'want' (a place
   * here that nobody lives in yet), 'kind:<hut|camp|stone|home>', 'do:<roof|wood|food|fire>' (that can be
   * done here now), 'settled', 'lacks:<wood|food>', 'give:<wood|food>', 'road', 'carrier', 'trade:<trade>'
   * (somebody of it has come back somewhere), 'n:<how many places>'.
   */
  | { settle: string }
  /**
   * One of a house's own questions (see home.ts), asked of the one the player is in or outside, or of
   * any other by the room outside it (`of`): 'any' (the player has one), 'mine', 'theirs', 'grown', 'lit',
   * 'burns', 'roof', or anything kept about one ('wood', 'done.sweep', 'walls'), at least `min` or just `is`.
   */
  | { house: string; of?: string; min?: number; is?: Value }
  /**
   * One of the country's questions once the year goes round (see country.ts): 'on', 'season:<season>',
   * 'need' or 'need:<what>' (something is wanted here), 'do:<what>:<how>' (that can be seen to here now,
   * that way), 'short' (of the wood for it, with trees about), 'out:<who>' (away along a road just now).
   */
  | { country: string }
  /** True while there is something the player could tell whoever is being spoken to (or, with 'camp', whoever keeps the ground here) that would matter to them (see tidings.ts). */
  | { tidings: 'person' | 'camp' }
  /** Whoever keeps this ground would leave it for this: silver, or meat that is carried (see leave.ts). 'fire': beasts led off from here, whom one would keep away for good. */
  | { leaves: 'silver' | 'meat' | 'fire' }
  /**
   * What this place wants is something only time brings, and nothing else is in the way (see waiting.ts):
   * dark, daylight, a clear night sky, or the view from a hilltop. 'fire': that, and it is too cold to
   * wait for without the fire that could be made here.
   */
  | { awaits: 'night' | 'day' | 'sky' | 'view' | 'fire' }
  /** True where the cold is not getting any further in: by a fire, under a roof, out of its reach (or, with false, where it is). */
  | { snug: boolean }
  /** True where something here answers to this noun. */
  | { thing: string }
  | { not: Cond }
  | { any: Cond[] };

export type Effect =
  /** `held`: the picture stays as it is at these words, even if they are the last of the rule (see Sim.telling). */
  | { say: string; held?: true }
  /** A passing hint under the picture; does not stop play. One that begins "Tip:" waits for a quiet moment. */
  | { note: string }
  /** What is happening here is a big moment: nothing earned or explained is shown until it is well over (see Shell.hushed). */
  | { big: true }
  | { set: string; to?: Value }
  | { add: string; n: number }
  /** Into the pack; whatever will not fit is left on the ground, to be fetched. `took` is a passing hint, given only if all of it was taken. */
  | { give: string; n?: number; took?: string }
  | { lose: string; n?: number }
  /** Silver given or (less than nothing) taken; or a price by its id with a sign, '-halla.potion' paid and '+brekka.pelt' got for something sold. */
  | { gold: number | string }
  | { score: number; id: string }
  | { quest: string; stage: number }
  /**
   * To a room and a spot in it; with `stay`, a spot in the room the player is in, without entering it
   * again. `said` is told on arriving, before anything the place has to say of itself.
   */
  | { goto: string; x: number; y: number; dir?: Dir; stay?: true; said?: string }
  /** Time goes by, or the hero is taken off somewhere: the picture goes dark, and comes up again with the next words. (It does so by itself where one box is read in one place and the next in another.) */
  | { veil: true }
  | { die: string }
  | { teach: string }
  | { heal: number }
  | { hurt: number; why: string }
  | { hide: string }
  | { show: string }
  | { spawn: string; x: number; y: number; level?: number }
  /** Let the room's people come and go as things now stand, without the player having to leave and return. */
  | { muster: true }
  /**
   * Stand somebody at a spot in the room while what they do there is told (see Sim.place); with no
   * spot, back to their own place, or gone if they have none here. A rule tells a thing a step at a
   * time, words and changes in the order they happen: the picture shows what each box has reached.
   */
  | { place: string; x?: number; y?: number; dir?: Dir; pose?: 'sit' | 'kneel' }
  | { sound: string }
  /** A fire struck where none will burn: seen to catch, lie down flat and go out, at the thing named here, or before the hero. */
  | { flare: string }
  | { run: string; arg?: Value }
  /** Carry on as if this line had been typed instead: one phrasing standing for another. */
  | { cmd: string }
  /** A story won. `end`: the last of the story, after which comes the end card. */
  | { win: string; end?: boolean }
  /** Run the effects only some of the time (0..1), by the game's seeded dice. */
  | { chance: number; do: Effect[] }
  /** Warmth put back into the player (or, less than nothing, taken out), out of a hundred. Nothing, where the cold does not bite. */
  | { warm: number }
  /** A brewed draught drunk: these of Content.brew's effects, done and said together. */
  | { brewed: string[] }
  /** One of a plant's effects found out ("frostcap:warm"), for the journal (Content.brew). */
  | { learn: string };

export interface Rule {
  /** Typed-command pattern(s): "verb noun noun", with * for any noun and a|b for alternatives. */
  on?: string | string[];
  /** Fires when the player enters the room. */
  enter?: boolean;
  /** Fires when the player steps into the named zone. */
  zone?: string;
  /** Fires when the last thing hostile in the room falls. Works in a room's rules and the game-wide ones. */
  cleared?: boolean;
  if?: Cond[];
  do: Effect[];
  /**
   * Belongs to something lying about in the wild (a box in the ice, a bundle in a pine), not to
   * the place's story: a runeword or spell said with something coming at the player is meant for
   * that, and goes past it.
   */
  find?: boolean;
  /**
   * For a rule that answers a spell: what it does there, as a button has it ("melt the ice"), and
   * which of the spell's uses it is (SpellworkDef.uses). `quiet`: answered, but not offered, where
   * the button would give away what is there to be found. (What a spell does in one place only is
   * kept back in any case, but for lighting a fire: `knot`, where that is the answer too. See knots.ts.)
   */
  aim?: { at: string; use: string; nouns?: string[]; quiet?: boolean; knot?: true };
}

/**
 * A line put in words the game has nothing for (Content.plain). Where `like` fits it (lower case, no
 * stop at the end) and `if` holds, `as` is read in its place, with what was caught put in for $1 and
 * so on, and goes on down the list; or `say` is the answer, one of several by what was typed, with
 * `do` done after it.
 */
export interface PlainLine {
  like: RegExp;
  if?: Cond[];
  as?: string;
  say?: string | string[];
  do?: Effect[];
  /** Only for a line that nothing else had more than a refusal for. */
  last?: true;
}

/**
 * What a person does when a verb is done to them that nothing else here answers: given something
 * they do not want (`give`; or, for one thing or kind of thing, `give sheep`, `give food`), thanked (`thank`), held (`kiss`: hug, embrace), touched (`pet`: a hand
 * taken), and so on, by verb. Said in their own voice, at whatever point of the story it is.
 */
export type Does = Partial<Record<string, Topic>>;

/**
 * What each first light does, whether it is waited for, slept to or walked into. Whichever of
 * `marks` are set by then (a flag, or `flag=2` for one that has got so far) have been through a
 * night, and are kept as `dawned.<mark>`: what was done today is not yet what somebody did this
 * morning. Then the `events` whose conditions hold are done, wherever the player is.
 */
export interface DawnDef {
  marks: Iterable<string>;
  events: DawnEvent[];
}

/**
 * Something that happens at first light. Nothing does that the player could not know of: either it is
 * told as it happens (a `say` or a `note` in `do`), or it can be seen afterwards that it did, in the
 * place named by `trace`. And what somebody has told the player to come to (`promised`, the flag it
 * sets) waits for them: it is only ever done where they are there to see it, by whatever rule or event
 * does it. `npm run qa -- promised` holds all of them to that.
 */
export interface DawnEvent {
  if: Cond[];
  do: Effect[];
  trace?: string;
  promised?: string;
}

/**
 * What a place says, in its own voice, to anything tried there that would otherwise get one of the
 * game's stock answers ("You think better of it.", "Nobody here wants it."): one of `say`, while
 * `if` holds. The first that holds is used.
 */
export interface Aside {
  if?: Cond[];
  say: string[];
}

// ---------------------------------------------------------------------------------------------
// Rooms

export interface ThingDef {
  id: string;
  nouns: string[];
  x: number;
  y: number;
  /** How close the player must be to touch it. */
  reach?: number;
  /** Hot enough to be as good as a fire to anybody this near. */
  hot?: number;
  look: string;
  /** What it is made of, where its nouns do not say (a kind in Content.matter). */
  of?: string;
  /** Seen from here and a long way off: the place it is, that GO TO it sets out for. */
  sight?: string;
  /** Other descriptions, used instead while their conditions hold. The first that fits wins. */
  lookWhen?: LookWhen[];
  /** Item id gained by taking it. */
  take?: string;
  /** Found by hand, so that what there is to try with it is offered in the dark as well. */
  felt?: true;
  takeSay?: string;
  /** Not present until a rule shows it. */
  hidden?: boolean;
  /** Small picture drawn at its position. */
  icon?: string;
  /** Raise the picture this far, for things resting on furniture. */
  lift?: number;
  /** Commands worth offering when the player stands by it (shown as tappable suggestions). */
  try?: string[];
  /** Other commands to offer instead while their conditions hold. The first that fits wins. */
  tryWhen?: { if: Cond[]; try: string[] }[];
  /** Those of them (or all) that are the answer to something: not offered until the player has thought it over (see knots.ts). */
  knot?: string[] | true;
  /** ...or until this is so: what points to the answer has been seen or heard. `look`: how it looks is enough to go on. */
  clue?: Cond[] | 'look';
  /** A place to keep things in: PUT them IN it, TAKE them FROM it. One to a room. */
  store?: boolean;
  /** Set on the things the engine makes of what lies on the ground: how many there are. */
  pile?: number;
  /** Taken, it grows back after this many ticks: something that grows wild. */
  regrow?: number;
  /** Only there by night (or only by day): a flower that opens in the dark. */
  when?: 'day' | 'night';
  /** Only there while these hold: a hut that was built where there was none. */
  if?: Cond[];
}

export interface LookWhen {
  if: Cond[];
  look: string;
}

export interface ZoneDef {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface DoorDef {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  to: string;
  x: number;
  y: number;
  dir?: Dir;
  if?: Cond[];
  /** Said when the conditions fail. */
  locked?: string;
  /** The way out, back toward the sky: what "go out" takes, where a room has more than one door. */
  out?: boolean;
}

export interface NpcDef {
  char: string;
  x: number;
  y: number;
  dir?: Dir;
  /** Box to stroll around in: x0, y0, x1, y1. */
  wander?: [number, number, number, number];
  /** Where to stand to talk to them, if they are behind something (a counter): near enough there is near enough to them. */
  across?: [number, number];
  /** Sitting or kneeling where they are, facing `dir`, and staying so. */
  pose?: 'sit' | 'kneel';
  if?: Cond[];
}

export interface SpawnDef {
  id: string;
  kind: string;
  x: number;
  y: number;
  if?: Cond[];
  /** Ticks after its death before it is back. Never, if absent. */
  respawn?: number;
  /** How much tougher than usual: each level adds a quarter to its health and its blows. */
  level?: number;
  /** Under the ground: only where the country over it is at least this many levels hard, or (`upTo`) at most. */
  from?: number;
  upTo?: number;
  /** Only abroad after dark, or only by daylight. */
  when?: 'night' | 'day';
  /**
   * It holds its ground: it leaves its place only for someone who comes within this distance of
   * it, or once it has been struck, and goes no further from it than this until then.
   */
  post?: number;
  /**
   * It does not wait to be come near, but comes for anybody it sees, unless they are this level or
   * more: then it knows better, and keeps to its post. When fighting is gentle, it always does.
   */
  hunts?: number;
  /** A beast asleep at its post: it lies there, and does not turn to face anybody until it is roused. */
  lies?: true;
  /** Said under the picture when the player comes near it at its post: in place of its kind's own warning. */
  warn?: string;
  /** What LOOK says of it while it keeps to its post, in place of its kind's own words: of one, and of several (`%s`). */
  keeps?: [string, string];
  /** What LOOK says of it while it goes about its business and has not seen the player, in place of its kind's own words. */
  about?: [string, string];
  /**
   * Only here at these times of day, as fractions of the day from first light (0 to 1; it may
   * wrap past 1): an animal keeping its own hours. Coming and going while the player watches, it
   * walks in, or away, by the side `by`.
   */
  hours?: [number, number];
  by?: 'n' | 's' | 'e' | 'w';
  /** One of a herd that keeps two places: where it feeds by day, and where it lies up at night (the cell's id). */
  herd?: string;
}

export interface RoomDef {
  id: string;
  name: string;
  look: string;
  lookWhen?: LookWhen[];
  /** What is heard of it: under the ground, from next door as well (see LISTEN). */
  hums?: HumDef[];
  /** Sentences added to the end of what LOOK says, each while its conditions hold. */
  lookParts?: { if?: Cond[]; look: string }[];
  /** More that can be done here with something carried, offered when it is chosen in the bag. */
  itemActs?: { item: string; label: string; line: string; if?: Cond[] }[];
  scene: SceneDef;
  exits?: { n?: string; s?: string; e?: string; w?: string };
  doors?: DoorDef[];
  things?: ThingDef[];
  zones?: ZoneDef[];
  npcs?: NpcDef[];
  spawns?: SpawnDef[];
  rules?: Rule[];
  /** Said in place of a stock answer while its conditions hold (see Aside). */
  asides?: Aside[];
  /** What is worth waiting for here, while its conditions hold: the hour at which something shows itself. */
  waits?: { for: 'night' | 'day'; if?: Cond[] }[];
  /** Pitch black unless the player carries light. */
  dark?: boolean;
  /** Lit after all while these hold, dark or not: a fire burning in the room, say. */
  bright?: Cond[];
  /** Which tune plays here. */
  music?: string;
  /** No tune while these hold: the place is told in what can be heard in it. */
  tuneless?: Cond[];
  /** What can be heard here now and then, besides what everything here makes for itself (see heard.ts). */
  hears?: SoundDef[];
  /**
   * What to draw for this place on the map: wood, open, dead, mere, bell, water, village, farm,
   * camp, tower, stone, crag, shrine, steading, barrow, gate, oak, table (see `place` in src/inks.ts).
   */
  mark?: string;
  /** Nothing hunting the player follows them in here. */
  haven?: boolean;
  /**
   * Ground the dead will not come onto, while its conditions hold: they come to the edge of it and
   * no further, and strike at nobody standing in it. Measured as the fight measures, depth counting
   * double. `edge` is said the first time one of them is stopped there.
   */
  ward?: { x: number; y: number; r: number; if?: Cond[]; edge?: string };
  /** Snow hangs in the air here instead of falling, this many flakes of it, until the weather breaks (Content.calm). */
  /** What LOOK says of things far off on the skyline, to be left out when a fog or a storm hides them. */
  afar?: string;
  /** What LOOK says of prints crossing the place, to be left out while new snow has filled them. */
  printsSeen?: string;
  hung?: number;
  /**
   * Sides that are held: nobody leaves this way while anything hostile that belongs to the room
   * is still standing in it. Each is what is said to someone who tries.
   */
  holds?: { n?: string; s?: string; e?: string; w?: string };
  /**
   * What is said to someone who goes out by a held side while every one holding it is stilled
   * (a word that stops them where they are): they are gone by, and still hold it.
   */
  slips?: { n?: string; s?: string; e?: string; w?: string };
  /**
   * Held by what has to be on the spot to hold it: whoever gets to the way out with none of them in
   * reach (or none that is any use for the moment) is through, and told this. `holdHow`: how else it
   * might be done, said with `holds` the first time.
   */
  outrun?: { n?: string; s?: string; e?: string; w?: string };
  holdHow?: string;
  /**
   * Why there is no way out by a side that has none, as it is found out by walking at it: one line,
   * or the first of several whose conditions hold. Every outdoor place made by hand says why.
   */
  shut?: Partial<Record<'n' | 's' | 'e' | 'w', string | { if?: Cond[]; text: string }[]>>;
  /** Extra nouns only this room needs: canonical word to synonyms. */
  vocab?: Record<string, string[]>;
}

// ---------------------------------------------------------------------------------------------
// Everything else a game is made of

/**
 * What a character says: one line, or the first of several whose conditions hold. A `brief`
 * line is said in passing: no menu of things to ask follows it.
 */
export type Topic = string | { if?: Cond[]; say: string; do?: Effect[]; brief?: boolean }[];

export interface CharDef {
  id: string;
  name: string;
  nouns: string[];
  spec: CharSpec;
  /** What is different about how they are drawn while something holds: Marta without her muffler, once it has been unravelled. */
  specWhen?: { if: Cond[]; spec: Partial<CharSpec> }[];
  look: string;
  lookWhen?: LookWhen[];
  /** Said after it, while each holds: what can be seen of theirs. */
  lookParts?: { if?: Cond[]; look: string }[];
  talk: Topic;
  /** Answers to "ask <character> about <noun>", by canonical noun. */
  topics?: Record<string, Topic>;
  /** While the first of these holds (asleep, say), whatever they are asked gets that line instead. */
  busy?: { if: Cond[]; say: string }[];
  /** Said when asked about anything else. */
  shrug?: Topic;
  /**
   * What the conversation menu offers: a label and the command it stands for. With `prefill`, the
   * row does not send it: it puts it on the typing line, for the player to finish in their own words.
   */
  menu?: { label: string; say: string; if?: Cond[]; prefill?: true }[];
  /** Said by a seller when what is being bought would not fit in the pack. %s is the thing ("the iron sword"). */
  full?: string;
  /** What they do when a verb is done to them that nothing else answers (see Does). */
  does?: Does;
  /** What can be heard of them now and then, where they are: a smith at his anvil. */
  hears?: SoundDef[];
}

/**
 * Something heard now and then: which sound (see voices.ts), between how many ticks apart, how loud
 * (0.4 if absent), and how far off it is down to half that (90 if absent). In a room, where it
 * comes from, or everywhere.
 */
export interface SoundDef {
  s: string;
  every: [number, number];
  if?: Cond[];
  vol?: number;
  half?: number;
  x?: number;
  y?: number;
}

/** What can be heard in the country (see heard.ts). */
export interface SoundsDef {
  /** The kind of creature that howls at night. */
  howls: string;
  /** Things drawn that make a sound of their own, by type of prop. */
  props: Record<string, SoundDef>;
  /** What is heard now and then in any place under the ground. */
  under?: SoundDef[];
  /** What LISTEN says. `next.<kind>` is what is heard of a creature in the place next door, `here.<kind>` in this one. */
  words: Record<string, string>;
}

/** Where on the body a piece of gear is worn: the hands, the head, the neck (under any cloak), the feet, and under the feet. */
export type GearSlot = 'hands' | 'neck' | 'head' | 'feet' | 'under';
export type Kept = 'hands' | 'legs' | 'wind' | 'drifts';

export type Mod = 'dmg' | 'armor' | 'regen' | 'mana' | 'stamina' | 'words' | 'dead' | 'open' | 'breath' | 'parry';

export interface ItemDef {
  id: string;
  name: string;
  /** How many of it go to what one is said to weigh: things picked by the handful. */
  per?: number;
  /** What one of it is called, where its name is of a stuff that is not counted: a "bead of pine resin". */
  one?: string;
  nouns: string[];
  look: string;
  kind: 'misc' | 'weapon' | 'shield' | 'bow' | 'armor' | 'trinket' | 'wrap' | 'gear' | 'arrows' | 'potion' | 'tome' | 'key' | 'food';
  /** For gear: where on the body it is worn. One thing to each place. */
  slot?: GearSlot;
  /**
   * Worn, what it keeps from being lost: the strength of a blow in numb hands ('hands'), the stride of
   * cold legs ('legs'), half of the wind's bite ('wind'), a step in deep snow or a storm ('drifts').
   */
  keeps?: Kept[];
  /** Worn, this kind of foe (an enemy id, or * for any) sees the wearer only from half as far off. */
  passes?: string;
  /** For arrows readied for the bow, one spent for each shot at a foe: how much harder they strike, and whether they burn. */
  arrow?: { power: number; burns?: boolean };
  /** Worn, how much of the cold's bite it keeps off, in percent (see Content.cold). A wrap is worn over whatever else is. */
  warm?: number;
  /** Worn, how it changes the hero's look: armour first, then a wrap over it. */
  wear?: Partial<CharSpec>;
  /**
   * What a trinket does for its wearer, in percent: harder blows (dmg), blows turned (armor),
   * faster mana (mana) or breath (stamina), runewords sooner said again (words); or health
   * returned per hundred seconds (regen). Of a weapon in hand: what more it does to the dead (dead)
   * and to whatever is left open (open), and how much more or less breath a swing of it takes (breath).
   * Of a shield: how many ticks sooner than the blow it may go up and still turn it clean away (parry).
   */
  mods?: Partial<Record<Mod, number>>;
  /** Worn, there is light to see by in the dark, for as long as it is worn. */
  lights?: true;
  /** Damage for weapons; percent of harm turned aside for armour; for a shield, what it adds to a guard, in percent (15 if absent). */
  power?: number;
  /** What happens when it is used, drunk, read or eaten. */
  use?: Effect[];
  /** Used up by using it. */
  consumed?: boolean;
  /** There is no other, and no getting it back: what is asked before a button gives it up (see sure.ts). */
  dear?: string;
  /** What happens when somebody tries to put it on, for a thing that is not for wearing. */
  /** Not carried but following: drawn at the hero's heel, as this. */
  follows?: CharSpec;
  don?: Effect[];
  /** A ready-made command to offer (on touch screens) while this is carried and the conditions hold. */
  offer?: { label: string; say: string; if?: Cond[] };
  /** How heavy one is, against what a pack holds (Content.carry). Every item has one. */
  weight: number;
  /**
   * Never to be put down, stored or left behind: a thing a story needs. Such a thing weighs
   * nothing. A string is what is said when somebody tries.
   */
  keep?: boolean | string;
  /** Carrying it, a night can be slept through out in the country with no fire. */
  bed?: true;
  /** Carrying it lets the player carry this much more: a better pack, a frame to carry it on. */
  carry?: number;
  /** The name of more than one, where adding an s will not do. */
  plural?: string;
  /** A shorter name for a row of the bag, where the whole one will not fit. */
  short?: string;
  /** Which small picture stands for it lying on the ground, if not the one its kind suggests. */
  icon?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  nouns: string[];
  /** What comes of speaking to it, for the few that are worth speaking to. */
  hail?: Topic;
  /** And to being spoken to again, by turns: nobody says the same thing twice running. */
  hailMore?: string[];
  /** What it would leave the ground it keeps for (see leave.ts): silver, or meat to follow. */
  leaves?: 'silver' | 'meat';
  /** It goes by its ears, and after whatever they tell it (sense.ts). */
  ear?: true;
  /** The commoner kind it is one of, for whatever is asked of that by name: the skins it takes for its own, what is said by it and to it. */
  kin?: string;
  /** Though it is no wolf, it goes round behind while another holds the player's eye. */
  circles?: true;
  /** How it carries itself in a fight (FightDef.tempers), if not as its kind does. */
  temper?: string;
  /** Its nerve never goes: it fights to the end, whatever is done. */
  firm?: true;
  /** What comes of its being brought this low (a part of its health), each once in a fight, the highest first, and what is different to look at in it after. What it calls up is as tough as it is. */
  phases?: { at: number; do: Effect[]; spec?: Partial<CharSpec> }[];
  /** Its nerve gone, it neither runs nor fights: it stands off, and waits to see what the player is. */
  cows?: true;
  /** What comes of throwing meat to it, for one that stops for that even when it has come at somebody: it is done with the player. */
  fed?: Effect[];
  /**
   * At its post it sits, until it is roused, while these hold (always, for none).
   */
  sits?: Cond[];
  /**
   * While these hold (it has been talked with, say) it lets the player come and go on its ground, and
   * strikes only if it, or one of those with it, is struck.
   */
  truce?: Cond[];
  /** What LOOK says of it then, one of them or `%s`, several, in place of its keeping its ground. */
  rests?: [string, string];
  /** What it says when asked about one thing or another, keyed by noun, as people's topics are. Anything else gets the hail. */
  topics?: Record<string, Topic>;
  /** For one worth speaking to: what they do when a verb is done to them that nothing else answers (see Does). */
  does?: Does;
  /**
   * Said under the picture when it first takes notice of the player, so that no fight starts
   * without words. Without it, a plain line says that it has seen them.
   */
  notice?: string;
  /** Said under the picture when it is holding a post and the player comes near it: a warning, before it fights. */
  warn?: string;
  /** Said now and then when one of its blows lands, so that whoever is hurt knows what by. */
  strikes?: string;
  /** Said under the picture when it goes down, as a blow is felt: "The wolf goes down." if absent. */
  fell?: string;
  /** What LOOK says of one going about its own business, not yet having seen anybody; and of several, with %s for how many ("Two wolves"). */
  about?: [string, string];
  /** The same, of one met under a roof or under the ground, where nobody can be told to be walking north through the snow. */
  under?: [string, string];
  /** Other ways of telling the same creature (`look`, and `about` if given): one of them, or the first, by place. */
  also?: { look: string; about?: [string, string] }[];
  /** How it is told of in place of that once something is so: that it has been met before. */
  aboutWhen?: { if: Cond[]; about: [string, string] }[];
  /** What LOOK says of one keeping its post, and of several (a spawn's own `keeps` comes first). */
  keeps?: [string, string];
  /** What is different about how it is drawn while something holds: a hare's brown coat, once the snow is going. */
  specWhen?: { if: Cond[]; spec: Partial<CharSpec> }[];
  /** ...or while something holds. */
  lookWhen?: LookWhen[];
  /** How it looks once it is dead and still lying there. */
  dead?: string;
  spec: CharSpec;
  look: string;
  hp: number;
  dmg: number;
  speed: number;
  /** How fast it comes on at somebody it has seen and is not yet close to, if faster than it fights. */
  run?: number;
  /** How it behaves. Prey is not hostile: it grazes, and runs from anyone who comes near. */
  ai: 'wolf' | 'melee' | 'archer' | 'wight' | 'boss' | 'prey';
  /** How far its blows carry, if not the usual for its kind. Big things reach further. */
  reach?: number;
  /** For something really big: how far out from the middle of it its hide is, for a blade or an arrow. */
  girth?: number;
  /** How much of an arrow gets through the hide of it, if not all; and what is said when an arrow, or a bolt of somebody's
   *  magic, comes from somebody too new to it to drive it in. */
  scales?: number;
  glances?: [arrow: string, bolt: string];
  /** A beast that is no more afraid of fire than of anything else. */
  fearless?: boolean;
  /** It has a fire in it, that ice does not agree with. */
  hot?: true;
  /** One of the walking dead: there is a word that such things cannot abide. */
  undead?: boolean;
  /** What it hurls at anyone who keeps their distance, if anything. */
  throws?: 'arrow' | 'frost' | 'flame';
  /** The death message when it finishes the player. */
  kills: string;
  /** Effects run when it dies. */
  death?: Effect[];
  /** Met nowhere but where it is put: LOOK does not measure it against others of its kind. */
  alone?: boolean;
  /**
   * Going somewhere: until it is after anybody it walks slowly north, and out in the generated
   * country it walks on out of the picture. (Whatever keeps a post, or is met nowhere else, stays.)
   */
  drift?: boolean;
  /** An animal that lives its own life out in the wild and never fights (see wildlife.ts). */
  habit?: HabitDef;
}

/** How an animal that is nobody's foe goes about its life, and what is said of it doing so. */
export interface HabitDef {
  /** How near it lets anybody come before it is off. */
  shy: number;
  /** It flies: when it goes, it goes up and away. */
  flies?: boolean;
  /** What it hunts, where both are about. */
  hunts?: string;
  /** Whatever it is, one of the rest of a flock: when one goes, they all go. */
  flock?: boolean;
  /** What ISKA leaves to be taken up in the hand, held still: the item. */
  caught?: string;
  /** What LOOK says of it at each of its doings, of one and of several (%s): by doing ('graze', 'sit', 'bed', 'hunt', 'fly', ...). */
  /** What LOOK says of it at each thing it does, of one and of several; or several such pairs, one chosen for each place. */
  doing: Record<string, [string, string] | [string, string][]>;
}

export interface SpellDef {
  /** Also the noun typed after "cast". */
  id: string;
  name: string;
  cost: number;
  kind: 'bolt' | 'heal' | 'light' | 'ward';
  /** Damage, healing, or duration in ticks. */
  power: number;
  shot?: 'flame' | 'frost';
}

/** What spells do to things and to the weather (engine/spellwork.ts), in the game's words. */
export interface SpellworkDef {
  /** Every use there is to be found, as "flame.thaw": what it does, for the list of what has been found, and what is said as it is done. */
  uses: Record<string, { does: string; say?: string; label?: string }>;
  words: Record<string, string>;
}

export interface WordDef {
  /** "word:" plus the verb. */
  id: string;
  /** The vocabulary verb that speaks it. */
  verb: string;
  /** What speaking it does. Smite strikes the dead and brings light. */
  kind: 'push' | 'freeze' | 'reveal' | 'smite';
  /** Ticks before it can be spoken again. */
  cooldown: number;
  /** What is seen when it is said where nothing answers it: no rule of the room's, and nothing hostile about. */
  bare?: string;
  /** Said in passing when it is spoken with something hostile about. */
  struck?: string;
}

/** One thing a foe does in a fight: how it shows, what it does if it is not answered, and what answers it. */
export interface MoveDef {
  id: string;
  /** What its body is doing as it begins, for the player to read: one of these. */
  sign: string[];
  /** What meets it: a raised guard, stepping aside, or only standing still. */
  answer: 'guard' | 'aside' | 'stand';
  /** Ticks it takes to come, in plain sight. */
  wind: number;
  /** Of the foe's own strength. */
  dmg: number;
  /** It goes through a guard. */
  breaks?: true;
  /** A blow struck at it as it winds up does not stop it. */
  through?: true;
  /** All show: nothing is struck. Run from it, and the next is meant. */
  bluff?: true;
  /** It throws itself this far, in a straight line at where the player stood. */
  dash?: number;
  /** Begun from this far off (and no further than `to`), and not from close to. */
  from?: number;
  to?: number;
  /** What it does before anything else. */
  first?: true;
  /** Done only while it has more than this part of its health left, or (`under`) no more than that. */
  over?: number;
  under?: number;
  /** Until it is over, blades and arrows are turned: whoever strikes at it then is struck back at. What is said of that. */
  turns?: string;
  /** Cold it puts into whoever it takes hold of. */
  chill?: number;
  /** Whoever it lands on is thrown some way off by it. */
  toss?: true;
  /** It goes on for this many ticks once it has come, all the way out to `to`, and has whoever is in front of it for any of them (a dragon's fire, say). */
  hold?: number;
  /** Gathering itself, it gives ground, so as to have whoever it is for out in front of it; and whoever is nearer than `gap` by the time it comes is in under it, and is missed. */
  back?: true;
  gap?: number;
  /** Which of its own ways of striking it is drawn doing, for something with more than one (dragon.ts). */
  pose?: number;
  /** What it sounds like. */
  sound?: string;
  /** Said by whoever it lands on, in place of what is said of anything else it does. */
  hits?: string;
  /** Ticks it is left open by its missing (or, for a show, by being stood up to). */
  open: number;
  /** How often, against its others. */
  odds: number;
  /** Said when it comes to nothing, and what is learned by meeting it wrongly. */
  miss: string;
  taught?: string;
}

/** How a kind of foe carries itself: what it does, how much it will stand, and what it does when it will stand no more. */
export interface TemperDef {
  /** How much it takes to make it think better of the fight; absent, nothing will. */
  nerve?: number;
  breaks: 'runs' | 'yields' | 'never';
  moves: MoveDef[];
  /** How often it follows one blow, answered, with another. */
  again?: number;
  /** It minds being shouted at. */
  noise?: true;
  /** It says what it wants before it takes it. */
  demands?: true;
}

export interface FightDef {
  tempers: Record<string, TemperDef>;
  /** What the hero can learn of all that. */
  moves?: MovesDef;
  words: {
    waits: string; how: string; yours: string; quiet: string; noRoom: string; turned: string; roused: Record<string, string>; short: string; slips: string; stands: string; backs: string; letGo: string;
    crash: string; crashUnder: string; slid: string; slidMan: string; open: string; again: string; between: string; bolts: { beast: string; man: string };
    yields: string; yieldsBow: string; given: string[]; gone: string; never: string; cowed: string; demand: string[]; demandKnown: string; demandSpared: string; demandNamed: string;
    gives: { all: string; none: string }; shout: string; shoutTwice: string; shoutMan: string; shoutDead: string;
    torch: string; torchDead: string; torchNone: string; torchOut: string;
    meat: { one: string; done: string; none: string; man: string }; cover: string; stopped: { yours: string; theirs: string }; coverNone: string; dazzle: string; slick: string; ice: { none: string; hot: string; cold: string };
    pack: string; packNone: string; packUp: string; packPart: string; packFull: string; packOn: string; packThere: string; spared: string[]; purse: string; purseNone: string; struck: string; handsUp: string;
    look: { yields: string; bolts: string; cowed: string }; aside: string; passDriven: { wolf: string; man: string };
  };
}

/** One of a foe's ways of striking that the hero can learn (farmoves.ts, game/data/moves.ts). */
export interface HeroMove {
  id: string;
  name: string;
  /** What its button says, and what else is taken for it. */
  line: string;
  said: string;
  /** Breath it takes; whether it wants a blade in hand, or a shield; how far off somebody can be: any further, and they are run up to first. */
  cost: number;
  blade?: true;
  shield?: true;
  near: number;
  /** The foes' own moves (MoveDef ids) that teach it, by being met rightly. */
  of: string[];
  /** Said once it has been seen all but often enough, and when it is learned; and what it does. */
  seen: string;
  got: string;
  text: string;
}
export interface MovesDef {
  /** How often one has to be met before it is known, and how many of them have a button at once. */
  times: number;
  shown: number;
  list: HeroMove[];
  words: Record<'head' | 'none' | 'part' | 'half' | 'learned' | 'how' | 'breath' | 'far' | 'nobody' | 'blade' | 'shield' | 'untaught' | 'more' | 'pick' | 'short' | 'stale' | 'back' | 'split' | 'missed' | 'halts' | 'eyes' | 'noEyes' | 'great' | 'roars' | 'roarOld' | 'roarDead' | 'ready' | 'grown', string> & { nth: string[] };
}

export interface PerkDef {
  id: string;
  skill: string;
  /** The skill level at which it is earned. */
  lv: number;
  name: string;
  text: string;
  /** What is said the first time it makes a difference. */
  first?: string;
}

export interface QuestDef {
  id: string;
  name: string;
  /** Journal text per stage number. {flag.name} is filled in with that flag's value. */
  stages: Record<number, string>;
  done: number;
  /** Work that comes round again and is never finished for good. */
  repeats?: boolean;
  /** One of the game's main stories, in the order they are told (said with a player's feedback). */
  main?: boolean;
  /**
   * How it is told of before it is taken up: who has it to ask, known of once the player has been
   * where they are (or from the start, `unmet`), and while the conditions hold.
   */
  lead?: { who: string; text: string; if?: Cond[]; unmet?: boolean };
  /** Where each stage of it goes on: a room, `who:` somebody, or a flag that holds the room; the first whose conditions hold. */
  at?: Record<number, { if?: Cond[]; to: string }[]>;
  /** What it is called while something else is so, where its own name would no longer be true. */
  names?: { if: Cond[]; name: string }[];
  /** What a stage of it says while something else is so, instead of its own text. */
  now?: { stage: number; if: Cond[]; text: string }[];
}

/** What being known does for the hero, besides making them a little stronger. */
export type Regard = 'shout' | 'guest' | 'price' | 'half' | 'nerve' | 'help' | 'settle';
export interface RenownDef { at: number; title: string; gives?: Regard; does?: string }

/** Something worth having done, for its own sake: not told of beforehand, and counted toward renown. */
export interface FeatDef {
  id: string;
  name: string;
  /** What is said of it once it is done. */
  did: string;
  points: number;
  if?: Cond[];
  /** So many of something: a flag's number, the flags under a prefix, or runewords, perks or stories finished. */
  count?: { n: number; flag?: string; under?: string; of?: 'words' | 'perks' | 'quests' };
  /** What a child has made of it, shouted across the square. */
  shout?: string;
  /** No longer to be earned; whoever has it already keeps it. */
  old?: true;
}

/** What the player had seen of each thing when they last looked at it (see goals.ts). */
/** Something a neighbour is in want of that the player has heard of or taken on: listed with the quests until it is seen to. */
export interface Chore {
  id: string;
  name: string;
  text: string;
  /** Where it goes on, by the place's id. */
  at?: string;
}

export interface Looked {
  quests?: string[];
  feats?: string[];
  bag?: string[];
  map?: string[];
  character?: string[];
}

export interface VocabDef {
  verbs: Record<string, string[]>;
  nouns: Record<string, string[]>;
  /** Words dropped before parsing. */
  ignore: string[];
}

/** Wording for one kind of generated country. */
export interface BiomeText {
  first: string[];
  second: string[];
  look: string[];
  /** Others, that open the description only out past the first march. */
  lookFar?: string[];
  /** How its snow, sky and trees look, where they differ from the wild's. */
  snow?: string[];
  sky?: string[];
  trees?: string[];
}

/** What a prop is, without where: the country decides the where. */
export type PropKind = Omit<PropDef, 'x' | 'y'>;

/**
 * Something written by hand that stands once in the generated country: in the nearest cell to
 * home of a kind that suits it, far enough out, that nothing else has taken. Its rules are a
 * room's rules; the thing it is about is named by the sight's own id.
 */
export interface SightDef {
  id: string;
  /** The name the place goes by, on the map and under the picture. */
  name: string;
  /** Kinds of country it may stand in. */
  biomes: string[];
  /** At least this far beyond the valley: 1 is the first ring of country outside it, 0 the valley itself. */
  minDepth?: number;
  /** Only in country lying mostly this way from home. */
  side?: 'n' | 's' | 'e' | 'w';
  /** A sentence for the place's description, so that it is noticed. */
  seen: string;
  /** No path is drawn through it: what is written there says nobody comes this way. */
  untrodden?: boolean;
  /** What is drawn there; and other things drawn only while their conditions hold. */
  prop?: PropKind;
  when?: { if: Cond[]; prop: PropKind }[];
  /** The thing itself: what it is called, how it looks, what might be tried with it. */
  thing: Omit<ThingDef, 'id' | 'x' | 'y'>;
  /** Rules for this one place. A spawn's x and y are counted from where the thing stands. */
  rules?: Rule[];
  /** Who is there, in place of whatever would live in such country: x and y counted from where the thing stands. */
  life?: SpawnDef[];
}

/** A line that may be told in more than one way: one is taken by place. */
export type Told = string | string[];

/**
 * What those who hold a pass for a toll take to let anybody by. `on` is what pays it (asked once,
 * paid the second time); `offer` the way it is offered among what can be done; `keeper` the kind
 * of whoever asks for it. In what is said, %n is the silver the player has, %t what would be taken
 * ("12 silver and 2 wolf pelts"), and %g what else the player carries that they do not want.
 */
export interface TollDef {
  on: string[]; offer: string; keeper?: string;
  /** The silver asked: all of it, if not given. Somebody with less has nothing to pay with. */
  price?: number;
  /** What else they take out of a pack, every one carried, as well as the silver: or, with `instead`, in place of it. */
  goods?: string[];
  instead?: true;
  /** Said the first time, and once paid; with `goods` taken, `askGoods` and `paidGoods` instead. */
  ask: string; paid: string; askGoods?: string; paidGoods?: string;
  /** Said to an offer of less than all of it (%o the offer, %n what there is), at a pass that was not made by hand. */
  short?: string;
  /** Said to somebody with nothing they would take: `brokeHas` where the pack has something in it (%g). */
  broke: string; brokeHas?: string;
  /** Done then, after it is said: whatever else they will settle for. */
  brokeDo?: Effect[];
  /** What they say to anything else put to them, in order, before they ask for the toll again; `free` lets the asker through for nothing. */
  answers?: { on: string[]; if?: Cond[]; say: string; free?: true; do?: Effect[] }[];
}

/**
 * A pass through the wall of a march, made by hand: a place of its own, whoever holds it and
 * why, what can be seen there, and a way past that comes out of all that. Whatever it leaves out
 * is as its hold has it. `%s` in a line is the way through (south, north...).
 */
export interface CrossingDef {
  /** Its name, on the map and under the picture, in place of a made one. */
  name: string;
  /** Which of the holds stands in it (its id), in place of the one its position gives. */
  hold?: string;
  /** What stands in it, in place of the hold's band for this march; and where, if not across the gap. */
  life?: string[];
  at?: [number, number][];
  /** How its description opens, in place of a pass's usual words. */
  opening: string;
  look?: string;
  /** Once whoever held it is beaten. */
  beaten?: string;
  /** Once they have let the player by (see the `letBy` behaviour), and so are gone, or keep to one side. */
  let?: string;
  /** Once those who let the player by have gone from it for good. */
  left?: { if: Cond[]; look: string };
  held?: string;
  slip?: string;
  open?: string;
  far?: string;
  mark?: 'fire' | 'bones' | 'none';
  /** Nothing growing in it: no trees are drawn. */
  bare?: true;
  /** Beasts that hold it lie across it, until they are roused. */
  lies?: true;
  /**
   * Whoever is there keeps its own ground beside the way rather than standing across it: the way
   * is open, round them, as anywhere else in the wild. `warn` is said once, when they are come near.
   */
  kept?: { warn: string; keeps: [string, string]; post?: number };
  /** For a hold that takes a toll: what is different about it here. `false`: no toll is asked. */
  toll?: false | Partial<TollDef>;
  /** Said under the picture when whoever holds it sees the player coming; and what LOOK says of them, one and several (`%s`). */
  warn?: string;
  keeps?: [string, string];
  /** Drawn there; and drawn only while their conditions hold. */
  props?: PropDef[];
  when?: { if: Cond[]; props: PropDef[] }[];
  things?: ThingDef[];
  /** Its own rules, before any the pass would have. */
  rules?: Rule[];
  /** Said there in place of a stock answer (see Aside). */
  asides?: Aside[];
  /** People there; most only once they have let the player by. */
  npcs?: NpcDef[];
  /** What becomes of whoever holds it once something has happened in the world (see HoldDef thaw), in place of what becomes of the rest of their kind; `false`: nothing. */
  thaw?: false | StoodDown;
}

/**
 * Whoever holds a pass gives it up, once these conditions hold: they are gone from it when the
 * player next comes there, or stand aside (`let`), and this is what is told, once.
 */
export interface StoodDown {
  if: Cond[];
  let?: boolean;
  say: string | string[];
  do?: Effect[];
}

/**
 * Something that may be met many times out in the generated country: a small problem made of the
 * world's own rules (ice melts, what is struck by VETH is thrown, the cold holds what ISKA holds),
 * which can be solved more than one way. Placed by chance in cells of a kind that suits it, never
 * where a sight stands, at most one to a cell. Its rules are a room's rules, with words filled in:
 *
 * - `{here}` is the cell's id, so that each place keeps its own flags (`{here}.open`);
 * - `{purse}` is the silver it holds where it stands, which grows with distance from home, and
 *   `{half}` half of it; in its rules' effects, `{ gold: 1 }` gives the whole purse and
 *   `{ gold: 0.5 }` half of it;
 * - `{trinket}` is one of the trinkets the country holds, and `{trinketName}` what it is called;
 * - any other `{key}` is filled from one of `variants`, the same one throughout a place, and never
 *   the same one in two places (see glimpse.ts): once each has been met, from `spare`;
 * - what is in it, where that differs, is given by `{ run: 'spoils', arg: '{take}' }`: "silver*14 ore*2".
 *
 * The thing it is about is named by the find's own id.
 */
export interface FindDef {
  id: string;
  /** Kinds of country it may stand in. */
  biomes: string[];
  /** At least this far beyond the valley. */
  minDepth?: number;
  /** The chance of it in a cell of a kind that suits it. */
  odds: number;
  /**
   * Where it stands: on a free spot in the foreground (the default), out on the ice of a mere
   * (`ice`), or at the foot of a tree of its own, drawn as its prop, near the back (`tree`).
   */
  at?: 'spot' | 'ice' | 'tree';
  /** A sentence for the place's description, so that it is noticed; and others used instead while their conditions hold, the first that fits. */
  seen: Told;
  seenWhen?: { if: Cond[]; seen: string }[];
  prop?: PropKind;
  when?: { if: Cond[]; prop: PropKind }[];
  thing: Omit<ThingDef, 'id' | 'x' | 'y'>;
  rules: Rule[];
  /** The silver in it near home: the purse grows by a third of this for every ring further out. */
  purse?: number;
  variants?: Record<string, string>[];
  /** What fills in the same words once every one of `variants` has been told of somewhere else. */
  spare?: Record<string, string>;
  /** Different things the same pattern turns out to be then, one to a place, over `spare`. */
  spares?: Record<string, string>[];
}

type FarLook = NonNullable<RegionDef['look']>;
/** A kind of house that stands in a far country: what there is to be seen of it with nobody in it, and, once it is the player's, with a fire and without; and what its walls are from inside, if they are its own. */
export interface FarHouse { form: string; empty: string; lit: string; cold: string; walls?: { look: string } }
/** What past the first wall is one country's and no other's, by its look: fetched with what is under the ground. */
export interface FartherDef {
  /** What is put by there, in a chest or anything else; and what is in whatever somebody set down at the end of their trail (`fled`). No two are had in a playthrough. */
  goods: Record<FarLook | 'fled', { give: [string, number][]; say: string }[]>;
  /** How each kind of find that holds something looks there, by its id. */
  boxes: Record<string, Record<FarLook, string[]> & { fled?: string[] }>;
  /** What a great landmark that is searched may give instead of what it says, one of these to each, by its kind. */
  greats: Record<string, [string, number][][]>;
  /** What was left behind in an empty house: for LOOK, how it is drawn, and as a thing to look at and to take. */
  huts: Record<FarLook, { look: string; props: PropDef[]; nouns: string[]; x: number; y: number; thing: string; give: [string, number][]; took: string }[]>;
  /** How the inside of a house is finished there, till it is done up some other way: which of its `floor` and `walls` it is. */
  dress: Record<FarLook, { of: 'floor' | 'walls'; layer: string; ramp?: RampName; look: string }>;
  /** What houses are there, one or another of these to each (farhuts.ts draws them, by `form`). */
  houses?: Record<FarLook, FarHouse[]>;
  /** What is called out by whoever keeps a house, a ruin or a camp. */
  keep: { roof: string[]; ruin: string[]; camp: string[] };
}

/**
 * A way down under the ground, met now and then out in the country: a barrow, a mine, a cellar.
 * Its way in stands in one cell, placed as a find is and written as one (the `way`), and is found
 * and opened by the player; below it is a short run of rooms, one after another, each chosen from
 * the `steps` in order (a step with `chance` is sometimes left out). Words are filled in throughout
 * as a find's are, the same everywhere in one vault:
 *
 * - `{here}` is the vault's id (`vault_X_Y`), so that it keeps its own flags (`{here}.open`), and
 *   `{room}` the id of the room a piece stands in, `{next}` the one under it and `{prev}` the one
 *   over it; `{rooms}` how many rooms there are, as a word;
 * - `{purse}` is the silver at the bottom, which grows with distance from home, and `{half}` half
 *   of it; in what rules do, `{ gold: 1 }` gives the whole purse and `{ gold: 0.25 }` a quarter, which
 *   `{p25}` names in words (any number of parts in a hundred);
 * - `{trinket}` and `{trinketName}`, as for a find; `{level}` how much tougher than usual what
 *   lives here is;
 * - any other `{key}` from one of `variants`, or from `spare`, as for a find.
 *
 * Every room is drawn in the same frame: the floor line at 98, the way back up in the back wall on
 * the left, at 44, and the way on down in the back wall on the right, at 276; whoever comes down
 * stands by the first, and whoever comes back up by the second.
 */
export interface VaultDef {
  id: string;
  /** Kinds of country its way in may stand in. */
  biomes: string[];
  /** At least this far beyond the valley. */
  minDepth?: number;
  /** The chance of one in a cell of a kind that suits it. */
  odds: number;
  /** What the map draws for the place its way in stands in. */
  mark?: string;
  /** Its name: one of `first` and one of `second`, as a place's is. */
  first: string[];
  second: string[];
  music?: string;
  purse: number;
  variants?: Record<string, string>[];
  /** What fills in the same words once every one of `variants` has been told of somewhere else. */
  spare?: Record<string, string>;
  /** With no way in of its own: the one under the towers of the far country that looks like this (CountryDef.look), past the first wall. */
  land?: string;
  /**
   * The way in, out in the wild: where it stands (at the back of the picture, or on a free spot in
   * the foreground), and the door down, open while `open` holds, as a box about where it stands.
   * A vault with none lies under every ruined tower, below the one room the towers all have.
   */
  way?: Omit<FindDef, 'id' | 'biomes' | 'minDepth' | 'odds' | 'at' | 'purse' | 'variants' | 'spare'> & {
    at: 'back' | 'spot';
    /** How far it reaches to either side of where it stands, so that nothing else is put on it. */
    r: number;
    open: Cond[];
    door: [number, number, number, number];
  };
  /** The rooms, from the top down, by their names in `below`. One `with` another is there only where that one is. */
  steps: { chance?: number; pieces: string[]; with?: string }[];
  /**
   * More rooms, one of each `pieces`, let in between those of `steps`: straight before the first room
   * named in `before`, or before the last. They are numbered after all the others, and chosen by dice of their own.
   */
  between?: { pieces: string[]; before?: string[] }[];
  /** The room, if the vault has it, with a second way out into the open air: where on its back wall, what has to hold for that to be open, and how it looks from outside. */
  outlet?: { piece: string; x: number; open: Cond[]; prop: PropKind; look: string };
  /** What is down there. Fetched after the rest of the game, so not there at first (see `lacksUnder` in vaults.ts). */
  below?: VaultBelow;
}

/** The inside of a vault: its rooms, and what every one of them has. */
export interface VaultBelow {
  rooms: Record<string, VaultPiece>;
  /** What is drawn at either end of every room: the way back up, and the way on down. */
  ends: { up: PropKind; down: PropKind };
  /**
   * What a room of it may be dressed with, a few to a room, by the room's own dice, so that no two
   * rooms look alike: `at` 'wall' (stood against the back wall), 'roof' (hung from it) or 'floor';
   * `w` how far it reaches either side. Each is placed clear of everything the room has.
   */
  dress?: { prop: Omit<PropDef, 'x' | 'y'>; at: 'wall' | 'roof' | 'floor'; w: number }[];
  /** Layers laid over every room's own (veins in a mine's rock). Every layer down there takes the vault's seed. */
  over?: LayerDef[];
  /** Rules tried in every room of it, after the room's own. */
  rules?: Rule[];
}

/** One room under the ground. Its picture is drawn in the vault's frame (see VaultDef). */
export interface VaultPiece {
  id: string;
  look: string;
  lookWhen?: LookWhen[];
  layers: LayerDef[];
  props: PropDef[];
  when?: { if: Cond[]; props?: PropDef[]; lights?: LightDef[]; layers?: LayerDef[] }[];
  lights?: LightDef[];
  /** Lit while these hold, without the player's light (see RoomDef). */
  bright?: Cond[];
  things?: ThingDef[];
  zones?: ZoneDef[];
  spawns?: SpawnDef[];
  rules?: Rule[];
  /** The way on down is shut until these hold; `locked` is said to anybody who tries it before. */
  on?: { if: Cond[]; locked: string };
  /** Drawn in place of the vault's own way back up, and way on down. */
  up?: PropKind;
  down?: PropKind;
  hums?: HumDef[];
  /** Nothing drips here, though it does in the rooms about it. */
  dry?: true;
}

/** What can be heard of a room under the ground, in it and through the doors either side: the first that holds. */
export interface HumDef {
  if?: Cond[];
  say: string;
  /** Water running, this loud (0 to 1): heard in the room as long as it runs. */
  water?: number;
}

/**
 * Trails: prints across the snow that run over several screens to an end worth finding. Each
 * comes to the ground some creature keeps (a kill, a den, a camp), or to one of the finds, left
 * by whoever made them. See src/engine/trails.ts.
 */
export interface TrailsDef {
  /** Out of 1, how often a place beasts keep, a place people keep, and a find, has a trail coming to it. */
  odds: { beasts: number; folk: number; fled: number };
  /** The most screens a trail crosses, counting the one it ends in. */
  most: number;
  /** The words for each: 'wolf', 'bear' and 'band' for creatures, and a find's id for the people who fled. */
  kinds: Record<string, TrailWords>;
}

/**
 * The words for one kind of trail. Filled in where it is: {way} is the way the prints go, {from}
 * the way they come from, {count} and {Count} how many made them (as a word), {goal} the id of the place it
 * comes to.
 */
export interface TrailWords {
  /** How they are drawn: one `prints` layer for each kind named, side by side. */
  prints: string[];
  /** A sentence for the place's description, where the prints cross it. */
  seen: Told;
  /** What LOOK makes of them: one for each screen along the way, the first where they begin. */
  read: string[];
  /** How old they are, while whatever made them is still about, and once nothing is. Absent: `old` always. */
  fresh?: string;
  /** One of these, by place. */
  old: string | string[];
  /** Added on the screen next to the end. */
  near?: string;
  /** Added where beasts of another kind have gone along with whatever made them (wolves with a bear). */
  company?: string;
  /** Where they begin: one of these, by place. */
  start?: string | string[];
  /** At the end: a sentence for the place's description, and what is made of them there. */
  endSeen: Told;
  end: string;
  /** At the end, where what they lead to could not be put down: they give out. */
  lost?: string;
  /** Said as they are followed, and followed back. */
  follow: string;
  back: string;
  /** Said at the end, for somebody who tries to follow them further. */
  further?: string;
  /** What ORUN shows of them, along the way. */
  orun?: string;
  /** Other things to type about them, along the way, and what is said. */
  more?: { on: string[]; say: string }[];
}

export interface RegionDef {
  /** What it is called, lettered across the map. */
  name: string;
  /** How it is drawn (land.ts, vista.ts): tall timber, broken water, bare fell, or black ground. */
  look: 'tall' | 'broken' | 'bare' | 'black';
  /** What its land runs to, as weights: any of pines, open, mere, crags and deadwood. */
  odds: Record<string, number>;
  /** What may lie underfoot, by kind of place, where that is not what it would be anywhere (LandDef.ground). */
  ground?: Record<string, string[]>;
  /** What the first of it to be come to says of it. */
  into: string;
  /** Which landmarks stand in it, turn and turn about. */
  greats: string[];
  /** How a place in it opens its description, by kind of place, where the lines for any country will not do (FrontierDef.text). */
  opens?: Record<string, string[]>;
  /** What its places are called, by kind of place, put together as any country's are (a first word and a second). */
  names?: Record<string, { first: string[]; second: string[] }>;
  /** How hard the cold bites here, against anywhere else. */
  bite?: number;
  /** What its own weather makes of the country's: for each kind, what it may come out as instead, and how often, out of a hundred. */
  sky?: Partial<Record<SkyKind, [SkyKind, number]>>;
  /** The animals nowhere else has, over and above the common ones; and what goes in herds here, if it is not the deer. */
  live?: WildlifeDef['live'];
  herd?: { kind: string; feed: string[]; shelter: string[]; odds: number; n: [number, number] };
}

/** One kind of great landmark: something as big as the picture will take, to be seen from a long way off and worth reaching. */
export interface GreatDef {
  /** What each of its kind is called, in turn. */
  names: string[];
  /** And of those past the last of the four countries. */
  afar: string[];
  /** The kind of country it makes of the place it stands in. */
  kind: string;
  nouns: string[];
  /** How the place opens its description, and what LOOK says of the thing itself. */
  opens: string;
  look: string;
  /** What can be made out from a long way off: "a tree that stands up out of the wood like a mast". */
  far: string;
  try: string[];
  /** Somebody has it: who, by how far out it is; what the one who speaks for them calls; and how it looks with them gone. */
  held?: { bands: string[][]; warn: string; left: string };
  /** What is drawn for it, if not what it is called; what kind of holders it has, if not people who live there; and how some of its kind differ in any of this, by name. */
  shape?: string;
  keepers?: Keepers;
  forms?: Record<string, Partial<GreatDef>>;
  /** How near to it is as good as being by a fire. */
  hot?: number;
  use: GreatUse;
  /** What else may be said to it by somebody typing, and what comes of that. */
  more?: { on: string; say: string }[];
}

/** Who has a fort, if nobody living does: its old garrison, still at it; or something with a den in it. */
export type Keepers = 'dead' | 'beasts';

/** Where a stock line is said, if not out in the snow: where the rock is burning, under the ground, or only under a roof. */
export type Fit = 'hot' | 'under' | 'inside';

/** What there is to be had by going up to a landmark (greatuse.ts). */
export interface GreatUse {
  /** Every way of asking for it, as a pattern; how near it has to be done from; and how long it takes. */
  on: string;
  d?: number;
  time?: number;
  say: string;
  /** What is said of it when there is nothing more to be had, for now or for good. */
  after?: string;
  /** How long until there is something to be had again. Without it, once is all. */
  every?: number;
  /** From the top of it the country is seen for so many cells round, and the other landmarks well past that. */
  view?: number;
  /** Things to be had, and silver, which is more the further out it is; and of these, the first that is not carried already. */
  gives?: [item: string, n: number][];
  silver?: number;
  kit?: string[];
  /** Health and mana made whole; warmth put back; and one of the hero's boons (a flag, for so many ticks). */
  mends?: true;
  warms?: number;
  boon?: [flag: string, ticks: number];
  note?: string;
}

/** One piece of an outpost, which is put up in whatever order the player likes. */
export interface OutpostPiece {
  id: 'hall' | 'wall' | 'tower' | 'stall' | 'work';
  label: string;
  /** "the house"; and every other way of asking for it, as part of a pattern. */
  named: string;
  on: string;
  of: Record<string, number>;
  silver?: number;
  /** Ticks of work, once everything for it is there. */
  long: number;
  why: string;
  done: string;
  note?: string;
  look: string;
  /** What is to be had of it, every so often, by whoever asks. */
  use?: { on: string; try: string; every: number; time: number; say: string; after: string; gives?: [item: string, n: number]; mends?: true; warms?: number; boon?: [flag: string, ticks: number]; note?: string };
}

/** The jobs that are come upon in the far country (jobs.ts), and what is said of them. */
/** What lives in one far country and nowhere else. */
export interface NativesDef {
  /** Each by its kind: whose country it is (RegionDef.look), on what sort of ground, and how often it is where nothing else would have been. */
  kinds: Record<string, { land: string; in: string[]; none: number }>;
  /** How often it has a place that beasts would have had, or the dead. */
  odds: { beasts: number; dead: number };
  /** How often beasts that would have had one are gone, and nothing is there in their stead. */
  fewer: number;
  words: Record<string, string>;
  /** What a troll has got together, one of these to each: as it is, when it has been gone through ({n} silver), and what is left of it. */
  heaps: { look: string; had: string; left: string }[];
}

export interface JobsDef {
  /** The great beasts, by their kind: which country's each is, and what it leaves. (`side`: only the ones out that way from the valley. `post`: how near it lets anybody come, if it is one of the biggest.) */
  beasts: Record<string, { land: string; side?: 'n' | 'e' | 's' | 'w'; post?: number; name: string; prints: string; head: string; sign: string; says?: Record<string, string> }>;
  hunt: Record<string, string>;
  /** What comes of carrying one of their heads about: among people, and in a camp. */
  heads: Record<string, string[]>;
  goods: Record<string, { name: string; cloth: RampName; pay: number; catch: string; gives: Record<string, number>; opened: string; robbers: number; wolves?: true; heavy?: true; spoils?: number }>;
  haul: { base: number; each: number; band: number; back: number; sulk: number; names: string[] } & Record<Exclude<string, 'base'>, string | number | string[]>;
  fell: { every: number; near: number; toll: number; holds: number; chest: number } & Record<string, string | number>;
}

/** The carriers who come to the bell at a shelter, to trade (traders.ts). */
export interface TradersDef {
  who: { id: string; /** What only this one of them sells, and for how much. */ fine: { item: string; cost: number; pitch: string; sold: string; /** Only to somebody who has this. */ after?: string }[]; /** What is said on coming, first and by turns; and to being talked to. */ comes: string[]; talk: string[]; /** Of a way down, a landmark and a great beast: `%w` is which way. */ ways: Record<'way' | 'sight' | 'beast', string>; words: Record<string, string> }[];
  chars: Record<string, CharDef>;
  buys: Record<string, number>;
  /** Which of the things they buy one of them may be after, by the day, at three times the price. */
  wants: string[];
  purse: { holds: number; day: number };
  /** For being told of somewhere, by how far out it is; and for being taken somewhere, and how long each cell takes. */
  tell: Record<'way' | 'sight' | 'beast', number>;
  ride: { base: number; each: number; pace: number };
  words: Record<string, string>;
}

/** The hound that can be had of one of them (hound.ts). */
export interface HoundDef { spec: CharSpec; packed: CharSpec; /** What a button offers to call her. */ names: string[]; words: Record<string, string>; says: Record<string, string[]> }

/** Outposts (outposts.ts): what they are called, what they are made of, and what is said about them. */
export interface OutpostDef {
  names: Record<string, string[]>;
  claim: { takes: number; gives: [item: string, n: number][] };
  pieces: OutpostPiece[];
  /** The piece that is only to be had in one of the countries, by its look. */
  works: Record<string, OutpostPiece>;
  buys: Record<string, number>;
  sells: Record<string, number>;
  /** The most silver the carriers leave in the box at a stall, and how much of it each day. */
  box: { holds: number; day: number };
  /** Silver for a ride: so much, and so much more a cell; and how many ticks each cell takes. */
  ride: { base: number; each: number; pace: number };
  raid: string[][];
  words: Record<string, string>;
}

/** The inside of the far country's forts (forts.ts). */
export interface FortsDef {
  /** Who is in each room but the strongroom, by how far out it is. */
  crew: Record<'guard' | 'hall' | 'top', string[][]>;
  /** What the chief wants to go, in silver, for each country out it is and one more; and what each hand after the last wants to stay. */
  pay: number;
  hire: number[];
  /** By the country: what hands put by, turn about; and what was done to the place by whoever had it. */
  brings: Record<string, string[]>;
  signs: Record<string, Record<'guard' | 'hall', string[]>>;
  /** Said as each hand comes; and by any of them, spoken to. */
  hired: string[];
  handTalk: string[];
  /** How they are told of asleep, and with their back turned: one of them, and several. */
  asleep: [string, string];
  turned: [string, string];
  words: Record<string, string>;
  /** What is said differently of one that is built another way (GreatDef.shape), and whether its walls are logs. */
  shapes: Record<string, { logs?: true; words: Record<string, string> }>;
  /** And of one that nobody living has: who is in it, what they have done to it, and what is said. */
  keepers: Record<Keepers, Pick<FortsDef, 'crew' | 'words'> & { signs: Record<'guard' | 'hall', string[]> }>;
}

export interface FrontierDef {
  seed: number;
  /**
   * The warnings given by what keeps its own ground out in the wild, one drawn for each place: by
   * beasts over a kill, by a bear at its den, by reavers at a camp, in an empty steading, and in a ruin.
   */
  keep?: { kill: string[]; den: string[]; camp: string[]; roof: string[]; ruin: string[] };
  /** Where each hand-made room sits on the map: x counts east, y counts south. */
  grid: Record<string, [number, number]>;
  /**
   * Places seen from afar. From generated country south of one of these rooms, within `reach`
   * screens and not too far off to one side, it is drawn on the horizon (as a 'far' prop of
   * variant `v`), smaller the further off it is, so that a player can see where they are heading.
   * `if` draws it only while those hold; `look` is added to what LOOK says there: one of them,
   * chosen by the place, with `{way}` for which way it lies. `near` is said instead from within
   * two screens of it.
   */
  /** A home to claim: see HomeDef. */
  home?: HomeDef;
  afar?: {
    at: string; v: string; reach: number; if?: Cond[]; look?: string | string[]; near?: string;
    /** What it answers to, and what LOOK says of it (`{way}` is which way it lies), from where it is seen. */
    nouns?: string[]; seen?: string;
  }[];
  /** Sides of hand-made rooms that open onto generated country, as letters from n, s, e, w. */
  gates: Record<string, string>;
  music: string;
  /** The tune for places where nothing is hunting you. */
  calm: string;
  /** The tune for the vaults under ruins. */
  under: string;
  /** How common each kind of country is, as weights. */
  odds: Record<string, number>;
  /**
   * The countries beyond the first wall, one to a march, counting out from the one behind it: what the
   * land there runs to instead of `odds`, how it looks, and which of the great landmarks stand in it.
   * Past the last of them every country has something of all the rest.
   */
  countries?: RegionDef[];
  /** What else any place in those can be called: whose it was, and, by the kind of country, what of theirs it was. */
  farNames?: { whose: string[]; second: Partial<Record<string, string[]>> };
  /** The great landmarks (see greats.ts), by the prop each is drawn as. */
  greats?: Record<string, GreatDef>;
  /** What can be made of a camp out past the first wall, by somebody who claims it (outposts.ts). */
  posts?: OutpostDef;
  /** What is inside a fort out there (forts.ts). */
  forts?: FortsDef;
  jobs?: JobsDef;
  traders?: TradersDef;
  hound?: HoundDef;
  /** What lives in one far country and in no other (natives.ts). */
  natives?: NativesDef;
  /** Cells whose kind of country is settled by hand, not by the dice: "x,y" to a kind (a steading somebody is to live at, say). */
  kinds?: Record<string, string>;
  /**
   * The valley: the middle of the map, where the hand-made places stand with a screen of road
   * between each and the next. Cells this close that are not hand-made are "valley" country:
   * gentle, never dark with the dead, and always with a path through. Difficulty is counted from
   * its edge. Without this, the hand-made places are taken to sit edge to edge.
   */
  valley?: {
    /** How far it reaches from the middle, in cells: 2 makes it five by five. */
    reach: number;
    /** What its roads run through, as weights: any of pines, open and mere. */
    odds: Record<string, number>;
    music: string;
    /** Roads this few steps (not counting diagonals) from the middle never have anything on them. */
    quiet?: number;
    /** How each hand-made place is named in a sentence when a road points the way to it. */
    called: Record<string, string>;
    /**
     * Each road written by hand, by its cell ("x,y"): how it opens its description, and anything
     * else on it worth looking at. A road not listed here opens with one of the valley's looks.
     */
    roads?: Record<string, { look: string; things?: { nouns: string[]; look: string }[]; props?: PropDef[]; layers?: LayerDef[]; /** What ORUN shows on it. */ orun?: string }>;
  };
  /** What is met in each kind of country: lists to draw from, the later ones further from home. */
  life: Record<string, string[][]>;
  /** Past the marches that keep things tame (`marches.within`), other companies as bad as the last of `life`, one or another by the place: no more of them than are listed. */
  lifeToo?: Record<string, string[][]>;
  /** Characters who live at lone steadings: one each, at the steadings nearest home, in this order. */
  folk: string[];
  /**
   * Folk who live out past a hand-made place instead: each at the steading nearest that place
   * that lies further from home than it does. By character, the place's id.
   */
  folkPast?: Record<string, string>;
  /** When one of the folk is not at home, but somewhere else: by character, the conditions under which they are away. */
  folkAway?: Record<string, Cond[]>;
  /**
   * A march whose north side runs on east and west without end, and has no passes: nothing north
   * of that ring is reached except through a hand-made place that leads there.
   */
  northWall?: number;
  /**
   * Creatures with a lair of their own: each is found in the country of the given kind nearest to
   * where one of the folk lives, while its conditions hold.
   */
  haunts?: { kind: string; near: string; biome: string; if?: Cond[] }[];
  /** Tracks across the snow that lead somewhere: to a creature's ground, or to what somebody left behind. */
  trails?: TrailsDef;
  /** The item gathered from the plants that grow out here, if any. */
  herb?: string;
  /** Game to be hunted, by kind of country: found there by day, some of the time. */
  game?: Record<string, string>;
  /** A rarer quarry that now and then stands in for the ordinary game, far enough from home. */
  rareGame?: { kind: string; odds: number; minDepth: number; unless?: Cond };
  /** What walks after dark walks only while these hold. */
  nightIf?: Cond[];
  /**
   * How often a cell of each kind of country has nothing living in it by day, near home. The
   * odds fall away with distance, to `far` of what they were by `farDepth` cells out.
   */
  quiet?: {
    odds: Record<string, number>; far: number; farDepth: number; music: string;
    /** Hand-made places whose four neighbouring screens have nothing living in them by day. */
    round?: string[];
  };
  /** How long, in ticks, what was killed in a place stays dead before something else moves in. */
  respawn?: number;
  /**
   * Marches: rings of country, counted out from the middle of the map, along whose outer edge the
   * land rises in a wall that cannot be climbed. A ring is crossed only at its passes, a few to
   * each side, and every pass is held by something that has to be beaten before anyone gets by.
   */
  marches?: {
    /** The rings that have a wall along their outer edge, nearest first. */
    rings: number[];
    /** Passes on each side of a ring. */
    passes: number;
    /**
     * The toughest tier of `life` (counting from 0) that lives inside each wall, along its foot
     * included: the first for inside the first wall, the second for between it and the next, and
     * so on. Beyond the last given, there is no limit.
     */
    within?: number[];
    /** The most that live in one place inside each wall, counted as `within` is. Four beyond. */
    crowd?: number[];
    /** The hero's level that the country is fit for, counted as `within` is; the last is for past the last wall. */
    fit?: number[];
    /**
     * How often beasts that live there come hunting, where nearer home they would keep to their
     * ground: counted as `within` is, the last serving for all beyond.
     */
    hunts?: number[];
    /**
     * Who may be holding a pass: what stands in it at each march (the last list serves for all
     * beyond), and what is said, `far` being what can be seen or heard of them from along the wall
     * (%s being "to the west"), and `beaten` how the pass looks once they are gone. `mark` is what
     * they leave in the picture: a fire they keep, or the bones of what they ate.
     */
    holds: {
      /**
       * Every line may be given as a list, one taken by each pass from its position, so that two
       * passes held by the same kind of thing are not told in the same words.
       */
      id: string; life: string[][]; look: Told; beaten: Told; held: Told; slip: Told; outrun?: Told; how?: string; open: Told; first: string[]; far: Told; mark: 'fire' | 'bones';
      /**
       * Those who hold a pass for a toll let anybody by who pays it: all the silver they carry.
       * `on` is what pays it (asked once, paid the second time); `offer` the way it is offered among
       * what can be done; `ask` what is said the first time, `paid` once it is paid, and `broke`
       * to somebody with nothing to pay with.
       */
      toll?: TollDef;
      /** When, and how, they give it up of their own accord. */
      thaw?: StoodDown;
    }[];
    /**
     * Passes made by hand: each its own place, with its own people, sights and reason to be held,
     * and its own way past. Keyed by the pass's cell, "x,y".
     */
    crossings?: Record<string, CrossingDef>;
  };
  /**
   * The road the dead walk: on one side of home, the country between two walls (rings `from`,
   * exclusive, to `to`). There, apart from passes and where people live or camp, the living keep
   * out of the way: what is met by day is drawn from `life`, `most` at a time, and this often
   * (`quiet`) nothing is.
   */
  deadRoad?: { side: 'n' | 's' | 'e' | 'w'; from: number; to: number; life: string[][]; quiet: number; most: number };
  /**
   * Once these conditions hold, this share of the places that people keep for themselves out in the
   * country (camps, ruins, empty steadings) stand empty: they have gone home. `look` is an empty camp then.
   */
  gone?: { if: Cond[]; odds: number; look: string };
  /** Trinkets that may be found among the grave-goods in a vault. */
  trinkets?: string[];
  /** Things worth finding, each written by hand and each met once, somewhere out in the country. */
  sights?: SightDef[];
  /** Things that may be met again and again out in the country, each a small problem the world's rules can solve. */
  finds?: FindDef[];
  /** What a chest may hold besides a little silver: the things, by item id, and how they are told of ("two lumps of iron-stone"). */
  stores?: { give: [string, number][]; say: string }[];
  /** What the far countries, by their look, have of their own of all this. */
  farther?: FartherDef;
  /** The way down each of them has, in place of a tower with a vault under it (mouths.ts). */
  mouths?: { of: Record<string, MouthDef>; words: Record<string, string> };
  /** What is said when a good idea works out there (sense.ts). */
  sense?: SenseDef;
  /** How one camp, house, troll or ring of stones differs from the last (again.ts). */
  again?: AgainDef;
  /** What there is only one of out there (oddments.ts). */
  oddments?: OddmentsDef;
  /** Ways down, now and then, out in the country: each a short run of rooms under the ground. See VaultDef. */
  vaults?: VaultDef[];
  /**
   * What a runeword does to the country where nothing else answers it and nothing hostile is about:
   * by kind of country as it is drawn, by the word's verb, one of these to each place.
   */
  wordSays?: Record<string, Record<string, string[]>>;
  text: {
    pines: BiomeText;
    open: BiomeText;
    mere: BiomeText;
    ruin: BiomeText;
    camp: BiomeText;
    crags: BiomeText;
    deadwood: BiomeText;
    shrine: BiomeText;
    steading: BiomeText;
    /** A pass through a march. */
    pass?: BiomeText;
    /**
     * The wall along a march, %s being the sides it closes ("east and north"). Several may be
     * given: neighbours along the wall then say it in different words.
     */
    scarp?: string | string[];
    /** Where the wall is broken by a pass, %s being the side. */
    scarpGap?: string;
    /** Along the wall, which way its nearest way through lies once nobody holds it (%s being "to the west"), and the gate in a wall with no passes. */
    scarpWay?: string;
    /** After saying that a wall shuts a side: where the nearest way through it is (%s). */
    scarpRound?: string;
    scarpGate?: string;
    /** The wall, looked at; and climbed. */
    scarpLook?: string;
    /** The same, looked at where the way through it is. */
    scarpLookPass?: string;
    scarpClimb?: string;
    /** Said the first time something follows the player out of one picture into the next. */
    followed?: string;
    /** Said when the player gets into a haven with something still close behind. */
    shaken?: string;
    /** Said when the dead give up following, and go back to their way north. */
    deadTurn?: string;
    /** What LOOK says of whatever keeps a bear's ground with it: of one, and of several (`%s`). */
    denKeeps?: [string, string];
    /** The fire of whoever held a way through a wall, once nobody does. */
    theirAsh?: string;
    /** What the snow says on the dead's road, one of these to each place. */
    deadRoad?: string[];
    /** On the dead's road: their trail looked at, and followed. */
    deadTrack?: [string, string];
    /**
     * Under a wall with no passes, on the dead's road: the dead standing at the foot of it. What is
     * said of them in the place's description, and once they walk no more (Content.rest); how they
     * look, what they are called, which folk prop draws them, what is said to anything tried on
     * them, and to a runeword said there.
     */
    wallDead?: { seen: string; restedSeen: string; look: string; rested: string; nouns: string[]; seed: number; on: string[]; tried: string; restedTry: string; word: string; said: string; saidRested: string };
    /** Where the dead walked, once they walk no longer (Content.rest): what is seen there, and how it looks. */
    deadRestSeen?: Told;
    deadRest?: string;
    deadRestNouns?: string[];
    /** The vaults under ruined towers. */
    crypt: BiomeText;
    /** The roads between the places of the valley. */
    valley: BiomeText;
    /** Where a valley road leads, %s being "north to the barrow and south to Hollowmere". */
    road: string;
    /** A valley crossing with no place beside it, %s being "the barrow lies north-west, the tarn north-east". */
    crossroads: string;
    snow: string[];
    sky: string[];
    trees: string[];
    /** Added to the description of the first place through a pass, where the country gets harder. */
    deep: Told;
    /** Said at a way through a wall to somebody not quite up to what is past it, or nowhere near it; and to one who fell out there. */
    unfit?: [string, string];
    fellUnfit?: string;
    /** How a description ends: when every side can be walked out of, and when not all can. */
    // Descriptions of the things generated country can hold. %s is filled in where it appears.
    pond: string;
    /** What answers LOOK at what is drawn: boulders, a path away from the roads, and at a steading its woodpile (where somebody lives, and where nobody does) and barrel. */
    boulders?: string;
    trodden?: string;
    woodpile?: string;
    woodpileLeft?: string;
    barrel?: string;
    tower: string;
    stones: string;
    tents: string;
    /** How a camp looks once nobody is left in it. */
    campQuiet: string | string[];
    /** Getting whoever keeps a place to leave it (see leave.ts): %d is what they ask (%D to begin a sentence). */
    leave: Record<'short' | 'nobody' | 'threat' | 'lured' | 'luredOne' | 'luredBear' | 'luredWanted' | 'nothing' | 'noMeat', string> & Record<'ask' | 'askOne' | 'paid' | 'paidOne', Told>;
    crag: string;
    deadtrees: string;
    shrineLook: string;
    shrineFar: string;
    hutLived: string;
    /** One of these, by cell. */
    hutEmpty: string | string[];
    hutDoorLived: string;
    /** Knocking at one that nobody lives in. */
    hutKnock: string;
    hutDoorEmpty: Told;
    /** A waymark: one of these, by place (`%s` the way its arrow points). */
    waymark: string | string[];
    /** A chest left out in the wild, and what is in it (`%s` the silver): one of these, by place. */
    chest: string | string[];
    chestOpen: string | string[];
    /** The same, where somebody keeps their own ground: their chest, not one left for anybody. */
    chestKept?: string[];
    chestKeptOpen?: string[];
    chestEmpty: string;
    /** A chest opened, with something in it to use: %g is what, %s the silver. */
    chestGoods?: string;
    /** Frostcaps: one of these, by place. */
    herb: string | string[];
    herbTake: string;
    /** A traveller who sat down and never got up: one of these, by place. */
    bones: string | string[];
    /** A kill that something out in the wild is keeping. */
    kill?: string;
    /** Taking what is left of the kill, once nothing is after you: what is said, and afterwards; and while something is. */
    killTake?: string;
    killTaken?: string;
    killBusy?: string;
    /** What a bear has dragged into its den: the bones of somebody, and their pack; searched, and afterwards ({purse} the silver). */
    den?: string;
    denSearch?: string;
    denEmpty?: string;
    /** Prints crossing the snow, by who made them: 'paws', 'hare', 'boots' (see the `prints` layer). */
    prints?: Record<string, string[]>;
    /** Said of the snow, looked at for prints where there are none. */
    noTracks?: string;
    /** What LOOK says of whatever holds a pass across a gap, while it keeps to it: of one (`%s` its kind), and of several. */
    hold?: [string, string];
    bonesSearch: string;
    bonesEmpty: string;
    wall: string;
    pillars: string;
    stairBelow: string;
    waymarkStone: string;
    shrineTake: string;
    /** Silver left there. */
    shrineGive: string;
    /** A coffin tried by hand. */
    cryptHeavy: string;
    /** Shown once, on first walking out into generated country. */
    firstStep: string;
    stair: string;
    stairWalk: string;
    cryptTreasure: string;
    cryptTake: string;
    cryptTaken: string;
    /** Said when taking the hoard wakes what was guarding it. */
    cryptWake: string;
    /** Said when a flagstone gives under the player's boot. */
    cryptTrap: string;
    /** %s is the trinket's name. */
    cryptTrinket: string;
    cryptRune: string;
    cryptRead: string;
    cryptReadAgain: string;
    cryptCoffins: string;
    cryptWayOut: string;
    /** The stair going on down from it, and what is said of the two of them. */
    cryptDeeper: string;
    stairBoth: string;
    /** ORUN said in a vault: where a flagstone was laid to be stepped on, and where none was. Then the flagstone stepped round, once it has been seen. */
    cryptTrapSeen?: string;
    cryptOrun?: string;
    /**
     * What ORUN shows where people have been, by what they left: a ring of stones, a waymark, a camp,
     * a tower, or old stones and walls. %w is the way home from there, and %n how many floors there
     * are under a tower.
     */
    placeOrun?: { shrine: string; waymark: string; camp: string; tower: string; stones: string };
    cryptTrapStep?: string;
    /** VETH said in a vault, by the coffins: a lid thrown off, %s being the silver under it; and said there again. */
    cryptLid?: string;
    cryptLidDone?: string;
  };
}

/** What a kind of thing drawn answers to, and what LOOK says of it, where the place says nothing of its own. */
/**
 * The cold, as a light thing to live with. Out of doors beyond home a player's warmth falls: faster
 * at night, in the wind (which blows harder the further out), and where nothing breaks it; slower
 * for whatever is worn. Under a roof, at home, or by a fire it comes back. Going cold costs what
 * can be seen and mended (no striding out, weaker blows, breath slow to come back, then a slower
 * walk), and never a life. It does not bite at all when the fights are gentle.
 */
/**
 * Plants and other things that grow wild, and the draughts brewed from them (see brew.ts). Each
 * plant has three effects: the first is found by tasting it, the second by smelling it or asking
 * somebody who knows, and all of them by brewing it. Two or three different plants brewed together
 * at a fire make a draught of whatever effects two of them share; nothing, if none.
 */
export interface BrewDef {
  /** What brewing is done in: carried, it lets the player brew at any fire. */
  pot: string;
  /** The effects, by id, in the order they are listed. */
  effects: Record<string, BrewEffect>;
  /** The plants, by item id. */
  plants: Record<string, BrewPlant>;
  /** Where each plant grows out in the wild, by the kind of country: one roll per screen. */
  grow: { item: string; in: string[]; chance: number; when?: 'day' | 'night' }[];
  /** How long a plant takes to grow back once taken, in ticks. */
  regrow: number;
  /** Draughts that are an item of the game's own: the effects (sorted ids joined by '+') to the item. */
  known?: Record<string, string>;
  /**
   * Draughts that are more than the sum of what is in them: the effects (sorted ids joined by '+')
   * to a name of its own, and a thing more it does: a boon, for as long as the rest, or strength for spells at once.
   */
  blends?: Record<string, { name: string; does: string; felt: string; boon?: string; ticks?: number; mana?: boolean }>;
  /** Under the ground, now and then, in a room of a vault: this plant (Content.vaults). */
  under?: { item: string; chance: number };
  words: BrewWords;
}

export interface BrewEffect {
  /** As a draught is named after it: "draught of warmth and wind". */
  name: string;
  /** Said when it is found in a plant by tasting it, or felt in a draught. */
  felt: string;
  /** Said of it, smelt in a plant: a hint, in so many words. */
  smelt: string;
  /** Health put back, or (less than nothing) taken, never below one. */
  heal?: number;
  /** Warmth put back, or taken; with `hold`, held that many ticks besides. */
  warm?: number;
  hold?: number;
  /** Breath filled (1) or emptied (0). */
  breath?: number;
  /** A flag set to the tick it wears off: a boon (`might`, `light`) the engine knows. */
  boon?: string;
  /** Another flag set for as long. */
  also?: string;
  /** What it does, plainly, to be planned with: "keeps the cold off you". How long is said after it, if it lasts. */
  does: string;
  /** When it is just what is wanted: whoever carries a draught of it is offered it then. */
  wanted?: Cond[];
  ticks?: number;
  /** A bad one: brewing a draught with it is a risk. */
  bad?: boolean;
  /** For a taste, how much of the effect: a fraction of the whole. */
  taste?: number;
}

export interface BrewPlant {
  /** Its three effects: the first is known by its taste, the second by its smell. */
  effects: [string, string, string];
  /** What it smells of. */
  smell: string;
  /** What it tastes of. */
  taste: string;
  /** Where it grows, for the journal. */
  where: string;
  /** How it is drawn where it grows, and what it says: one of the first parts with one of the second, by place. */
  icon: string;
  nouns: string[];
  look: [string[], string[]];
  took: string;
  /** Where it grows, seen: phrases for LOOK ("beads of resin on a torn pine"), one to a place. */
  here: string[];
}

export interface BrewWords {
  noFire: string;
  /** The first time a draught with a name of its own is brewed: %e, what more it does. */
  blended: string;
  /** %n of %m of them found. */
  blends: string;
  /** %s: a plant growing here, to be picked before it is tasted. */
  tasteFirst: string;
  fewer: string;
  /** %s: the one plant named twice over. */
  same: string;
  notCarried: string;
  /** %s: what went in, when they had nothing in common. */
  nothing: string;
  /** %s: what went in; %d: the draught made. */
  made: string;
  /** %s: what each was seen to do. */
  found: string;
  badMade: string;
  /** %p a plant, %e an effect, found out. */
  learned: string;
  pickFirst: string;
  pickNext: string;
  pickThird: string;
  brewTwo: string;
  journal: string;
  nothingOf: string;
  recipes: string;
  /** What a draught may be asked for by, and the effect that answers it: "cold", "the dark". */
  needs: Record<string, string>;
  /** %e: an effect asked for by name that two things carried would give, if any were known to. */
  noneFor: string;
  /** %s: what a brewed draught does. */
  doesLine: string;
  /** %s: how long what was drunk will last. */
  lasts: string;
  /** Heads the journal's list of what is known to go together. */
  known: string;
  noRecipes: string;
  /** Gone looking for a plant that was here: picked already, or not showing in this weather. `%s` is the plant. */
  had: string;
  covered: string;
  /** Said once, the first time a draught is made. */
  firstBrew: string;
  /** Said once, with the first thing picked: what such things are for, and who to ask. */
  firstPick?: string;
  /** %s: the effects of a plant known so far. */
  knownLine: string;
  noneKnown: string;
  oneLeft: string;
  /** %n: how many of its effects are still to be found. */
  left: string;
  keen: { kinds: Record<string, string>; none: string; lead: string; ways: Record<string, string> };
  /** LOOK's sentences for what is growing about (%s: the plants' phrases), one to a place. */
  about: string[];
}

export interface ColdDef {
  /** While these hold it does not bite at all: the winter has broken, say. */
  off?: Cond[];
  /** While these hold, warmth neither falls nor comes back: places where a story is being told. */
  spare?: Cond[];
  /** Warmth lost each tick in the open beyond home, in still air by day, with nothing worn against it. */
  rate: number;
  /** How much of the cold each kind of country lets through (1 if not given): trees and rocks break the wind. */
  shelter?: Record<string, number>;
  /** Rooms out of doors that keep warmth as a roof does: a warm stone, say. */
  warmAt?: string[];
  /** Warmth come back each tick: at home out of doors, under any roof, and beside a fire. */
  home: number;
  roof: number;
  fire: number;
  /** Below each of these the player is chilled, cold and numb. */
  stages: [number, number, number];
  /** Kinds of prop that are trees, with the armfuls of dead wood each lets fall; the most of it there is under any number of them; and the item that is wood carried. */
  wood: Record<string, number>;
  most: number;
  fuel: string;
  /** What cuts wood, and how many armfuls more it finds in what died standing. */
  axe: string;
  standing: number;
  /** How long an armful takes to get together, and how long it is before the wind has brought down another. */
  takes: number;
  falls: number;
  /** What the player's fire, burning or gone to ash, answers to. */
  fireNouns: string[];
  /** How long a fire made out in the country burns, in ticks. */
  burns: number;
  /** Run when a flame is cast with nothing hostile about, out of doors beyond home: a fire made with it, say. */
  flame?: Effect[];
  /**
   * Said in passing: going into each stage (the first time, `first`'s line for it, which can say what
   * to do), coming back up out of the cold (`up`) and into the warm (`warmed`); what the player's own
   * fire and its ashes, and dead wood to be had, look like.
   */
  words: {
    first: [string, string, string];
    chilled: string[];
    cold: string[];
    numb: string[];
    up: string[];
    warmed: string[];
    camp: string;
    ashes: string;
    /** What dead wood lying about is, and what is to be said for it: one of each, chosen by the screen, makes a sentence. */
    deadfall: [string[], string[]];
    /** Said on gathering an armful of the dead wood: off the ground, with a hatchet out of what died standing, or two at once with one; and when that was the last of it. */
    gather: string;
    gatherCut: string;
    gatherTwo: string;
    gatherLast: string;
    /** There is none left; and not with something about that means harm. */
    gatherNone: string;
    gatherBusy: string;
    /** Said when it is taken off a stack nobody owns. */
    gatherPile: string;
  };
}

/**
 * What things are made of (see matter.ts). A line typed at something that has no answer of its own
 * is answered by the kind of thing it is; a kind with nothing to say leaves it to the one it is `of`.
 */
export interface MatterDef {
  /** What a fire can be lit with, and what is said with none of it. */
  spark: Cond;
  noSpark: string;
  /** Words for what is always there, out of doors and under a roof. */
  always: { open: string[]; roofed: string[] };
  /** Verbs answered as another is, where a kind has nothing to say for them. */
  kin: Record<string, string>;
  /** What it is to use a thing carried on something, by its id or its kind: "use flint on tree". */
  tools: Record<string, string>;
  /** Kinds that are somebody's where somebody lives, and what is said on trying to take them. */
  owned: { kinds: string[]; say: string; other: string };
  /** Words that say there is something to be read. */
  writing: string[];
  /** Drawn things that can be broken up, out in the wild where nobody owns them, by type of prop. */
  breaks: Record<string, { into: string; give?: string; say: string; word: string }>;
  /** The verbs and words that break them. */
  breakers: string[];
  /** What is left of them: a prop to draw, and what it answers to. */
  broken: Record<string, DrawnDef & { kind: string }>;
  /** Said of it in the look of the place. */
  brokenAbout: string;
  /** Firewood got out of it. */
  /** Said of what is left of something broken up, once the armful there was in it is tied up. */
  gatherBits: string;
  kinds: Record<string, MatterKind>;
  /** Kinds by the game's own noun, for words no kind claims. */
  nouns: Record<string, string>;
}
export interface MatterKind {
  of?: string;
  words: string[];
  says: Record<string, string | MatterLine[]>;
}
export interface MatterLine {
  if?: Cond[];
  /** Only where a fire is burning at it. */
  lit?: boolean;
  /** Only under a roof with a fire in, where nothing is frozen. */
  snug?: boolean;
  /** Only where it is here to be seen, and not only spoken of. */
  here?: boolean;
  say?: string;
  /** Warmth gained, or lost. */
  warm?: number;
  /** A fire is seen to catch there, and to lie down and go out. */
  flare?: true;
  /** Something done, that says what it did, or does nothing and leaves it to the next line. */
  act?: 'gather' | 'kindle' | 'enter' | 'bury';
}
export interface DrawnDef {
  /** What it is made of, where its nouns do not say (a kind in Content.matter). */
  of?: string;
  nouns: string[];
  look: string;
}

export interface Content {
  /** Props drawn, by type, or by type and kind (`hang:herbs`): what they answer to and look like, where nothing in the room does. */
  drawn?: Record<string, DrawnDef>;
  /** What things are made of, and what each kind of stuff answers to a verb or a runeword. */
  matter?: MatterDef;
  /** What players type that is said another way in the game, or that a place ought to answer (see plainly.ts). */
  plain?: PlainLine[];
  /** What spells do beyond a fight. */
  spellwork?: SpellworkDef;
  /** How foes carry themselves in a fight, and what is said of it. */
  fight?: FightDef;
  title: string;
  /** One line under the title on the opening screen: 32 characters at most, to sit on a line. */
  tagline: string;
  /** Only the first part of the game, enough for the title and the first words (src/game/front.ts): nothing in it may move until the whole has come. */
  partial?: true;
  /**
   * Raise this only when no older saved game could be made sense of: every one of them is then
   * turned away, and its player told so. A change that asks for less goes in `mend`.
   */
  saveVersion: number;
  /**
   * What to put right in a game saved before the content was as it is: where `if` holds, the flags
   * are set, a thing named (`room/thing`) is gone from its place, and whoever is named (by room and
   * spawn) is up again, if they had been killed.
   */
  tidings?: TidingsDef;
  mend?: { if: Cond[]; set?: Record<string, Value>; gone?: string; back?: [room: string, spawn: string] }[];
  /** What each new morning brings (see DawnDef). */
  dawn?: DawnDef;
  /** Things worth doing anywhere their conditions hold, offered as buttons with what is here. */
  /** `knot`: it is the answer to something, and kept back (see knots.ts) until this is so: with nothing in it, until it has been thought over. `seen`: or until this thing here, which says so, has been looked at. `begun`: it is part of what has been taken up here, and goes first. `fore`: it goes next to the way out. */
  offers?: { label: string; say: string; if?: Cond[]; knot?: Cond[]; seen?: string; begun?: true; fore?: true }[];
  /** World flags as they stand before anything has happened. */
  flags?: Record<string, Value>;
  start: { room: string; x: number; y: number; dir: Dir };
  hero: CharSpec;
  vocab: VocabDef;
  rooms: Record<string, RoomDef>;
  chars: Record<string, CharDef>;
  items: Record<string, ItemDef>;
  enemies: Record<string, EnemyDef>;
  quests: Record<string, QuestDef>;
  spells: Record<string, SpellDef>;
  words: Record<string, WordDef>;
  perks: PerkDef[];
  /** What things cost, by id: said in any text as {price:id} (in words), {Price:id} or {cost:id} (in figures). See price.ts. */
  prices?: Record<string, PriceDef>;
  /** Country beyond the hand-made map, generated as it is walked into. */
  frontier?: FrontierDef;
  /** Rules tried in every room, after the room's own. */
  rules: Rule[];
  /**
   * How much a player can carry: `base` to begin with, and `stamina` more for every point of
   * stamina beyond the first thirty. Items carried may add to it (ItemDef.carry). No limit if absent.
   */
  carry?: { base: number; stamina: number };
  /** System messages, by key. %s is replaced with a word. */
  text: Record<string, string>;
  /** Tunes by id, and which to play on the title screen and in a fight. */
  music: Record<string, TuneDef>;
  /**
   * `night`, if given, plays out of doors after dark in place of the room's own tune; `boss`, in
   * place of the battle tune while something of the boss kind is in the fight.
   */
  cues: { title: string; battle: string; fallback: string; night?: string; boss?: string };
  /** When these hold the air is still: snow no longer drives sideways out in the wild, and little falls in the hand-made rooms. */
  calm?: Cond[];
  /** When somebody is far enough in to have a game worth keeping, and may be offered an account (Shell.offerAccount). */
  worth?: Cond[];
  /** What the end of the winter does to the country, a stage at a time (see thaw.ts). None if absent. */
  thaw?: ThawDef;
  /** The year after that, and what comes of it (see after.ts): a part of the game fetched by itself. */
  year?: YearDef;
  /** When that part is wanted, and the year begins. */
  later?: Cond[];
  /** What goes on out there while it does, in words; it comes with the year (see country.ts, and works.ts). */
  country?: CountryDef;
  /** What there is to settle about each work that can be built there; it comes with the words of the spring (see raise.ts). */
  choices?: Choices;
  /** The lie of the land between places (see land.ts). */
  land?: LandDef;
  /** The country coming back once the winter is over: empty places mended and lived in, and roads trodden to them (see settle.ts). None if absent. */
  settle?: SettleDef;
  /** The cold, out in the country: something to live with (see cold.ts). None if absent. */
  cold?: ColdDef;
  /** Things that grow wild, and draughts brewed from them, found out by trying (see brew.ts). None if absent. */
  brew?: BrewDef;
  /** What can be made of what the country gives. */
  make?: MakeDef;
  /** Animals that live their own lives out in the wild, and the hunting, snaring and fishing of them (see wildlife.ts). None if absent. */
  wildlife?: WildlifeDef;
  /** The weather out in the country, which changes on its own and which everything answers to (see weather.ts). None if absent. */
  weather?: WeatherDef;
  /** What can be heard out in the country, and what LISTEN says of it (see heard.ts). None if absent. */
  sounds?: SoundsDef;
  /** When these hold the dead walk no longer: nothing undead is met anywhere, by day or by night. */
  rest?: Cond[];
  /** What THINK says when no task is open: the first whose conditions hold. */
  hints?: { if?: Cond[]; text: string }[];
  /**
   * What the hero knows of a subject, by its noun, when there is nobody to ask: said to a question
   * ("who are the reavers?") or to ASK with nobody near. Only what the hero has seen or been told.
   */
  wonder?: Record<string, Topic>;
  /** What anybody would know, asked about something they have just mentioned. */
  common?: CommonDef;
  /** What people know of what is theirs, or in front of them (see around.ts). */
  around?: AroundDef;
  /** How each person puts what anybody might have to say, by character or kind of enemy (see voice.ts). */
  voices?: VoicesDef;
  /** Topics near enough to one another that somebody with nothing to say of the first answers as of the next: frost, say, as of the weather. */
  related?: Record<string, string[]>;
  /** Things worth having done, listed (once done) by the DEEDS command. {flag.name} is filled in. */
  deeds?: { if?: Cond[]; text: string }[];
  feats?: FeatDef[];
  /** By person: words for what they cannot be doing while something is so, left out of what is said of them (see Sim.seemly). */
  doing?: Record<string, { if: Cond[]; not: RegExp }[]>;
  /**
   * How a telling puts somebody on their knees or in a seat: the hero (`you`, the verb caught), and whoever is
   * named, or was last (`they`: who, and what they do). `over`: the hero is up again before the end of it.
   */
  poses?: { you: RegExp; they: RegExp; kneel: RegExp; sit: RegExp; over: RegExp };
  /** Places and hours where nobody jokes: while any of these is so, a stock line that is one is said another way
   * (`starts`: known by how it begins, since what follows names the thing). */
  grave?: { when: Cond[][]; says: Record<string, string>; starts: Record<string, string>;
    /** What the words of a place say where somebody dead lies in it, laid as they should be; and what such a one is called, besides by name. */
    laid?: { said: RegExp; words: RegExp } };
  /** What is said anywhere, by how it begins, and how it is said where that would not be true: see fitting.ts. */
  fitting?: [start: string, as: Partial<Record<Fit, string>>][];
  /** While any of these is so, a big scene is being played out here: nothing earned or explained is shown (see Shell.hushed). */
  big?: Cond[][];
  /** Topics that are small talk: with anybody ("warmth"), or with one of them ("halla.hearth"). Folded away in a long list (see talkRows). */
  smalltalk?: string[];
  /**
   * What a story is waiting for, at its last: offered before anything else in the room, from anywhere
   * in it, with a gold mark over the place (x, y), so that nobody walks away from an ending. While it is `still`
   * there is no talk to be had of anybody: no list of what else could be said comes up over it.
   */
  wanted?: { if: Cond[]; label: string; line: string; x: number; y: number; still?: true }[];
  /** How the player is known, by how much renown they have: every step after the first makes them a little stronger. */
  renown?: RenownDef[];
  /** The room where whoever lives in the village is met with, and what the hero has done is shouted about. */
  square?: string;
  /** Replies when nothing else understood the command. */
  fallbacks: string[];
  intro: string;
}

// ---------------------------------------------------------------------------------------------
// Saved state: plain data in three parts (player, rooms, world flags)

export type Act = 'idle' | 'walk' | 'swing' | 'block' | 'dead' | 'sit' | 'kneel';

export interface ActorState {
  id: string;
  kind: 'npc' | 'enemy';
  /** Character or enemy id. */
  ref: string;
  x: number;
  y: number;
  dir: Dir;
  act: Act;
  frame: number;
  t: number;
  wait: number;
  tx: number;
  ty: number;
  hp: number;
  /** Scratch numbers for the actor's behaviour. */
  ai: Record<string, number>;
}

export interface RoomState {
  actors: ActorState[];
  /** Things taken or hidden. */
  gone: string[];
  /** Hidden things since revealed. */
  shown: string[];
  /** Spawn ids already defeated. */
  dead: string[];
  /** When each fell, for those that come back. */
  deadAt?: Record<string, number>;
  /** Arrows and bolts in flight. */
  shots: Shot[];
  /** Things put down here, or left here because there was no room for them: where, and how many. */
  ground?: Pile[];
  /** What is kept in the room's store (a ThingDef with `store`), by item. */
  stored?: Record<string, number>;
  /** When each thing that grows back was taken. */
  goneAt?: Record<string, number>;
  /** Drawn things broken up here: "type:x,y". */
  broken?: string[];
  /** Things here that have been looked at, and offers that have been thought of (see knots.ts). */
  eyed?: string[];
  thought?: string[];
}

export interface Pile {
  item: string;
  n: number;
  x: number;
  y: number;
}

export interface Shot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  from: 'player' | 'enemy';
  kind: 'arrow' | 'flame' | 'frost';
  dmg: number;
  life: number;
  /** The kind of foe that loosed it, if a foe did. */
  by?: string;
  /** Loosed by the player at this foe (its actor id): if it flies on past, the player is told. */
  aim?: string;
  /** The arrow it was, if not a plain one (an item id). */
  tip?: string;
  /** Held where it is by a word, for this many ticks more: it neither flies nor strikes. */
  held?: number;
  /** Let go after being held, it falls: ticks it has been falling. It strikes nothing. */
  drop?: number;
}

export interface Skill {
  lv: number;
  xp: number;
}

export interface PlayerState {
  x: number;
  y: number;
  dir: Dir;
  act: Act;
  frame: number;
  t: number;
  /** Direction currently being walked, from the last move intent. */
  mdx: number;
  mdy: number;
  blocking: boolean;
  hp: number;
  mp: number;
  sp: number;
  maxHp: number;
  maxMp: number;
  maxSp: number;
  level: number;
  xp: number;
  /** How much of late has gone into what builds up health, mana and stamina (see growth.ts). */
  bent?: { hp: number; mp: number; sp: number };
  skills: Record<string, Skill>;
  inv: Record<string, number>;
  weapon: string | null;
  shield: string | null;
  /** The weapon last put away, so the two can be swapped between without naming them. */
  other?: string | null;
  armor?: string | null;
  /** The one trinket worn. */
  trinket?: string | null;
  /** What is wrapped round the player against the cold, over whatever else is worn. */
  wrap?: string | null;
  /** Mittens, a hood, boots, snowshoes: what is worn, by where it is worn. */
  gear?: Partial<Record<GearSlot, string>>;
  /** The arrows readied for the bow, if not the plain ones (an item id). */
  nock?: string | null;
  /** How warm the player is, out of a hundred (absent: through and through). See Content.cold. */
  warm?: number;
  /** The tick at which the guard was last raised: a blow soon after is parried. */
  guardT?: number;
  /** Stepping aside, or going back a step at a time: so far each tick, for so many more. */
  slip?: { dx: number; dy: number; n: number; back?: true };
  /** In the air: how high (`alt`), for as long as a leap lasts. */
  ai?: Record<string, number>;
  /** Another blow asked for while the last was still being struck, and whom at: it follows. */
  next?: { at?: string };
  /** How many times a smith has improved what is carried: each step sharpens the blade or thickens the mail. */
  temper?: { weapon: number; armor: number; rime?: boolean };
  spells: string[];
  words: string[];
  /** Ticks until each power can be used again. */
  cd: Record<string, number>;
  gold: number;
  /** Zones and doors the player is standing in, to fire them once on entry. */
  inside: string[];
  dead: boolean;
  /** Ticks of grace after being struck. */
  hurtT: number;
}

export interface GameState {
  v: 1;
  seed: number;
  rng: number;
  tick: number;
  room: string;
  player: PlayerState;
  rooms: Record<string, RoomState>;
  flags: Record<string, Value>;
  scored: string[];
  score: number;
  won: boolean;
  /** Feats done, rewards for renown already given, how far up it the player has been told they are, and what the player has looked at (see goals.ts). */
  feats?: string[];
  rewards?: number;
  rank?: number;
  looked?: Looked;
  /** The player's hound (hound.ts): where it is, and what it is about. */
  hound?: HoundState;
}

export interface HoundState { room: string; x: number; y: number; dir: Dir; act: Act; frame: number; t: number; /** Ticks until it will go in again; and whom it is after. */ rest: number; at?: string }

// ---------------------------------------------------------------------------------------------
// Messages in and out of the simulation

export type Intent =
  | { t: 'move'; dx: number; dy: number }
  /** `at`: the actor pointed at, for a bow to be aimed at it rather than at whatever is nearest. */
  | { t: 'attack'; at?: string }
  | { t: 'block'; on: boolean }
  /**
   * A typed line. `afoot` says the sender will walk the player over if the answer would otherwise
   * be that something is too far away: the simulation then asks for that walk instead of refusing.
   */
  /**
   * `far`: a line that wanted the player nearer to something, when there was no getting there.
   * `from`: a line sent again at the end of a walk, and the place it was said in: said of that place, it is nothing to the next.
   */
  | { t: 'say'; line: string; afoot?: boolean; far?: true; from?: string }
  /** Go on through the door (by its place in the room's list) the player stands at. */
  | { t: 'through'; door: number }
  /** Walk to a place already been to, by the way already known (see journey.ts). */
  | { t: 'journey'; to: string }
  /** How hard the world hits: gentle takes two fifths off every blow the player takes. */
  | { t: 'ease'; gentle: boolean };

/** How a piece of news is taken by somebody with no words of their own for it. */
export type Feel = 'good' | 'sad' | 'fear' | 'wonder' | 'use';

/** Something the player may come to know, and tell (see tidings.ts). Lists of people are ids, or groups of them (`#village`), with spaces between. */
export interface Tiding {
  id: string;
  /** What the TELL menu calls it. It can be typed as it stands. */
  row: string;
  /** The words it is known by when it is typed. */
  words: string;
  /** When the player knows it: from the first moment this holds, and for good. */
  if: Cond[];
  /** Once this holds it is no longer so, or no longer news, and is not told. */
  over?: Cond[];
  /** What is told, to follow "that": "the gate in the north stands open". */
  is: string;
  /** The same, as it comes to somebody a long way off by way of a good many others. */
  bent?: string;
  feel: Feel;
  /** Who it matters to. */
  cares: string;
  /** Who knew it already, without being told. */
  knew?: string;
  /** The place it comes from, where there are people to tell it on: word of it goes out from there by itself. */
  from?: string;
  /**
   * Whom it is about. It is no news to them, and nobody says it to them as if they were somebody
   * else; unless there is a way of putting it to them (`you`: "your door is still standing"), and of
   * their saying it themselves (`we`).
   */
  whose?: { who: string; you?: string; we?: string };
  /** The piece of news somebody will have asked after when they were told that one: a plain "yes" to them tells it. */
  answers?: string;
}

/** How somebody speaks: what they say of whatever anybody may have to speak of (see voice.ts, and data/voices.ts for what is what). */
export interface Voice {
  /** How they talk, in a line, for whoever writes the next thing they say. */
  as: string;
  /** What they would never be heard to say. */
  never?: RegExp;
  /** What there is to say -> their own ways of saying it. */
  says: Record<string, string[]>;
}
export type VoicesDef = Record<string, Voice>;

/** What people know, how they hear of it, and what they say to it (see tidings.ts). */
export interface TidingsDef {
  facts: Tiding[];
  groups: Record<string, string>;
  /** Words of their own for a piece of news, by person. (What they say to any other is in their voice: Content.voices.) */
  own: Record<string, Record<string, Topic>>;
  /** Who sends word to whom, of those with a house already. */
  sends: Record<string, string>;
  /**
   * What somebody has said in so many words that they want told to somebody else ("Tell her so, if you
   * pass"): `line` is how they say it, `by` them and `to` the other. It is a small thing left to do from
   * when it is said until it has been told: the piece of news it is (`fact`), or for as long as `if` holds.
   */
  asked: { by: string; to: string; line: string; fact?: string; if?: Cond[] }[];
  /** When nobody brings up what they have heard, or goes back over it: everybody is in the middle of something. */
  hush?: Cond[];
  /** Somebody who stands a traveller something for good news, once a day. */
  treat: { who: string; say: string; do: Effect[] };
  text: Record<'row' | 'title' | 'tell' | 'was' | 'give' | 'none' | 'nothing' | 'home' | 'homeIs' | 'clear' | 'clearIs' | 'chore' | 'choreText' | 'askedText' | 'regards' | 'gift' | 'hello' | 'sorry' | 'bye', string>;
}

/** A row of a choice (SimEvent 'choose'): a line to send, or a further list to choose from. */
/** What a thing costs, or, with `fetches`, what somebody gives the hero for it (less, for a while, the more of it they have been sold). */
export interface PriceDef {
  base: number;
  fetches?: true;
  /** What moves it, and by how much. */
  by?: { if: Cond[]; add: number }[];
}

export interface ChoiceRow {
  label: string;
  line?: string;
  title?: string;
  rows?: ChoiceRow[];
}

/** A page with a layout of its own, on a screen that has one: which, and what of it is new since it was last looked at. */
export interface Board {
  of: 'quests' | 'feats';
  fresh: string[];
}

export type SimEvent =
  /** Something to be read. */
  | { t: 'say'; text: string; who?: string }
  /** A conversation with this character has begun or continued. */
  | { t: 'talk'; char: string }
  /** A passing remark that does not stop play. */
  /** `sign`: something a foe has begun, to be read and answered before anything else is. */
  | { t: 'note'; text: string; sign?: true; aside?: true; heard?: string }
  /** Something heard: which sound, how loud (1 if absent), from which side (-1 to 1), and how high (1). */
  | { t: 'sound'; id: string; vol?: number; pan?: number; k?: number }
  /** A fire that catches, lies down flat and goes out: where its foot is, and how far off the ground. */
  | { t: 'flare'; x: number; y: number; up: number }
  /** A blow landed or taken, to be felt as well as heard: `hit` a foe struck, `kill` one struck down, `hurt` the player struck, `block` a blow taken on the guard, `parry` one turned aside. */
  | { t: 'impact'; k: 'hit' | 'kill' | 'hurt' | 'block' | 'parry' }
  /** Come into a room. `place`: the name of a place worth announcing; `halt`: stop the player's walk there. */
  | { t: 'room'; id: string; place?: string; halt?: boolean }
  /** The player has been put somewhere else in the same room, as a telling goes on: the walk they were on is over. */
  | { t: 'placed' }
  /** The picture goes dark before the next words, and comes up with them. */
  | { t: 'veil' }
  /** Something has warned the player off its ground: a walk that would take them onto it stops. */
  | { t: 'warned' }
  | { t: 'died'; text: string }
  | { t: 'won'; text: string; end: boolean }
  /** `heads`: which lines head a section. A line that is only "\f" starts a new box. */
  | { t: 'page'; title: string; lines: string[]; heads?: number[]; board?: Board }
  /** Something earned: points alone, a feat done, or a new name for the player (which has a reward with it). */
  | { t: 'gain'; k: 'points' | 'feat' | 'rank'; points: number; name?: string; did?: string; pool?: 'health' | 'stamina' | 'mana' }
  /** A big moment is being told (an effect of the same name). */
  | { t: 'big' }
  /** The player has asked to see the map. */
  | { t: 'map' }
  /** A choice to be made from a list: each row sends a line, or opens a list of its own. */
  | { t: 'choose'; title: string; rows: ChoiceRow[]; who?: string }
  /** A typed line wants the player within `d` of a point first; the line is to be sent again there. */
  | { t: 'approach'; x: number; y: number; d: number; line: string }
  /**
   * A typed line asks to be walked somewhere, as a click on that point of the picture would: to a
   * door (`door`, its place in the room's list) to go through it, or to an edge to walk off it.
   */
  | { t: 'walk'; x: number; y: number; door?: number; side?: 'n' | 's' | 'e' | 'w' };


/**
 * A home to claim. Any steading out in the wild that nobody lives in can be made the player's own,
 * once nothing keeps it: one at a time. Its inside is made from the cell, as the vaults are, and
 * what is in it is what the player has brought there and done to it. Flags are kept under `home.`:
 * `at` (the room outside it), `burns` (the tick its fire burns until), `wood` (armfuls stacked by
 * the hearth), `has.<item>` (a thing put up about the place), `done.<work>`, and `name`.
 */
export interface HomeDef {
  /** What it is called on the map and under the picture, until the player gives it a name. */
  name: string;
  /** Ticks of fire in an armful of wood. */
  burns: number;
  /** The words, by key (see data). `%w` is which way something lies; `%s` a name. */
  text: Record<string, string>;
  /** What is behind the door: fetched with what is under the ground (src/game/under.ts). */
  inside?: HouseDef;
}

/** Everything about the inside of a house (see engine/underroof.ts). */
export interface HouseDef {
  text: Record<string, string>;
  /** Things that can be put up about the place: each drawn while it is there, and told of in LOOK. */
  fixtures: HomeFixture[];
  /** Work that can be done to the place: each changes how it looks for good. */
  works: HomeWork[];
  /** How it can be done up, and built on to. */
  ups: HouseUp[];
  /** What the lists of them are called, in order. */
  groups: { id: string; label: string; title: string }[];
  /** The colours cloth can be had in. */
  colours: { id: string; ramp: RampName }[];
  /** Where a thing put up can be moved to: `on` a wall or the floor, and which room of the house. */
  spots: HouseSpot[];
  /** How a house somebody else lives in is furnished, by their trade: and what is to be said of it. */
  theirs: Record<string, { props: PropDef[]; look: string; nouns: string[]; x: number; y: number }>;
}

/** Something a house can have done to it, made of what is honestly come by, that shows from then on. */
export interface HouseUp extends MakeRecipe {
  group: string;
  /** What is set by it, about the house. */
  set: [what: string, to: Value];
  /** Only offered while these hold, and `not` what is said of asking for it before. */
  if?: Cond[];
  not?: string;
  /** The line its button sends. */
  say: string;
  /** For LOOK, while it is so. */
  look: string;
  /** Takes this many times as long as anything else that is made. */
  long?: number;
}

export interface HouseSpot {
  id: string;
  /** "over the hearth" */
  label: string;
  on: 'wall' | 'floor';
  part?: 'back' | 'shop';
  /** On the wall at one end of the room, seen aslant. */
  end?: true;
  x: number;
  y: number;
  /** Only free while these hold. */
  if?: Cond[];
  /** Typed: the last words of "move the shield …". */
  names: string[];
}

/**
 * What can be made of what the country gives (Content.make): clothes sewn at a fire, arrows, a few
 * things for a house, and what the trapper and the smith will make for whoever brings them the
 * stuff of it. Nothing has to be learned first: whatever a thing in the pack could go into is
 * told of it, and what is still wanting.
 */
export interface MakeDef {
  /** Ticks it takes, at a fire. */
  time: number;
  recipes: MakeRecipe[];
  /** What lies about out in the country to be made things of, by the kind of country: one roll per screen. */
  lie: MakeStuff[];
  /** The same, under the ground, in every room of one kind of vault; `first` is always in the topmost. */
  under: (Omit<MakeStuff, 'in'> & { vault: string; first?: boolean })[];
  /** Meat that can be hung in the smoke at home, and what it comes down as; and how long it hangs. */
  smoke: { work: string; meats: Record<string, number>; into: string; time: number; most: number };
  /** Works at home, by what they do: the fire lasts longer; a night's sleep rests one longer. */
  home: { longer: string; rested: string };
  words: MakeWords;
}

export interface MakeStuff {
  item: string;
  in: string[];
  chance: number;
  regrow?: number;
  when?: 'day' | 'night';
  icon: string;
  look: string[];
  took: string;
  /** For LOOK: a sentence for it, seen from where one stands. */
  here: string[];
  /** Only in one of the countries beyond the wall, by its look (RegionDef). */
  land?: RegionDef['look'];
}

export interface MakeRecipe {
  /** The item made; or, with `work`, the work done at home; or, with `edge`, what is done to a blade. */
  id: string;
  n?: number;
  work?: boolean;
  edge?: boolean;
  /** What it is called in a list ("Fur mittens"). */
  label: string;
  /** Every way of naming it, as typed after "make". */
  names: string[];
  of: Record<string, number>;
  /** Made by one of these people, for silver, and not by hand; `if`, when they can. */
  by?: { who: string; silver: number; if?: Cond[]; not?: string; /** What they say to somebody short of it. */ short: string };
  /** What it does for whoever has it, in a sentence. */
  why: string;
  /** Another way to come by one, told to whoever has not got what it takes. */
  or?: string;
  done: string;
}

export interface MakeWords {
  /** Over the list: of everything carried, or of one thing (`%s`). */
  pick: string;
  pickOf: string;
  /** The rows under a recipe: make it, have it made, do the work, put it off, ask where to get what it wants; and the pot. */
  go: string;
  goBy: string;
  goWork: string;
  notNow: string;
  whereFrom: string;
  brew: string;
  /** "You still want %s." */
  want: string;
  noFire: string;
  busy: string;
  nothing: string;
  nothingWith: string;
  notCarried: string;
  /** To "sew a sail": a thing there is no way of making. */
  unknown: string;
  noHome: string;
  notHome: string;
  notBy: string;
  haveOne: string;
  workDone: string;
  edgeDone: string;
  noBlade: string;
  /** Said after what has been made: that it was put on, or readied. */
  puton: string;
  putonPair: string;
  /** Added when a practised hand has made as many again. */
  twice: string;
  nocked: string;
  /** What of a thing in the pack: "It could go into %s." */
  uses: string;
  journal: string;
  /** Said once, when the first thing to be made something of is come by. */
  first: string;
  /** Where each thing comes from, by item, for whoever has none. */
  from: Record<string, string>;
  /** Why something that lies about here now and then is not here now, by item. */
  gone: Record<string, string>;
  smokeNoFire: string;
  smokeHung: string;
  smokeFull: string;
  smokeNone: string;
  smokeEmpty: string;
  smokeNotYet: string;
  smokeOut: string;
  smokeTaken: string;
  rested: string;
  /** Readied arrows run out; there is no bow for them; readied; put back. */
  nockLast: string;
  nockNoBow: string;
  nock: string;
  unnock: string;
}

export interface HomeFixture {
  /** The item, which is given up to the place, and can be taken back. */
  item: string;
  /** Where and how it is drawn, in the room's own coordinates. */
  props: PropDef[];
  /** Said on putting it up. */
  put: string;
  /** A sentence for LOOK while it is there. */
  look: string;
  /** Other ways of saying "put it up", beyond use/hang/put. */
  on?: string[];
  /** The bag's button for putting it up (by default, "Hang it up"). */
  label?: string;
}

export interface HomeWork {
  id: string;
  /** Ways of saying it. */
  on: string[];
  /** What it uses up: an item, carried. (Work that takes more than one thing is a recipe: see MakeDef.) */
  uses?: string;
  /** What must be had (not used): an item. */
  needs?: string;
  /** Said when it is done; and when it cannot be, for want of what it needs or uses. (A recipe has its own.) */
  done?: string;
  want?: string;
  /** Drawn before it is done, and after. */
  before?: PropDef[];
  after?: PropDef[];
  /** For LOOK: a sentence while it is not done, and once it is. */
  look?: string;
  lookDone?: string;
  /**
   * What to tap to get it done: the thing's nouns, where it is, and the line it offers until it is
   * done. If the hut already has a thing by the first noun, that thing offers it instead.
   */
  tap?: { nouns: string[]; x: number; y: number; line: string };
}

/** Who lives where out in the wild, by kind of country: how likely in any one place, how many, and at what hours. */
export interface LifeDef {
  kind: string;
  in: Record<string, number>;
  n: [number, number];
  hours?: [number, number];
  /** Only where this other kind lives too (a fox, where there are hares). */
  with?: string;
}

/** The kinds of weather out in the country. */
export type SkyKind = 'clear' | 'overcast' | 'snow' | 'heavy' | 'wind' | 'blizzard' | 'fog' | 'rain';

/** One kind of weather: what it does, by rules a player can learn, and how it is said. */
export interface SkyDef {
  /** How hard the wind blows in it, before the country's own exposure: 0 still, about 2.6 a gale. */
  wind: number;
  /** How far can be seen in it, from where the player stands, as the fight measures (depth counting double); 0 for no limit. */
  sight: number;
  /** Snow falling: 0 none, 1 light, 2 heavy, 3 driven. */
  fall: number;
  /** Cloud over everything: no sun, moon or stars, and the night is kinder. */
  cloud: boolean;
  /** The cold's bite in it, against a clear day. */
  bite: number;
  /** How much the night adds to the bite in it, against a clear night's half again (1). */
  night: number;
  /** LOOK's sentence for it, by day and (if different) by night: one of each list, the same in the same place. */
  look: string[];
  lookNight?: string[];
  /** LOOK at the sky in it. */
  sky: string;
  skyNight?: string;
  /** Said under the picture when it sets in. */
  comes: string[];
  /** Said by TIME after the hour. */
  time: string;
}

/** Weather: a spell of each kind lasting a while, changing by chance from one to the next, the same in every game. */
export interface WeatherDef {
  /** Ticks in each spell of weather before it may change. */
  slot: number;
  kinds: Record<SkyKind, SkyDef>;
  /** What each kind may turn into at the end of a spell, with how likely each is. */
  next: Partial<Record<SkyKind, [SkyKind, number][]>>;
  /** The game's first spells, as they come, before chance takes over. */
  first: SkyKind[];
  /**
   * The weather once the winter has broken: its own first spells and what follows what, and how each
   * kind is told where the thaw has got to. Where it has not, its rain falls as snow. Without this
   * there is no weather after the winter.
   */
  thaw?: { first: SkyKind[]; next: Partial<Record<SkyKind, [SkyKind, number][]>>; kinds: Partial<Record<SkyKind, Partial<SkyDef>>>; gone: string[] };
  /** Hand-made places out in the country that keep the weather they were written with. */
  keep: string[];
  /** Kinds of country with nothing to break the wind: prints are scoured off them, and a spark will not take there in a wind. */
  exposed: string[];
  /** Plants that show only under a clear sky, or only where no new snow lies (their item ids). */
  plants: Record<string, 'clear' | 'bare' | 'blown'>;
  words: Record<string, string | string[]>;
}

/** The thaw: when it begins, how it climbs, and what it does to the words the country is told in (see thaw.ts). */
export interface LandDef {
  /** How much higher (or lower) than the country round it each kind of place stands. */
  rise: Record<string, number>;
  /** Openings (FrontierDef.text) that say how a place lies: by how much, up or down. */
  lies: [RegExp, number][];
  /** And those that say what trees stand there (see Stand). */
  stands: [RegExp, string][];
  /** What may lie underfoot in each kind of place (see Ground). */
  ground: Record<string, string[]>;
  words: LandWords;
}

/** Every way the country has of being told. In each: {way} a side, {near} and {far} what is there, {off} how far. Of a list, each place has its own. */
export interface LandWords {
  /** The ground on one side, by how it goes from here: steep, up, level, down, drop. */
  lie: Record<string, string[]>;
  /** What is to be seen past that; `shut` where a hill hides whatever is behind it. */
  past: string[];
  shut: string[];
  /** Each kind of country, seen from another, in the winter and once it has thawed. */
  seen: Record<string, [string[], string[]?]>;
  /** The wall of a march, seen across the country between. */
  wall: string[];
  /** A river here: going through, rising here, or ending here; under its ice, and then in the thaw. */
  river: Record<'through' | 'spring' | 'hot' | 'fall' | 'mouth', [string[], string[]]>;
  /** Looking at one: where it comes from and goes to. */
  course: Record<'through' | 'source' | 'mouth', string>;
  /** The high ground about, asked after: when it is somewhere, and when it is here. */
  high: string[];
  highHere: string[];
  /** The trees that stand here, by Stand; no trees at all; and where the next wood is. */
  trees: Record<string, string[]>;
  wood: string[];
  /** What is underfoot, by Ground; how deep it lies on high ground, low ground and any other; and once it thaws, by stage. */
  ground: Record<string, string[]>;
  deep: Record<'high' | 'low' | 'mid', string[]>;
  thawed: [string[], string[]];
  /** Anything asked after while the weather hides it. */
  lost: string;
  /** Where there is a top to climb to, looked at. */
  rise: string[];
  say: Record<string, string>;
}

export interface ThawDef {
  /** The winter has broken. */
  begins: Cond[];
  /** The flag that holds the tick it broke at. */
  since: string;
  /** The thaw has reached the valley. */
  home: Cond[];
  /** Ticks after the winter breaks until the low ground is more earth than snow, and until the thaw is as far on up high. */
  runs: number;
  climbs: number;
  /** Kinds of country above the snow line: a stage behind the rest. */
  heights: string[];
  /**
   * Places drawn less far gone than the country round them, because of what is said there: 1, the thaw
   * only begun; a half, the snow gone from whatever stands, and still on the ground. Summer and autumn
   * are drawn there as anywhere.
   */
  drawn: Record<string, number>;
  /** Those of them where the winter's words are left as they are: whatever is told there is told for its own day. */
  told: string[];
  /** As `turns`, for common scenery that may stand anywhere: these hold in the `told` places too. */
  plain: [string | RegExp, string, string?][];
  /** Sentences the thaw makes untrue, each with what is said instead once it has begun there, and once it is well on (if different). */
  turns: [string | RegExp, string, string?][];
}

/**
 * The year once the story is over (see thaw.ts and after.ts): it goes on turning, and what people
 * need, and do, comes of that. It is a part of the game of its own, fetched last (src/game/after.ts).
 */
export interface CountryWorks {
  /** Every second or so. */
  tick(sim: Sim): void;
  /** What somebody spoken to has to say of it before anything else, or null. */
  greet(sim: Sim, def: CharDef): string | null;
  /** What is to be seen of it here, for LOOK; and in the picture, with a key for which picture that is. */
  look(sim: Sim): string;
  parts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[] }[];
  key(sim: Sim, id: string): string;
  /** What stands here because of it, to be looked at and used; and how something that is always here is drawn, or null for not at all. */
  things(sim: Sim, id: string): ThingDef[];
  drawn(sim: Sim, id: string, p: PropDef): PropDef | null;
  /** Whoever is going by along the road here. */
  passing(sim: Sim, id: string): NpcDef[];
  test(sim: Sim, what: string): boolean;
  /** What a place's own words say, where something that has been built there has made them untrue. */
  retell(sim: Sim, text: string): string;
  /** Does a light fall here that whatever walks by night will not come into? */
  lit(sim: Sim, room: string): boolean;
  /** Something typed about it. True if it is answered. */
  line(sim: Sim, line: string): boolean;
  /** The Elder, asked what there is to do. */
  marta(sim: Sim, who: string): void;
  /** What people are saying, asked of somebody who hears it all. */
  gossip(sim: Sim, who: string): void;
  /** What is the matter at a place, as they would say it and as it looks; or null. */
  ails(sim: Sim, id: string): { own: () => string | null; look: string } | null;
  /** What somebody has to say of something being built or built out there: a line of their own, or a plain fact to follow "that"; or null. */
  saysOfWork(sim: Sim, who: string, asked: string): string | null;
  /** What somebody says of the time of year. */
  season(sim: Sim, who: string): string | null;
  /** A game taken up again: what day it is; after the next morning has come, if a night has gone by in the world outside it. Null if there is nothing to tell. */
  back(sim: Sim, night: boolean): string | null;
  /** Something sold in the village, and something killed for the pot. */
  sold(sim: Sim, item: string): void;
  /** Has this person had help of the hero, with something they were in want of? */
  thanks(sim: Sim, who: string): boolean;
  /** Is there anybody here who would send a thing on to Hollowmere, and what they would want for it in silver? */
  sends(sim: Sim): { who: string; silver: number } | null;
  felled(sim: Sim, a: ActorState): void;
  /** Has all the game been hunted out of a place? */
  thin(sim: Sim, room: string): boolean;
  /** Is somebody here shaking with cold, to look at? */
  shakes(sim: Sim, who: string): boolean;
  /** The old steadings that want something, for the page about the country. */
  journal(sim: Sim): string[];
  /** What the player knows is wanted, or has taken on, and where it goes on. */
  chores(sim: Sim): Chore[];
  /** What the player has built that will be there after them, for the journal. */
  built(sim: Sim): string[];
}

export interface YearDef {
  /** The flag that holds the tick it began to turn at: with the spring. */
  from: string;
  /** What has to be over first. */
  if: Cond[];
  /** Days in a season. */
  days: number;
  /**
   * What is told in the words of the thaw, as it is told in summer, in autumn and in a winter that has
   * come round again: null where it is as true then as it was, and '' where there is nothing to say.
   */
  turns: [string | RegExp, string | null, string | null, (string | null)?][];
  /** Things in a picture that were made of snow, and are not there in the summer. */
  gone: string[];
  /** What is underfoot out in the country, looked at. */
  ground: Record<'summer' | 'autumn', string[]>;
  /** The weather of each season but the spring, which keeps the thaw's own. */
  weather: Record<'summer' | 'autumn' | 'winter', { first: SkyKind[]; next?: Partial<Record<SkyKind, [SkyKind, number][]>>; kinds?: Partial<Record<SkyKind, Partial<SkyDef>>> }>;
}

/** The wild's animals: who lives where, herds, ravens at kills, snares and fishing, and the words for all of it (see wildlife.ts). */
export interface WildlifeDef {
  live: LifeDef[];
  /** Deer that feed in one place by day and lie up in another, sheltered, by night. */
  herd: { kind: string; feed: string[]; shelter: string[]; odds: number; n: [number, number]; day: [number, number]; night: [number, number] };
  /** What gathers where something has been killed, by day. */
  ravens: { kind: string; n: [number, number]; hours: [number, number] };
  /** A snare: the item, what it takes, and how long it must be left (ticks, and through the dark). */
  snare: { item: string; takes: string; robber: string; wait: number; most: number };
  /** Fishing through the ice: what lets a hole be cut, the line, the catch, and how long a hole stays open. */
  fish: { line: string; catch: string; cut: string[]; open: number; hour: number; odds: number };
  /** What else each thing taken gives, besides itself: a hare, its skin. */
  with?: Record<string, string>;
  /** Words: what is said, by key (see data/wildlife.ts). */
/** What tells of an animal that is not to be seen just now: a hare's run, fish under the ice, ravens over a kill (%w, which way). */
  signs: { run: string[]; fish: string[]; ravens: string[] };
  words: Record<string, string>;
  /** What watching each kind a while tells. */
  watch: Record<string, string>;
  /** What ORUN shows of each kind's comings and goings. */
  orun: Record<string, string>;
  /** What the journal says of each kind, once watched. */
  journal: Record<string, string>;
}

/** What a place that is lived in may be short of. */
export type Want = 'wood' | 'food';

/**
 * The country coming back (see settle.ts). An empty hut mended, stocked and with a fire lit in it is
 * seen a long way off, and somebody comes to live there; a road is trodden to it; what they make goes
 * to whoever is short of it, and to the village; and a place that wants for nothing grows. Nothing here
 * is ever lost again.
 */
export interface SettleDef {
  /** When the country can begin to come back. */
  if: Cond[];
  /**
   * While the winter still holds (until these), only these few would live out there: people who are in
   * the valley already, waiting somewhere for a roof (see the `waits:` condition). They want more wood
   * put by, nobody sets out in a storm, and nobody else comes to join them until it is over.
   */
  winter?: { until: Cond[]; who: string[] };
  /**
   * Whoever is next of those few comes out into the square by day to say so (`asks:` condition): what the
   * first brings, for their house. `comes`: ticks until the first of all is there, once their fire is lit.
   */
  first: { who: string; brings: string[]; beside: string[]; comes: number };
  /** The places that can be lived in again, by cell ("1,3"), and who comes to each. */
  sites: Record<string, SettleSite>;
  /** Who comes to a second hut beside the player's own. */
  home: SettleSite;
  trades: Record<string, SettleTrade>;
  /** What counts as something to eat, put by: item ids, the first given up first. */
  food: string[];
  /** Armfuls of wood it takes to mend a hut, to build one, and to roof the stone house. */
  roof: Record<'hut' | 'camp' | 'stone' | 'home', number>;
  /** What else is wanted besides wood where there is building to do (an item, one of it), and for which of them. */
  nails: { item: string; for: ('hut' | 'camp' | 'stone' | 'home')[] };
  /** What goes in the wall of a house that is lived in, with a light behind it: seen through any weather, there and one place off. */
  pane: string;
  /** What a settler's missing wood or food can be paid for with instead: a price (Content.prices). */
  share: string;
  /** How much must be put by before anybody would come, and how much more sees a place short of it right for good. */
  stock: Record<Want, number>;
  laid: Record<Want, number>;
  /** Ticks of work in mending, and in building. */
  mends: number;
  builds: number;
  /** Ticks from a fire being lit until somebody has come to it (they travel by day). */
  comes: number;
  /** Ticks that a place wants for nothing before it has grown. */
  grows: number;
  /** How many other places each one that makes wood or food can keep in it. */
  loads: number;
  /** Somebody met on the roads by day (a character), once this many places are lived in. */
  carrier: { who: string; from: number };
  words: Record<string, string>;
  /** What the people out there say, asked about anything (see settletalk.ts). */
  talk: SettleTalk;
}

/**
 * Plain facts of the country, each put four ways and filled in from how things stand when it is said.
 * What they have to say of their own house and of each other, and what they add to a fact, is in each
 * one's voice (Content.voices).
 */
export interface SettleTalk {
  /** Which way of putting a fact each of them has, by character. */
  manner: Record<string, string>;
  /** What the words somebody may ask about come to: subject -> the words, with spaces between. */
  about: Record<string, string>;
  /** The weather there is, as the beginning of a sentence. */
  now: Record<string, string>;
  /** manner -> what the fact is of -> how it is put. */
  says: Record<string, Record<string, string>>;
}

/** What anybody would know, asked about something they had just mentioned and have nothing of their own to say about (see asked.ts). */
export interface AroundDef {
  /** Where each of those who have always had a home has it (a room), and the things of their own trade. */
  homes: Record<string, { at: string; tools: string }>;
  /** Whose a room is, by room. */
  owners: Record<string, string>;
  /** What there is in any house. */
  house: string;
  facts: AroundFact[];
}
export interface AroundFact {
  /** The words it answers to; `#kind`, any thing here of that kind of matter; `@place` and `@home`, where they are and where they live, by name. */
  words: string;
  /** Only in a room (`@inn`), of a person's, of a trade's, or in a house somebody has come to (`settled`), or that is nobody's (`nobody`). */
  by?: string;
  if?: Cond[];
  /** Said of what is somebody else's, or nobody's: to follow "that". */
  says?: string;
  /** Said of what is theirs. */
  mine?: string;
  /** Only of somebody who has this on (a part of CharSpec). */
  wears?: string;
  /** Known of from anywhere. */
  far?: true;
  /** Somebody dead, and the room they are in the ground of. */
  lies?: string;
}

export interface CommonDef {
  facts: CommonFact[];
  /** When somebody has something better to do than say what anybody knows. */
  hush?: Record<string, Cond[]>;
  /** People from nowhere near, who know neither what anybody in the valley would know nor who is where in it. */
  strangers: string[];
  /** Something only mentioned: said by character, or `*`. "%t" is the thing ("the shirt"), "%T" the same to begin with. */
  passing: Record<string, string[]>;
  /** Where somebody is: "at the inn", by room. */
  where: Record<string, string>;
  /** Put after that, by whoever is asked out in the country: ", back in the valley". */
  afar: string;
}
export interface CommonFact {
  /** The words it answers to, with spaces between. */
  words: string;
  if?: Cond[];
  /** Not said by these: they know better. */
  not?: string[];
  /** The fact, to go into the words of whoever says it (`plain`, in Content.voices): no capital, and no full stop. "%sky" is the weather. */
  says: string;
  /** What each of these says instead, by who they are: better than anything else they have said of it. */
  own?: Record<string, string>;
  /** A place with a name of its own that it tells of: "%way" is the way there from here, and it goes on the map. */
  place?: string;
  /** Whatever else they have said themselves that touches on it is better than this. */
  after?: true;
}

export interface SettleSite {
  who: string;
  /** Somebody else, who comes once the place has grown. */
  kin: string;
  trade: string;
  /** Parts of how the place is told that are no longer so once somebody lives there, and what is so. */
  swap?: [string, string][];
}

export interface SettleTrade {
  /** "herder" */
  name: string;
  /** What they have enough of to send on. */
  gives?: Want;
  /** What they are short of until somebody sees to it. */
  lacks: Want[];
  /** What they keep about the place: how it is drawn, what it answers to, and how it looks to begin with and once it has grown. */
  yard: { t: string; nouns: string[]; look: string; more: string };
  /** A sentence for the place's own description, to begin with and once it has grown. */
  seen: string;
  seenMore: string;
  /** What can be bought from them. */
  sells?: { item: string; n?: number; silver: number; on: string[]; say: string; poor: string }[];
  /** What happens in the wider world when the first of them comes back. */
  first?: Effect[];
}
