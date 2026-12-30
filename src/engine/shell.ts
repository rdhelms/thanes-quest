// The player's side of the game: the typing line, message boxes, menus, saving, and turning held
// keys into intent messages. It owns no world state; in a networked game this is the client.
// Still no DOM here, so tests can drive it.

import { aside, atPeace, berth, hostile, keeping, postOf, threat, warded } from './combat';
import { bagRows, groundRows, itemActions, loadText, storedRows, storeHere, weighed } from './commands';
import { wrap } from './font';
import { hangs, type Cue } from './heard';
import { calledBy, fightOffers, fightOn, known, moveOf } from './foes';
import { cellOf, onDeadRoad, placeAt, roomOf } from './frontier';
import { journeyBar, journeyNeeds, journeyTime, named } from './journey';
import { roadText } from './pack';
import { musings, offerHeld, triesOn } from './knots';
import { ICONS } from './icons';
import { askers, fresh, inText, look, renown, tasks, type Place } from './goals';
import { GREAT, greatHands } from './greats';
import { offerLabel, tryLabel } from './leave';
import { all, questKey } from './rules';
import { facesHere } from './looks';
import { howMany } from './price';
import { type Flame, PH, PW, footOf } from './scene';
import { spellOffers } from './spellwork';
import { chose, talkRows, type TalkFold, type TalkRow } from './talkrows';
import { sure } from './sure';
import { DAY_LENGTH, Sim, type Behaviour } from './sim';
import { goodbye } from './tidings';
import type { ActorState, Board, ChoiceRow, Content, DoorDef, GameState, Intent, Look, MoveDef, SimEvent } from './types';
import { lacksUnder } from './vaults';
import { nearestGround, routeTo, type Pace } from './walk';
import { countryOf } from './works';

export interface Store {
  get(key: string): string | null;
  /** Throws if it cannot be kept. */
  set(key: string, value: string): void;
}

/**
 * What every box may carry: `at`, the moment its words were said at, which the picture shows for as
 * long as the box is up; `cues`, whatever is to be heard or named as it comes up; and `face`, whoever
 * is speaking, as they looked at that moment.
 */
export type Modal = { at?: GameState; cues?: (() => void)[]; face?: Look } & (
  /** `any`: goes away on any key at all, not only the usual ones. `stays`: goes away on none, but by itself. `late`: ticks it holds back, while the picture behind it shows something. */
  | { k: 'msg'; text: string; more?: boolean; who?: string; any?: boolean; stays?: boolean; late?: number; veil?: boolean }
  /** `heads`: which of these lines head a section. */
  | { k: 'page'; title: string; lines: string[]; more?: boolean; heads?: number[]; board?: Board }
  /**
   * The map, with a cursor that can be moved about it: dx, dy are its offset from where the player
   * stands. The page draws it (src/chart.ts), and keeps for itself how much of it is in view.
   */
  | { k: 'map'; dx: number; dy: number }
  /**
   * A menu. `lead`: the first line of the title is a heading (the name of the thing shown).
   * `top`: the first row in view, when there are more rows than fit; the picture keeps it.
   * `bag`: the first rows are these things carried, by id; `item`: it is about this one thing.
   * `fresh`: the rows that lead to something not yet looked at.
   * `front`: the title screen or the main menu, where the page may show what lies outside the game.
   */
  | { k: 'list'; title: string; items: string[]; sel: number; pick: (i: number) => void; cancel: boolean; banner?: string; onCancel?: (typed?: boolean) => void; lead?: boolean; top?: number; front?: boolean; hold?: number; quiet?: number[]; bag?: string[]; item?: string; fresh?: number[] }
  /**
   * A word to whoever makes the game. The box itself is drawn and typed into by the browser layer;
   * while it is open every key belongs to it, and the world waits.
   */
  | { k: 'feedback' }
  /** Signing in, and the player's account: the page's own box again, in the same way. */
  | { k: 'account' }
);
/** Is this a box that the page draws, and that takes every key itself? */
export const pageOwn = (m: Modal | undefined): boolean => m?.k === 'feedback' || m?.k === 'account';

/**
 * Lines that ask to send a word to whoever makes the game: FEEDBACK, BUG, REPORT A BUG and the
 * like. They are the player's side's, and never reach the world.
 */
export function asksFeedback(line: string): boolean {
  const s = line.toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (
    /^(?:i (?:want to |would like to |d like to )?)?(?:send|give|leave|write|make|post|submit|have)? ?(?:some |a |my )?(?:feedback|comment|comments|suggestion|suggestions)(?: please)?$/.test(s) ||
    /^(?:(?:i )?(?:found|find|report|file|send|submit|log|have)|there s|there is|theres)? ?(?:a |an |another )?(?:bug|bugs|bug report|glitch)(?: report)?(?: please)?$/.test(s) ||
    /^report (?:a )?(?:problem|bug|glitch|issue)$/.test(s)
  );
}

/** Lines that ask for the player's account: SIGN IN, ACCOUNT and the like. They too never reach the world. */
export function asksAccount(line: string): boolean {
  const s = line.toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:(?:open |show |see |delete |make |create )?(?:my |an |the )?account|(?:sign|log) ?(?:in|up|on|out|off)|cloud saves?)(?: please)?$/.test(s);
}

/** Somewhere to come back to once every box is closed: the menu, at the row chosen from it, or the bag. */
type Return = { to: 'menu'; sel: number } | { to: 'bag'; item: string; room: string };

/** How long somebody is away before it is another day when they come back: six hours. */
const NIGHT = 6 * 3600 * 1000;

interface SaveFile {
  v: 1;
  /** The content's save version when this was written. */
  content: number;
  label: string;
  state: GameState;
  /** When it was, by the clock on the wall (Shell.clock), if there was one. */
  at?: number;
  /** What had been earned and learned, and not shown yet. */
  owed?: (Gain | Aside)[];
}

/**
 * A saved game that cannot be taken up: from before the game's story was written anew, from a later
 * build than this one, or not to be made sense of. The words said of each are the content's.
 */
type Unfit = 'oldSave' | 'newerSave' | 'brokenSave';

/** The most silver brought over from a game that cannot be taken up: a few days' bread, and no more. */
const PURSE = 40;

const SLOTS = ['Slot 1', 'Slot 2', 'Slot 3'];
/** Where a game goes that was not the one chosen, when two devices had gone on from the same one (src/sync.ts). Listed only where there are any. */
export const KEPT = Array.from({ length: 9 }, (_, i) => `Kept ${i + 1}`);
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** The longest line that can be typed: a whole sentence. The typing line shows the end of it. */
const MAX_INPUT = 96;
/** Lines of text a box can hold before it must continue on another. */
const BOX_LINES = 13;
/** How many letters go across a box with a face in it. */
export const FACED = 30;

/**
 * Words too long for one box, shared out over several. A box ends where a paragraph or a sentence
 * does, so that no box opens on the tail of a sentence (which, under a speaker's name, reads as if
 * they had said it). Only a sentence too long for a box of its own is broken in the middle.
 */
export function boxed(text: string, rows: number, cols = 32): string[] {
  const out: string[] = [];
  let box = '';
  const fits = (t: string): boolean => wrap(t, cols).length <= rows;
  const flush = (): void => void (box.trim() && out.push(box.trim()), (box = ''));
  for (const [n, para] of text.split(/\n\n+/).entries()) {
    const sentences = para.match(/[^.!?]+(?:[.!?]+["”’')]*|$)\s*/g) ?? [para];
    sentences.forEach((sentence, k) => {
      const joint = !box ? '' : k === 0 && n > 0 ? '\n\n' : '';
      if (fits(box + joint + sentence.trimEnd())) return void (box += joint + sentence);
      flush();
      if (fits(sentence.trimEnd())) return void (box = sentence);
      // A sentence longer than a box: by the line, then.
      const lines = wrap(sentence.trim(), cols);
      for (let i = 0; i < lines.length; i += rows) out.push(lines.slice(i, i + rows).join('\n'));
    });
  }
  flush();
  return out;
}
export const TICK_MS = 50;
/** How many ticks a fire that will not take is seen for, from the spark to the dark. */
const FLARE = 46;
/**
 * Where a telling takes the player off to somewhere else, the picture goes dark on the one place and
 * comes up on the other: how many ticks it takes to go, when it starts to come back, and when it is back.
 */
const VEIL = { gone: 8, back: 11, over: 21 };
/** How far the hero can be put from where they stood, in the same place, and be taken to have walked it. */
const STRIDE = 96;
/** Where the hero was at some moment. */
type Stood = { room: string; player: { x: number; y: number } };
/** Has a telling put the hero somewhere that nobody saw them walk to? */
const apart = (a: Stood, b: Stood): boolean => a.room !== b.room || Math.hypot(a.player.x - b.player.x, (a.player.y - b.player.y) * 2) > STRIDE;
/** What can be asked in a fight that waits, without its costing a moment. */
const FREE = ['look', 'map', 'score', 'inventory', 'examine', 'read', 'help', 'status', 'skills', 'journal', 'quests'];
/** The longest thing said in a fight that can be read while it goes on. */
const PASSING = 110;
/** What makes a moment more than an answer to something done. */
const STAGED = ['big', 'won', 'died', 'choose', 'talk', 'page', 'flare', 'veil', 'room'];
/** How often, in ticks, a game with nothing hunting in it keeps itself. */
const KEEP_EVERY = 100;
/** The most things offered at once. The first ten can be had by a digit key. */
const OFFERS = 16;
/** For how many ticks a number that has just changed still means what it did: less than anybody could have read it in. */
const SETTLE = 6;
/** How near somebody must be to be offered a word with (depth counting double): the player goes up to them to say it. */
const TALK = 84;

/**
 * Something offered as a button: its label, the line it stands for, the digit key that does the
 * same (if it has one), and for a word not ready yet, how many seconds until it is.
 */
export interface Offer {
  label: string;
  line: string;
  key?: string;
  wait?: number;
  /** What a story is waiting for, at its last (Content.wanted). */
  wanted?: true;
  /** Part of something the player has taken up here, which goes before whatever else there is to do. */
  begun?: true;
}

type Gain = Extract<SimEvent, { t: 'gain' }>;
/** Something said in passing that can wait for a quiet moment, and the sound it comes with. */
interface Aside {
  t: 'aside';
  text: string;
  heard?: string;
}
/** Where and when a thing that waits was earned (absent in a game kept before that was noted). */
interface Since { room?: string; at?: number }
/** How long after a box is put away, and after coming into a place, before anything earned is shown (ticks). */
const LULL = 60;
/** How long after the last words of a scene marked as a big one (the effect `big`) nothing is put over it (ticks). */
const MARKED = 600;
/** A breath: after a farewell, or between one of them and the next. */
const PAUSE = 20;
/** How long the player stands about where something was said before it is over: some seconds of nothing. */
const STILLNESS = 160;
/** A line of a page that heads what is under it. */
const HEADS = /^[A-Z][A-Z ]+$/;
/** How long something in passing must have been up to have been read (ticks). */
const GLANCE = 50;
/** What was earned longer ago than this (in ticks of play) is not shown at all: the list of quests has it, marked as new. */
const OLD_NEWS = 6000;
/** How long any of them may be put off for something newer (ticks of play): nothing is to be more than a minute late. */
const PUT_OFF = 500;
/** Fewer points than this are not worth saying anything of: the number itself goes up all the same. */
const FEW = 10;
/** And the longest any one of them is left up: others may be waiting behind it. */
const READ = 200;

/** What stands at a point in the picture, and what pointing at it does. */
type Pointed =
  | { k: 'talk' | 'take' | 'look'; label: string; line: string; x: number; y: number; d: number; eyed?: string }
  | { k: 'fight'; label: string; foe: ActorState };

export class Shell {
  sim: Sim;
  input = '';
  private last = '';
  /** Open boxes, front first. The simulation waits while any is open. */
  modals: Modal[] = [];
  /** Sounds to play, drained by the browser layer. */
  sounds: Cue[] = [];
  /** Buzzes for a phone to give, in milliseconds, drained by the browser layer. */
  buzz: number[] = [];
  /**
   * A blow, felt: how hard the picture shakes (pixels) and until when (in the shell's own ticks),
   * whether it is the player who was hurt (the picture's edge goes red), and how long real time
   * is held still on the blow, in milliseconds.
   */
  jolt = { power: 0, until: 0, hurt: false };
  /** The name of a place just come to, shown large across the picture until the shell's tick `until`. */
  banner: { text: string; until: number } | null = null;
  private stillFor = 0;
  /** In a fight that waits: is the world standing still, for the player to make up their mind? */
  yourMove = false;
  /** Whether there are buttons on the screen for walking, striking and guarding. */
  pads = false;
  /** Ticks still to run of whatever the player has just done. */
  private beat = 0;
  /** A guard raised by a tap, which stays up until what it was raised for has come; and whether that has shown itself yet. */
  private guarding = false;
  private met = false;
  /** A key held down to walk by, that a foe's move has stopped: it must be let go first. */
  private balked = false;
  /** Remarks made at the moment a foe began something, shown once that has been answered. */
  private noteNext: string[] = [];
  /** What a foe was last seen to begin, as it was put. */
  private signed = '';
  /**
   * Moments in play worth counting (a game begun, a room reached, a score, a death), drained by the
   * browser layer, which sends them on if the player allows it. `d` is what it was about: an id.
   */
  beats: { e: 'start' | 'continue' | 'restore' | 'room' | 'score' | 'died' | 'won'; d?: string }[] = [];
  /** How the player has been doing things since the page was opened, for the same purpose. */
  tally = { typed: 0, unparsed: 0, offered: 0, pointed: 0 };
  /** Ticks of the world run since the page was opened. */
  played = 0;
  /** How many of the game's scores had been earned when last looked: the rest are new. */
  private scoredSeen = 0;
  /** The tick and the score of the game the last time it kept itself while nothing was hunting. */
  private keptAt = 0;
  private keptScore = 0;
  /** `stats`: whether anonymous play statistics and crash reports may be sent. */
  /** ... `pause`: in a fight, nothing moves until the player does. */
  /** ... `offered`: whether an account has been offered, which is done once. */
  settings = { sound: true, music: true, tapToWalk: false, stats: true, pause: false, offered: false };
  /** Interface clock (cursor blink, flames). Not part of the simulation. */
  uiTick = 0;
  /** A passing remark shown under the picture, and the interface tick at which it fades. */
  noteText = '';
  noteUntil = 0;
  /** And when it was put up. */
  private noteAt = 0;
  /** A note waiting for the boxes said before it to be read. */
  private noteHeld = '';
  /**
   * The last few lines of play: what the player typed (after a "> ") and what the game said back.
   * Kept only in memory, and sent only with a word the player chooses to send (see `whereabouts`).
   */
  recent: string[] = [];
  private remember(line: string): void {
    this.recent.push(line.length > 400 ? `${line.slice(0, 400)}...` : line);
    if (this.recent.length > 10) this.recent.shift();
  }
  /** What to do once a word sent from the feedback box has been thanked for. */
  private afterFeedback: (() => void) | null = null;

  private showNote(text: string, most = Infinity): void {
    this.noteText = text;
    this.noteAt = this.uiTick;
    // Long enough to read: hints are a sentence, not a word.
    this.noteUntil = this.uiTick + Math.min(most, Math.max(70, text.length * 4));
  }
  /** What a foe has begun is up to be read, and has not landed yet: nothing else is written over it (`noteNext`). */
  private get warned(): boolean {
    return !!this.signed && this.noteText === this.signed && this.uiTick < this.noteUntil && this.sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && a.ai.wind > 0);
  }
  private held = new Set<string>();
  private tapDir: [number, number] = [0, 0];
  private sent: [number, number] = [0, 0];
  private queue: Intent[] = [];
  private acc = 0;
  /** The character being spoken with; their menu reopens after each reply. */
  private talkingTo: string | null = null;
  /** The row last chosen in this conversation, by its label: where the cursor waits when the menu comes back. */
  private talkLast: string | null = null;
  /** Shown once as play begins. The browser layer swaps in wording for touch screens. */
  startHint = 'Arrows walk. Click, press 1-9, or type.';
  /** Put words on the typing line for the player to finish; a touch screen puts them in its own field. */
  prefill: (text: string) => void = (text) => void (this.input = text);
  /** The page has its keyboard up for a line to be typed: the world waits for it. */
  writing = false;
  /** The text the help page is read from. The browser layer swaps in one written for touch screens. */
  helpText = 'help';
  /**
   * A digit pressed on an empty typing line does the thing of that number among those offered
   * (see `suggest`). The browser layer turns this off where the offers are shown without numbers.
   */
  digits = true;

  constructor(private content: Content, private store: Store, private dev = false, private behaviours: Record<string, Behaviour> = {}) {
    this.sim = this.fresh();
    // The room behind the title screen is no room reached: nobody has chosen to play yet.
    this.beats = [];
    try {
      Object.assign(this.settings, JSON.parse(store.get('thanes-quest:settings') ?? '{}'));
    } catch {
      // Unreadable settings are simply ignored.
    }
  }

  /** A world, new or saved, of as much of the game as is here. */
  private world(saved?: GameState): Sim {
    const sim = new Sim(this.content, { seed: 1, saved, behaviours: this.behaviours, scenes: saved && this.waits?.sim?.shared });
    sim.dev = this.dev;
    return sim;
  }

  /** How many times a part of the game has been asked for and not come, since one last did: the browser layer keeps count (src/parts.ts). */
  missed = 0;
  /** Load the page again, for a player who would sooner not wait. */
  reload: (() => void) | null = null;
  /** The box that says so, while the game waits for a part of itself, and whether it owns to any trouble. */
  private waiting: { box: Modal; trouble: boolean } | null = null;
  /** What was chosen before there was a game to do it in. */
  private chosen: (() => void) | null = null;

  /** Is a part of the game wanted now that has not come yet? The world makes no move until it has. */
  private get wanting(): boolean {
    const c = this.content;
    return !!c.partial || lacksUnder(c, this.sim.state.room) || (!c.year && !!c.later && all(this.sim, c.later)) || (!!c.thaw && !c.thaw.turns.length && all(this.sim, c.thaw.begins));
  }

  /** The whole of the game is here, and takes the place of its first part (src/game/front.ts), under whatever is being read. */
  take(content: Content, behaviours: Record<string, Behaviour>): void {
    const { player, flags } = this.sim.state;
    this.content = content;
    this.behaviours = behaviours;
    const beats = this.beats;
    this.sim = this.world();
    this.viewed = null;
    // What a new hero may have been given already: silver from a game too old to take up, and how fights go.
    this.sim.p.gold += player.gold;
    if (flags.gentle !== undefined) this.sim.state.flags.gentle = flags.gentle;
    this.absorb();
    this.beats = beats;
    this.settle();
  }

  /** Put up the word that something is still on its way, or bring it up to date, or put it away. True while the game must wait. */
  private settle(): boolean {
    const w = this.waiting;
    if (!this.wanting) {
      if (w) this.modals = this.modals.filter((m) => m !== w.box);
      this.waiting = null;
      const f = this.chosen;
      this.chosen = null;
      f?.();
      return false;
    }
    if (w && this.modals.includes(w.box) && w.trouble === this.missed > 0) return true;
    // Said only once there is nothing left to read, or something has been chosen that cannot be done yet.
    if (this.modals.some((m) => m !== w?.box) && !this.chosen) return true;
    // (To go on waiting is the first of the two, so that somebody tapping on through what there was to read does not leave.)
    const say = (key: string): string => this.sim.text(key);
    const box: Modal = this.missed
      ? { k: 'list', title: say('partMissed'), items: [say('partWait'), say('partReload')], sel: 0, cancel: false, pick: (i) => i && this.reload?.() }
      : { k: 'msg', text: say('partComing'), stays: true };
    this.modals = [box, ...this.modals.filter((m) => m !== w?.box)];
    this.waiting = { box, trouble: this.missed > 0 };
    return true;
  }

  private fresh(saved?: GameState): Sim {
    const sim = this.world(saved);
    // What the player's hands were doing is no part of a saved game. A save made in mid-stride
    // (every room is entered walking) would otherwise walk on by itself when taken up again.
    if (saved) {
      sim.p.mdx = sim.p.mdy = 0;
      sim.p.blocking = false;
    }
    this.held.clear();
    this.queue = [];
    this.sent = [0, 0];
    this.tapDir = [0, 0];
    this.bound = null;
    this.errand = null;
    this.modals = [];
    this.viewed = null;
    this.afterBoxes = [];
    this.input = '';
    this.talkingTo = null;
    this.after = [];
    this.banner = null;
    this.stillFor = 0;
    this.sim = sim;
    this.waits = null;
    this.gains = [];
    this.renownShown = this.renown;
    [this.levelShown, this.levelLit] = [sim.p.level, 0];
    this.waitingTurn = [];
    this.telling = null;
    this.parted = -1;
    this.cameIn = this.uiTick;
    this.cameTo = this.sim.state.room;
    this.grew = null;
    this.big = null;
    this.scoredSeen = sim.state.scored.length;
    this.keptAt = sim.state.tick;
    this.keptScore = sim.state.score;
    // Whatever was said under the picture belonged to the game just left: name where this one is.
    this.noteText = sim.placeName();
    this.noteUntil = this.uiTick + 60;
    // A game taken up again, perhaps a day later: one line of where the story had got to.
    const story = saved && Object.values(this.content.quests).find((q) => q.main && Number(sim.state.flags[questKey(q.id)] ?? 0) > 0 && Number(sim.state.flags[questKey(q.id)]) < q.done);
    // (Not in the middle of something: whoever is about has the first claim on them.)
    if (story && !this.fell && !sim.rs.actors.some((a) => hostile(sim, a))) {
      const all = sim.fill(story.stages[Number(sim.state.flags[questKey(story.id)])]);
      // (Where there is a board of quests to hand, with the rest of it, the first sentence is enough.)
      this.showNote(`${sim.placeName()}. ${story.name}: ${this.boards ? all.replace(/([.!?])\s.*$/s, '$1') : all}`, 440);
    }
    this.fell = false;
    if (!saved) this.message(this.content.intro);
    this.absorb();
    return sim;
  }

  /** The opening screen: the game's name over the first room, and a choice of how to start. */
  showTitle(): void {
    // A save from before the first step is no game at all (older builds wrote one on opening).
    // Should the latest not be fit to take up, the next best is offered in its place.
    const unfit = this.unfit('auto');
    const slot = unfit ? (['safe', ...SLOTS].find((id) => this.read(id)) ?? 'auto') : 'auto';
    const saved = this.read(slot);
    const auto = saved && saved.state.tick > 0 ? saved : null;
    this.waits = auto ? { slot } : null;
    this.melted = null;
    const items = ['Begin a new saga', ...(auto ? [`Continue: ${auto.label}`] : unfit ? [this.sim.text(`${unfit}Row`)] : [])];
    const [sel, sign] = [items.length - 1, this.account.on && !this.account.email ? items.push(this.sim.text('accountTitle')) - 1 : -1];
    this.title = {
      k: 'list', title: this.content.tagline, items, sel, cancel: false, banner: this.content.title.toUpperCase(), front: true, ...(sign > 0 ? { quiet: [sign] } : {}),
      pick: (i) => {
        if (i === sign) return this.openAccount(() => this.showTitle());
        if (i === 0) return void this.beats.push({ e: 'start' });
        this.chosen = () => {
          if (auto && this.restore(slot)) {
            this.beats.push({ e: 'continue' });
            this.back = { night: !!this.clock && !!auto.at && this.clock() - auto.at > NIGHT };
          }
          else this.afresh(slot);
        };
        this.settle();
      },
    };
    this.modals.unshift(this.title);
  }
  private title: Modal | null = null;
  /** Is the title showing, or waiting behind something opened from it? */
  get atTitle(): boolean {
    return !!this.title && (this.modals.includes(this.title) || (this.modal?.k === 'account' && this.sim.state.tick === 0));
  }

  /** What the title offers has changed while it was up: a game has come from the player's account, or there are accounts to be had. */
  retitle(): void {
    const at = this.title ? this.modals.indexOf(this.title) : -1;
    if (at < 0) return;
    const before = this.modals.slice(0, at);
    this.modals.splice(0, at + 1);
    this.showTitle();
    this.modals.unshift(...before);
  }

  private waits: { slot: string; sim?: Sim | null } | null = null;
  /** The game that waits to be taken up while the title is showing, if there is one: so that its picture can be made ready (src/ahead.ts). */
  get awaited(): Sim | null {
    const w = this.waits;
    const m = this.modal;
    if (!w || m?.k !== 'list' || !m.front) return null;
    if (w.sim === undefined)
      try {
        w.sim = null;
        w.sim = new Sim(this.content, { seed: 1, saved: this.read(w.slot)?.state, behaviours: this.behaviours });
      } catch {
        // (What is wrong with it is said when it is taken up.)
      }
    return w.sim ?? null;
  }

  /**
   * A saved game that cannot be taken up: say so, and why, and offer a new start with what can be
   * brought over from it. The old one is kept (see `put`).
   */
  private afresh(slot: string): void {
    const had = this.purse(slot);
    const rows = [had ? this.sim.text('beginWith').replace('%d', String(had)) : 'Begin a new saga', 'Back'];
    this.list(this.sim.text('beginAgain'), rows, (i) => {
      if (i) return this.showTitle();
      this.restart();
      this.sim.p.gold += had;
    }, false);
    // What was up already (how a new saga begins) stays behind it, for whoever goes back.
    const behind = this.modals;
    this.modals = [];
    this.message(this.sim.text(this.unfit(slot) ?? 'brokenSave'));
    this.modals.push(...behind);
  }

  /** The silver in the purse of a saved game that cannot be taken up, as much of it as a new hero may start with. */
  private purse(slot: string): number {
    try {
      const gold = Number(JSON.parse(this.store.get(`thanes-quest:save:${slot}`) ?? 'null')?.state?.player?.gold);
      return Math.max(0, Math.min(PURSE, Math.floor(gold))) || 0;
    } catch {
      return 0;
    }
  }

  get modal(): Modal | undefined {
    return this.modals[0];
  }

  /** The game as it stood when the words now showing were said. */
  private viewed: { at: GameState; sim: Sim } | null = null;

  /**
   * The game as the picture has it: while a box is being read, as things stood when its words were
   * said; otherwise as they stand. A story told over several boxes happens a box at a time, as the
   * player reads it, though it was all done in the one tick.
   */
  get view(): Sim {
    const title = this.titled();
    if (title) return title;
    const at = this.modals.find((m) => m.at)?.at;
    if (!at) return this.sim;
    if (this.viewed?.at !== at) this.viewed = { at, sim: this.sim.asOf(at) };
    return this.viewed.sim;
  }

  /** The picture behind the title, for whoever has ended the winter: the same place, as it is by now in the game that waits for them. */
  private melted: { content: Content; sim: Sim | null } | null = null;
  private titled(): Sim | null {
    const m = this.modal;
    if (!this.waits || m?.k !== 'list' || !m.front) return null;
    if (this.melted?.content !== this.content) {
      const was = this.read(this.waits.slot)?.state;
      this.melted = { content: this.content, sim: null };
      if (was) {
        const sim = new Sim(this.content, { seed: 1, behaviours: this.behaviours });
        Object.assign(sim.state.flags, was.flags);
        sim.state.tick = was.tick;
        if (this.content.calm && all(sim, this.content.calm)) this.melted.sim = sim;
      }
    }
    return this.melted.sim;
  }

  /** What waits for every box to have been read: the sound of a door gone through after the last words, the name of the place it leads to. */
  private afterBoxes: (() => void)[] = [];

  /** Let the box now showing be heard, if there is anything to hear. */
  private cueUp(): void {
    const m = this.modal;
    const cues = m ? m.cues : this.afterBoxes;
    // (What is heard, or named, as somewhere else is come to waits until it can be seen.)
    if (!cues?.length || this.leaving) return;
    if (m) m.cues = undefined;
    else this.afterBoxes = [];
    for (const f of cues) f();
  }

  /** A fire that caught where none will burn, for as long as the picture is showing it lie down. */
  private flare: { x: number; y: number; up: number; at: number } | null = null;

  /** That fire as it is just now: up, then pressed flat, then nothing. */
  get flaring(): Flame | null {
    const f = this.flare;
    const t = f ? this.uiTick - f.at : FLARE;
    if (!f || t >= FLARE) return null;
    const size = t < 8 ? (t + 1) / 8 : t > FLARE - 10 ? (FLARE - t) / 10 : 1;
    return { x: f.x, y: f.y, up: f.up, size: 0.9 * size, flat: Math.max(0, Math.min(1, (t - 16) / 8)) };
  }

  /** Is the box now up still holding back, while the picture shows something? */
  get late(): boolean {
    const m = this.modal;
    return m?.k === 'msg' && !!m.late && (m !== this.shown || this.uiTick - this.shownAt < m.late);
  }

  /** When the last box was put away, if it left the hero somewhere other than where it was read. */
  private lifting = -99;
  /** Ticks since the picture began to go dark, or -1. */
  get dimming(): number {
    const m = this.modal;
    const t = !m ? this.uiTick - this.lifting : m.k !== 'msg' || !m.veil ? -1 : m === this.shown ? this.uiTick - this.shownAt : 0;
    return t < VEIL.over ? t : -1;
  }
  /** Is the picture still of the place being left? It is kept as it was last drawn, and only goes dark. */
  get leaving(): boolean {
    return this.dimming >= 0 && this.dimming < VEIL.gone;
  }
  /** How dark the picture is, from one place to another: 0 is not at all. */
  get veil(): number {
    const t = this.dimming;
    return t < 0 ? 0 : Math.min(1, (t + 1) / VEIL.gone, (VEIL.over - t) / (VEIL.over - VEIL.back));
  }

  /** The box showing, and when it came up. */
  private shown: Modal | undefined;
  private shownAt = 0;

  /**
   * True for a moment after a box comes up: a tap then was meant for whatever was there before
   * it, a box just answered or the picture, and must not choose anything in this one.
   */
  get justShown(): boolean {
    // (Nothing came before the title that a tap could have been meant for.)
    return this.uiTick >= 10 && (this.modal !== this.shown || this.uiTick - this.shownAt < 8);
  }

  /** Show a message, split across several boxes if it is long. */
  message(text: string, who?: string, at?: GameState): void {
    this.remember(who ? `${who}: ${text}` : text);
    const faces = facesHere();
    const sim = at ? this.sim.asOf(at) : this.sim;
    const face = faces?.of(sim, who, text) ?? undefined;
    // (A face takes up some of the width of a box drawn in the picture; the page has a place of its own for it.)
    const cols = face && !this.pads ? FACED : 32;
    const parts = wrap(text, cols).length <= BOX_LINES ? [text] : boxed(text, BOX_LINES, cols);
    parts.forEach((part, i) => {
      const box: Modal = { k: 'msg', text: part, who, ...(parts.length > 1 ? { more: i < parts.length - 1 } : {}) };
      // Each part of something long is said with the face that goes with it, if anybody speaks in it.
      const now = parts.length > 1 && face ? faces!.of(sim, face.name, part) : face;
      if (now && (who || part.includes('"'))) box.face = now;
      this.modals.push(box);
    });
  }

  /** A page to read, over as many boxes as it takes. A line that is only "\f" starts a new box. */
  private pageOut(title: string, lines: string[], heads: number[] = [], board?: Board): void {
    this.remember(`[${title}]`);
    if (board && this.boards) return void this.modals.push({ k: 'page', title, lines, board });
    const PAGE = BOX_LINES - 1;
    const boxes: { text: string; head: boolean }[][] = [[]];
    /** Does this line head what comes after it? */
    const heading = (n: number): boolean => HEADS.test(lines[n]) || (!!lines[n] && !lines[n].startsWith('  ') && !!lines[n + 1]?.startsWith('  '));
    // Nothing in this box yet but headings: whatever they head begins in it, however long it is.
    let bare = true;
    lines.forEach((l, n) => {
      if (l === '\f') return void (boxes[boxes.length - 1].length && boxes.push([]), (bare = true));
      const wrapped = l ? wrap(l, 34) : [''];
      // A paragraph that would run over into the next box starts in it instead, if it fits there whole;
      // and so does what heads one, so that no name is left at the foot of a box with what it names in the next.
      let need = wrapped.length;
      for (let k = n; need <= PAGE && k + 1 < lines.length && (heading(k) || (k > n && !lines[k])); k++) need += lines[k + 1] ? wrap(lines[k + 1], 34).length : 1;
      const room = PAGE - boxes[boxes.length - 1].length;
      if (!bare && (need <= PAGE ? need : wrapped.length) > room && wrapped.length <= PAGE) boxes.push([]), (bare = true);
      for (const text of wrapped) {
        if (boxes[boxes.length - 1].length >= PAGE) boxes.push([]);
        boxes[boxes.length - 1].push({ text, head: heads.includes(n) });
      }
      bare &&= !l || heading(n);
    });
    // A box with nothing in it but blank lines is no box at all.
    const full = boxes.filter((b) => b.some((l) => l.text));
    (full.length ? full : boxes.slice(0, 1)).forEach((box, i, all) => {
      // A page should not open on a blank line.
      while (box.length > 1 && !box[0].text) box.shift();
      const hs = box.flatMap((b, j) => (b.head ? [j] : []));
      this.modals.push({ k: 'page', title, lines: box.map((b) => b.text), more: i < all.length - 1, ...(hs.length ? { heads: hs } : {}) });
    });
  }

  /** What the story is waiting for here, if this is where it ends (Content.wanted). */
  get wanted(): NonNullable<Content['wanted']>[number] | undefined {
    return this.content.wanted?.find((w) => all(this.sim, w.if));
  }

  private asking = { at: -99, who: new Set<string>() };
  /** Everybody with something to ask of the player that they have not heard yet, reckoned now and then. */
  get askers(): Set<string> {
    if (Math.abs(this.uiTick - this.asking.at) >= 20) this.asking = { at: this.uiTick, who: this.wanted ? new Set() : askers(this.sim) };
    return this.asking.who;
  }

  /** Set by a screen that lays out the quests and the feats itself, and shows what is earned as it is earned. */
  boards = false;
  /** Things earned and to be shown now, drained by such a screen. */
  gains: Gain[] = [];
  /** What has been earned, learned or is worth knowing, and waits for a quiet moment to be shown. */
  private waitingTurn: ((Gain | Aside) & Since)[] = [];
  /** What was last taken from there and put into words, and when: walked away from at once, it was not read, and waits again. */
  private telling: { told: (Gain | Aside)[]; at: number } | null = null;
  /** When a conversation last came to its end by a farewell (uiTick). */
  private parted = -1;
  /** When the player came into this place (uiTick). */
  private cameIn = 0;
  /** And which it was: until that has been told, nothing is known of where they are. */
  private cameTo = '';
  /** What a step up in renown has just made stronger, for the bars to show it. */
  grew: { pool: 'health' | 'stamina' | 'mana'; until: number } | null = null;
  /** Not before this (uiTick) is the next of them shown, so that each can be read. */
  private nextTurn = 0;
  /** A scene that has been told, the room it ended in, and how long after its last box nothing is put over it. */
  private big: { room: string; lull: number; until: number } | null = null;

  /**
   * Is a big scene being played out, or only just over? One is marked so in the content, by what is
   * so while it goes on (`Content.big`) or as it is told (the effect `big`), or it is anything told
   * in three boxes or more; and so is wherever nobody jokes (`Content.grave`), and the road the dead
   * walk. Until the player walks away from it, or it has had time to settle, no mark is put on a
   * button; and nothing earned is shown then or for some way after (see `between`).
   */
  get hushed(): boolean {
    const { sim } = this;
    if (this.big && this.big.room === sim.state.room && this.uiTick < this.big.until) return true;
    const at = cellOf(this.content, sim.state.room);
    if (at && onDeadRoad(this.content, at[0], at[1]) && !sim.atRest()) return true;
    return [...(this.content.big ?? []), ...(this.content.grave?.when ?? [])].some((c) => all(sim, c));
  }

  /**
   * Is this a quiet beat: between one thing and the next, with nothing being said or done that a
   * word about something else would come over? The end of a talk is one, and so is walking on from
   * wherever something was last said, into the next place or only a few steps; and so are some
   * seconds of nothing at all. Only then is anything earned, learned or explained put over the
   * picture: never over a scene (`hushed`), or where a story waits on the player (`wanted`), or with
   * something hunting them.
   */
  get between(): boolean {
    const { sim } = this;
    if (this.modal || this.talkingTo || this.hushed || this.wanted || this.input || this.cameTo !== sim.state.room) return false;
    if (this.pressed() || !/^(?:walk|idle)$/.test(sim.p.act) || this.watched) return false;
    const quiet = this.uiTick - Math.max(this.closed, this.cameIn);
    if (this.parted === this.closed && this.cameIn < this.closed) return quiet >= PAUSE / 2;
    return quiet >= (this.openRoad || this.settled ? LULL : STILLNESS);
  }

  /**
   * Is nothing being said, or played out, or waited for, that something earned would come over? What
   * has been given its turn may still have to wait for this before it is on the screen, or go from it
   * early: a scene can begin in between.
   */
  get quiet(): boolean {
    return !this.modal && !this.talkingTo && !this.hushed && !this.wanted;
  }

  /**
   * Is somebody after the player, or near enough and awake enough that they soon may be? Whoever has
   * fallen back to their own ground in the middle of a fight has not finished with it.
   */
  private get watched(): boolean {
    const { sim } = this;
    return sim.rs.actors.some((a) => threat(sim, a) || (a.act !== 'sit' && hostile(sim, a) && !atPeace(sim, a) && Math.hypot(a.x - sim.p.x, (a.y - sim.p.y) * 2) < Math.max(0, a.ai.post) + 50));
  }

  /** The next of what has been earned, for a screen that shows it with a card of its own (`boards`). */
  nextGain(): Gain | undefined {
    return this.gains.length && this.quiet && !this.watched ? this.gains.shift() : undefined;
  }

  /** The player's renown as the bar over the picture has it. It does not go up in the middle of a scene, either. */
  renownShown = 0;
  /** And so with their level; and until when (uiTick) it is lit, having just gone up. */
  levelShown = 1;
  levelLit = 0;

  /** The player has just died, and is about to try that again. */
  private fell = false;

  /** Is this a stretch of country with no name of its own, that nobody was sent to, with nobody in it? */
  private get openRoad(): boolean {
    const { sim } = this;
    if (sim.room.scene.kind !== 'outdoor' || named(sim, sim.state.room) || sim.sentTo()) return false;
    return !sim.rs.actors.some((a) => a.act !== 'dead' && (a.kind === 'npc' || this.content.enemies[a.ref]?.ai !== 'prey'));
  }

  /** Where the player stood when the last box was read. */
  private spot: { room: string; x: number; y: number } | null = null;

  /** A box or a menu is put away: when, and where the player stood. */
  private putAway(m?: Modal): void {
    // The last of a telling, that left the player somewhere else: the picture goes dark on the way there.
    if (!this.modal && m?.k === 'msg' && m.at && apart(m.at, this.sim.state)) this.lifting = this.uiTick;
    this.closed = this.uiTick;
    this.spot = { room: this.sim.state.room, x: this.sim.p.x, y: this.sim.p.y };
  }

  /** Has the player walked away from whatever was last said? Until then no mark is put on a button. */
  get settled(): boolean {
    const { state, p } = this.sim;
    if (this.modal || this.talkingTo || this.hushed) return false;
    return !this.spot || this.spot.room !== state.room || Math.hypot(p.x - this.spot.x, (p.y - this.spot.y) * 2) > 48;
  }

  /** The player's renown: the same number wherever it is shown. */
  get renown(): number {
    return renown(this.sim).points;
  }

  /** What comes before, and after, the name of a quest in the news that it has been taken up. */
  private get newQuest(): string[] {
    return (this.content.text.questStart ?? 'New quest: %s.').split('%s');
  }

  /** And before the name of one that is finished. */
  private get questOver(): string {
    return (this.content.text.questDone ?? 'Quest complete: %s.').split('%s')[0];
  }

  /** What waits to be shown, but for the points that go with it: a point or two is not worth a word. */
  private get worthSaying(): (Gain | Aside)[] {
    return this.waitingTurn.filter((e) => e.t === 'aside' || e.k !== 'points');
  }

  /** The next of what waits is shown, at the first quiet beat there is, and one at a time. */
  private takeTurn(): void {
    if (this.noteHeld || this.noteNext.length || this.gains.length) return;
    if (this.uiTick < Math.max(this.nextTurn, Math.min(this.noteUntil, this.noteAt + READ), this.banner?.until ?? 0) || !this.between) return;
    const { tick } = this.sim.state;
    // (Nor is a quest that is already over news as a new one.)
    const over = new Set(tasks(this.sim).done.map((t) => this.newQuest.join(t.name)));
    // Points, feats and quests taken up that nobody was there to be told of go by; what makes the player stronger, or explains something, does not.
    this.waitingTurn = this.waitingTurn.filter((e) => (e.t === 'gain' ? e.k === 'rank' : !e.text.startsWith(this.newQuest[0])) || (tick - (e.at ?? tick) < OLD_NEWS && !(e.t === 'aside' && over.has(e.text))));
    const ring = (s: string): void => void (this.settings.sound && this.sounds.push({ s, vol: 1, pan: 0, k: 1 }));
    // Points come together, along with whatever else is shown: they are a number going up, and hold nothing else back.
    const points = this.waitingTurn.reduce((n, e) => n + (e.t === 'gain' && e.k === 'points' ? e.points : 0), 0);
    if (points >= FEW) {
      this.waitingTurn = this.waitingTurn.filter((e) => e.t === 'aside' || e.k !== 'points');
      ring('score');
      if (this.boards) this.gains.push({ t: 'gain', k: 'points', points });
    }
    const q = this.worthSaying as ((Gain | Aside) & Since)[];
    if (!q.length) return;
    // Feats come together too; of steps up, only the last has anything to say.
    const earned = (k: Gain['k']): boolean => q.some((e) => e.t === 'gain' && e.k === k);
    const [before, after] = this.newQuest;
    // What is new to do, or done, first; then what has got stronger, or can be of use; and remarks last,
    // unless they have been put off for others long enough.
    const late = (x: Since): boolean => tick - (x.at ?? tick) > PUT_OFF;
    const first = (x: Aside & Since): number => (late(x) ? -1 : x.text.startsWith(before) || x.text.startsWith(this.questOver) ? 0 : x.heard || x.text.startsWith('Tip:') ? 1 : 2);
    const asides = q.filter((x): x is Aside & Since => x.t === 'aside').sort((a, b) => first(a) - first(b));
    const kind = asides[0] && first(asides[0]) <= 0 && !q.some((e) => e.t === 'gain' && late(e)) ? undefined : earned('rank') ? 'rank' : q.some((e) => e.t === 'aside') ? undefined : 'feat';
    if (!kind) {
      // Quests taken up one after another are told together, however far apart they were.
      const taken = asides.filter((x) => x.text.startsWith(before) && x.text.endsWith(after));
      const e = asides[0];
      const together = taken.length > 1 && taken.includes(e) ? taken : [e];
      this.waitingTurn = this.waitingTurn.filter((x) => !together.includes(x as Aside));
      if (e.heard) ring(e.heard);
      this.telling = { told: together, at: this.uiTick };
      this.showNote(together.length > 1 ? this.sim.text('questsStart', together.map((x) => x.text.slice(before.length, -after.length)).join(', ')) : e.text, READ);
      this.nextTurn = this.noteUntil + PAUSE;
      return;
    }
    const same = q.filter((e): e is Gain => e.t === 'gain' && e.k === kind);
    this.waitingTurn = this.waitingTurn.filter((e) => !same.includes(e as Gain));
    const e: Gain = { ...same[same.length - 1] };
    if (kind !== 'rank') e.points = same.reduce((n, g) => n + g.points, 0);
    else e.did = same.map((g) => g.did).filter(Boolean).join(' ');
    if (e.pool) this.grew = { pool: e.pool, until: this.uiTick + READ };
    if (kind === 'feat' && same.length > 1) [e.name, e.did] = [same.map((g) => g.name).join(', '), undefined];
    ring('level');
    // (A screen with a card for these leaves the line under the picture free for the next.)
    this.nextTurn = this.uiTick + (this.boards ? 24 : READ / 2) + PAUSE;
    if (this.boards) return void this.gains.push(e);
    this.telling = { told: same, at: this.uiTick };
    if (kind === 'feat') this.showNote(this.sim.text(e.did ? 'featDone' : 'featsDone', e.name).replace('%d', e.did ?? '').replace('%n', String(e.points)), READ);
    else this.showNote(this.sim.text('rankUp', inText(e.name!)).replace('%d', e.did ?? '').trim(), READ);
  }

  private list(title: string, items: string[], pick: (i: number) => void, cancel = true): void {
    this.modals.unshift({ k: 'list', title, items, sel: 0, pick, cancel });
  }

  // -------------------------------------------------------------------------------------------
  // Time

  /** Advance by real milliseconds; runs as many fixed ticks as fit. */
  advance(ms: number): void {
    // A blow that lands holds the world still for a heartbeat, so that it is felt.
    if (this.stillFor > 0) {
      const used = Math.min(this.stillFor, ms);
      this.stillFor -= used;
      ms -= used;
    }
    this.acc += Math.min(250, ms);
    while (this.acc >= TICK_MS) {
      this.acc -= TICK_MS;
      this.tick();
    }
  }

  /** How long until the next tick, in real milliseconds. */
  get due(): number {
    return this.stillFor + TICK_MS - this.acc;
  }

  tick(): void {
    this.uiTick++;
    if (this.modal && this.big && this.uiTick <= this.big.until) this.big.until = this.uiTick + this.big.lull;
    if (this.waitingTurn.length) this.takeTurn();
    if (this.renownShown !== this.renown && this.quiet) this.renownShown = this.renown;
    const { level } = this.sim.p;
    if (this.levelShown !== level && this.quiet) [this.levelShown, this.levelLit] = [level, this.uiTick + READ];
    if (this.modal !== this.shown) [this.shown, this.shownAt] = [this.modal, this.uiTick];
    this.cueUp();
    if ((this.waiting || !this.modal) && this.settle()) return;
    if (!this.modal && this.dimming >= 0) return;
    if (this.back && !this.modal) {
      // Once the story is over, the country has gone on while the player was away from it.
      const told = countryOf(this.sim)?.back(this.sim, this.back.night);
      this.back = null;
      this.absorb();
      if (told) this.showNote(told);
    }
    // The name of a place waits behind a box, and is shown once there is a picture to show it across.
    if (this.modal && this.banner) this.banner.until = this.uiTick + 70;
    if (this.noteHeld && this.modal?.k !== 'msg') {
      this.showNote(this.noteHeld);
      this.noteHeld = '';
    }
    if (this.modal) return;
    // What was said over a foe's move is told once that has been dealt with.
    if (this.noteNext.length && (this.uiTick >= this.noteUntil || (this.noteText === this.signed && !this.warned && this.uiTick > this.noteAt + 12))) this.showNote(this.noteNext.splice(0).slice(-2).join(' '));
    // Something opened from the menu or the bag is done with: back to where it was opened from.
    this.resume();
    if (this.modal) return;
    this.offerAccount();
    if (this.modal) return;
    // Mid-conversation, with the last reply read: offer what else can be said.
    if (this.talkingTo && !this.queue.length && !this.errand) {
      this.openTalk();
      if (this.modal) return;
    }
    // While a line is being typed the world waits for it, as the old typing adventures did: nobody
    // should be eaten halfway through a word.
    if (this.input && this.sim.state.tick > 0) return;
    // The same with a phone's keyboard up and nothing on the line yet, unless something said is still being done.
    if (this.writing && this.sim.state.tick > 0 && !this.queue.length && !this.busy) return;
    if (this.still()) return;
    const [dx, dy] = this.balked ? [0, 0] : this.direction();
    if (dx !== this.sent[0] || dy !== this.sent[1]) {
      this.queue.push({ t: 'move', dx, dy });
      this.sent = [dx, dy];
    }
    const intents = this.queue;
    this.queue = [];
    const first = this.sim.state.tick === 0;
    this.played++;
    if (this.beat > 0) this.beat--;
    this.sim.live = !!this.content.fight && !this.settings.pause;
    this.sim.step(intents);
    this.absorb();
    this.fought();
    if (this.sim.state.score !== this.keptScore || this.sim.state.tick - this.keptAt >= KEEP_EVERY) this.keep();
    if (first && this.startHint) {
      this.noteText = this.startHint;
      this.noteUntil = this.uiTick + 160;
    }
  }

  /**
   * A fight runs on by itself, unless the player has asked (in Settings) for it to pause: then the
   * world moves only when they do. With something after them, and nothing being done about it, it stands still, for as long as
   * they like to look at it. Whatever they do runs its course, or until a foe begins something new.
   */
  private still(): boolean {
    this.yourMove = this.mayWait();
    const f = this.sim.state.flags;
    const { fight } = this.content;
    // The first fight there is begins with a word on how they go, whichever kind it is.
    const first = !!fight && !f['hint.fight'] && (this.yourMove || (!this.settings.pause && fightOn(this.sim).length > 0));
    // Whatever was last said of the fight stays to be read for as long as it stands still.
    if (this.yourMove) this.noteUntil = Math.max(this.noteUntil, this.uiTick + 2);
    if (first) {
      f['hint.fight'] = true;
      this.message(this.settings.pause ? `${fight.words.waits}\n\n${fight.words.how}` : fight.words.how);
    }
    return this.yourMove || first;
  }
  /** The player has stepped aside, and nothing has begun anything new since. */
  private stepped = false;
  private mayWait(): boolean {
    const sim = this.sim;
    const p = sim.p;
    if (!this.settings.pause || !this.content.fight || this.beat > 0 || this.queue.length || p.dead || p.act === 'swing' || p.next || p.slip) return false;
    // Out of the way of a blow that is still on its way: that is an answer, and is given its time.
    if (this.stepped && p.cd.asided > 0 && fightOn(sim).some((a) => a.ai.atk > 0)) return false;
    if (this.bound || this.errand || this.rush || (!this.balked && (this.held.size || this.tapDir[0] || this.tapDir[1]))) return false;
    return !sim.rs.shots.some((s) => s.drop === undefined && !((s.held ?? 0) > 0)) && fightOn(sim).length > 0;
  }

  /**
   * After each tick of a fight. A guard put up by a tap comes down once it has met what it was for.
   * And where fights pause, something new begun by a foe stops whatever the player was in the middle
   * of, so that it can be answered.
   */
  private fought(): void {
    if (!this.content.fight) return;
    const sim = this.sim;
    const foes = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead');
    const begun = this.settings.pause && foes.some((a) => a.ai.sign === sim.state.tick);
    if (sim.p.slip) this.stepped = true;
    if (begun) this.stepped = false;
    const coming = foes.some((a) => a.ai.atk > 0 || a.ai.draw > 0) || sim.rs.shots.some((s) => s.from === 'enemy' && s.drop === undefined);
    if (this.guarding) {
      this.met ||= coming;
      // (Whoever walks off, or strikes, has done with it.)
      const left = !this.settings.pause && (sim.p.act === 'swing' || ((this.sent[0] || this.sent[1]) && this.uiTick - this.guardAt > 12));
      if (begun || left || this.beat <= 0 || (this.met && !coming)) {
        this.guarding = this.met = false;
        this.beat = 0;
        this.queue.push({ t: 'block', on: false });
      }
    }
    if (!begun) return;
    delete sim.p.next;
    this.beat = 0;
    this.bound = this.errand = this.rush = null;
    this.tapDir = [0, 0];
    this.balked = this.held.size > 0;
  }

  /** Give what the player has just done its time, in a fight. */
  private takes(ticks: number): void {
    if (this.settings.pause && fightOn(this.sim).length) this.beat = Math.max(this.beat, ticks);
  }

  /**
   * Somewhere in the picture the player has pointed at and is walking to: the paces still to
   * take, which way to keep on once they are taken (off the edge of the picture), and how long
   * the walk has lasted and made no headway.
   */
  private bound: {
    x: number; y: number; paces: Pace[]; i: number; on: [number, number] | null; ticks: number; stuck: number; lastX: number; lastY: number; careful?: boolean;
    /** Planned round something that moves (one of the dead walking north): planned again now and then. */
    wary?: boolean;
    /** Waiting, as near as it is wise to go, for something in the way to go by; and whether that has been said. */
    hold?: boolean; told?: boolean;
    /** The door the walk is for, by its place in the room's list, and whether it began on that door's threshold. */
    door?: number; from?: boolean;
    /** Asked for by a typed line, which is not answered until the walk is over. */
    typed?: boolean;
  } | null = null;

  /**
   * Walk to a point in the picture, round whatever is in the way, or as near as the ground
   * allows. Pointing at the edge of the picture walks off it. Doors, and ground where something
   * happens to whoever steps on it, are only walked into when they are what was pointed at.
   */
  walkTo(x: number, y: number, typed = false, doorAt?: number, side?: 'n' | 's' | 'e' | 'w'): void {
    if (this.modal || this.content.partial) return;
    this.errand = null;
    const p = this.sim.p;
    const ways: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    let off = side ?? this.edgeAt(x, y);
    // Pointing anywhere on a door means its threshold.
    const doors = this.sim.room.doors ?? [];
    const onDoor = doors.findIndex((d) => x >= d.x0 - 6 && x <= d.x1 + 6 && y >= d.y0 - 40 && y <= d.y1 + 4);
    // Indoors, the edge of the picture is a wall: pointing at it means the way out, by the nearest door (or the one pointed at).
    if (onDoor < 0 && off && !side && doorAt === undefined && this.sim.room.scene.kind === 'indoor' && !this.sim.room.exits?.[off] && doors.length) {
      const near = doors.map((d, i) => ({ i, d: all(this.sim, d.if) ? Math.hypot((d.x0 + d.x1) / 2 - p.x, (d.y0 + d.y1) / 2 - p.y) : 999 })).sort((a, b) => a.d - b.d)[0];
      doorAt = near.i;
      off = null;
    }
    const on: [number, number] | null = off ? ways[off] : null;
    // (A walk off one side, though, goes by the doors and not into them.)
    const at = doorAt ?? (side ? -1 : onDoor);
    const door = doors[at];
    if (door) [x, y] = [Math.round((door.x0 + door.x1) / 2), Math.round((door.y0 + door.y1) / 2)];
    const from = !!door && p.x >= door.x0 && p.x <= door.x1 && p.y >= door.y0 && p.y <= door.y1;
    this.bound = { x, y, paces: [], i: 0, on: door ? null : on, ticks: 0, stuck: 0, lastX: p.x, lastY: p.y, typed, ...(door ? { door: at, from } : {}) };
    this.plan();
  }

  /**
   * Which side of the picture pointing at this spot walks off: near either side or the foot of
   * it, or above the ground at its far edge. Up there, only open sky, the far country or the
   * ground itself are the way on: a building, a tree or a wall standing in the scene is a thing
   * pointed at, and the walk goes only as near to it as the ground allows.
   */
  edgeAt(x: number, y: number): 'n' | 's' | 'e' | 'w' | null {
    const sc = this.sim.scene();
    if (x < 12) return 'w';
    if (x > PW - 13) return 'e';
    if (y >= footOf() - 7) return 's';
    if (y > sc.walkTop + 3) return null;
    const foot = sc.pri[Math.max(0, Math.min(PH - 1, y)) * PW + Math.max(0, Math.min(PW - 1, x))];
    return foot === 0 || foot <= sc.walkTop + 6 ? 'n' : null;
  }

  /** The door a point in the picture is on: anywhere on its leaf or its threshold. */
  private doorAt(x: number, y: number): DoorDef | undefined {
    return (this.sim.room.doors ?? []).find((d) => x >= d.x0 - 6 && x <= d.x1 + 6 && y >= d.y0 - 40 && y <= d.y1 + 4);
  }

  /**
   * Who or what is drawn at a point in the picture. Somebody comes before a door they stand in
   * front of, and a door before the things about it, so that pointing at a door still goes
   * through it. Scenery that can be seen from anywhere (snow, sky, the far trees) is nothing to
   * point at: its place in the picture is only somewhere to hang its description. Nor is
   * anything in the dark. A finger (`loose`) covers more of the picture than a mouse's point,
   * so for one, a figure or a thing is reckoned a little bigger than it is drawn.
   */
  private under(x: number, y: number, loose = false): Pointed | null {
    const w = loose ? 1.5 : 1;
    const low = loose ? 10 : 4;
    const high = loose ? 6 : 0;
    const sim = this.sim;
    const c = this.content;
    if (sim.isDark()) return null;
    // People, and creatures that mean harm, by the room their figures take up: the nearest, if figures overlap.
    // With a bow in hand, so is game: to point at a deer is to shoot at it, and not to walk up to it.
    // It has to be hit on, though: a thumb that is only near a bird means the ground it is on.
    const bow = c.items[sim.p.weapon ?? '']?.kind === 'bow';
    let who: ActorState | null = null;
    for (const a of sim.rs.actors) {
      const spec = a.kind === 'npc' ? c.chars[a.ref]?.spec : hostile(sim, a) || (bow && !loose && a.act !== 'dead') ? c.enemies[a.ref]?.spec : undefined;
      if (!spec) continue;
      const four = !!spec.body && spec.body !== 'human';
      const size = spec.size ?? 1;
      if (Math.abs(x - a.x) > (four ? 14 : 10) * size * w || y > a.y + low || y < a.y - (four ? 24 : 40) * size - high) continue;
      if (!who || Math.abs(x - a.x) < Math.abs(x - who.x)) who = a;
    }
    if (who?.kind === 'npc') {
      const def = c.chars[who.ref];
      return { k: 'talk', label: `Talk to ${def.name}`, line: `talk to ${def.nouns[0]}`, x: who.x, y: who.y, d: 48 };
    }
    // One holding its ground, with something to say, is spoken to from outside it: to go for it is to go up to it.
    if (who && this.parley(who)) {
      const def = c.enemies[who.ref];
      return { k: 'talk', label: `Talk to the ${def.name.replace(/^the /, '')}`, line: `talk to ${def.nouns[def.nouns.length - 1]}`, x: who.x, y: who.y, d: 400 };
    }
    // One keeping its ground that has not yet had anybody come near it is looked at, from where
    // the player stands: there is time to think before closing with it. Pointed at again, or
    // once it has been come near, it is gone for.
    if (who && this.keeping(who) && !who.ai.warned && this.eyed !== who.id) {
      const def = c.enemies[who.ref];
      return { k: 'look', label: `Look at the ${def.name.replace(/^the /, '')}`, line: `look at ${def.nouns[0]}`, x: who.x, y: who.y, d: 400, eyed: who.id };
    }
    if (who && !hostile(sim, who)) return { k: 'fight', label: `Shoot the ${c.enemies[who.ref].name}`, foe: who };
    // Some are named with their article ("the Greyback"), and most are not ("wolf").
    if (who) return { k: 'fight', label: `Fight the ${c.enemies[who.ref].name.replace(/^the /, '')}`, foe: who };
    if (this.doorAt(x, y)) return null;
    // Things: a small picture is itself the mark; anything else is taken to stand on its spot, a
    // little taller than it is wide. Of two that overlap, the smaller is meant: the book, not the table.
    const things = sim.things();
    let best: { t: (typeof things)[number]; hw: number } | null = null;
    for (const t of things) {
      const reach = t.reach ?? 30;
      if (reach > 100) continue;
      const icon = t.icon ? ICONS[t.icon] : undefined;
      const hw = icon ? (icon.w >> 1) + 4 : Math.max(8, Math.min(14, Math.round(reach / 3)));
      const top = icon ? icon.h + (t.lift ?? 0) + 4 : hw * 2 + 4;
      if (Math.abs(x - t.x) > hw * w || y > t.y + low + 1 || y < t.y - top - high) continue;
      if (!best || hw < best.hw) best = { t, hw };
    }
    if (!best) return null;
    const t = best.t;
    // A word for it that means this thing and no other here.
    const noun = t.nouns.find((w) => things.find((o) => o.nouns.includes(w)) === t) ?? t.nouns[0];
    const at = { x: t.x, y: t.y, d: t.reach ?? 30 };
    return t.take ? { k: 'take', label: `Take the ${noun}`, line: `take ${noun}`, ...at } : { k: 'look', label: `Look at the ${noun}`, line: `look at ${noun}`, ...at };
  }

  /** The one keeping its ground that a tap last looked at: a second tap on it goes for it. */
  private eyed: string | null = null;

  /** Something hostile that holds a post, has words, and has not been come at: it can be talked to from where the player stands. */
  private parley(a: ActorState): boolean {
    return !!this.content.enemies[a.ref]?.hail && this.keeping(a);
  }

  /** Something hostile holding its post, unhurt, with nobody yet come near enough to it to be gone for. */
  private keeping(a: ActorState): boolean {
    return keeping(this.sim, a);
  }

  /** What pointing at this spot in the picture would do, in a few words; null where it would do nothing. */
  aim(x: number, y: number): string | null {
    return this.modal ? null : this.under(x, y)?.label ?? (this.doorAt(x, y) ? 'Go through the door' : null);
  }

  /**
   * The player has pointed at a spot in the picture (a click, a tap). On somebody: walk over and
   * talk to them. On a thing: walk over and take it, or look at it from here if it is not to be
   * taken. On a door: go through it. On something that means harm: strike if it is within the blow,
   * and otherwise close with it. On anything else, bare ground above all, it does nothing: walking
   * is for the arrow keys and the thumbstick.
   */
  point(x: number, y: number, loose = false): void {
    if (this.modal || this.content.partial) return;
    // A finger that only nearly covers somebody or something means them, unless it is on a door.
    const door = this.doorAt(x, y);
    const at = this.under(x, y) ?? (loose && !door ? this.under(x, y, true) : null);
    if (!at && !door) return;
    this.tally.pointed++;
    if (!at) return this.walkTo(x, y);
    if (at.k === 'fight') {
      // The arc of a swing, as the fight reckons it. With a bow, whatever is pointed at is shot at.
      const p = this.sim.p;
      const [dx, dy] = [at.foe.x - p.x, at.foe.y - p.y];
      const far = 28;
      if (p.weapon && this.content.items[p.weapon]?.kind === 'bow') return this.strike(at.foe.id);
      const inArc =
        p.dir === 'right' ? dx > -4 && dx < far && Math.abs(dy) <= 8
        : p.dir === 'left' ? dx < 4 && dx > -far && Math.abs(dy) <= 8
        : p.dir === 'down' ? dy > -3 && dy < far / 2 && Math.abs(dx) <= 15
        : dy < 3 && dy > -far / 2 && Math.abs(dx) <= 15;
      if (inArc) this.strike();
      // In a fight, that is one thing to do, not two.
      else if (fightOn(this.sim).includes(at.foe) && Math.hypot(dx, dy * 2) < 90) (this.rush = { id: at.foe.id, n: 60 }), this.takes(2);
      // Walking at it turns the player to face it, and the next click strikes.
      else this.walkTo(Math.round(at.foe.x), Math.round(at.foe.y));
    } else if (at.k === 'look') {
      this.eyed = at.eyed ?? null;
      this.send(at.line);
    } else this.send(at.line);
  }

  /**
   * A typed line waiting on a walk: what was typed, how near to its object the player must come,
   * and how many times the walk has been tried.
   */
  private errand: { line: string; x: number; y: number; d: number; from: string } | null = null;
  private tries = 0;

  /** True while the player is being walked over to something a typed line named. */
  get busy(): boolean {
    return !!this.errand || !!this.bound?.typed;
  }

  /**
   * The simulation says a typed line needs the player nearer to something. Walk there, round
   * whatever is in the way and without treading on anything that bites, and send the line again
   * on arriving. If there is no getting nearer, or it has been tried twice (whoever it is keeps
   * moving off), the line is sent as it stands, and gets the plain answer.
   */
  private goFor(e: { x: number; y: number; d: number; line: string }): void {
    const p = this.sim.p;
    this.errand = null;
    // Something chosen from the bag that means walking somewhere is not followed by the bag again.
    this.after = this.after.filter((a) => a.to !== 'bag');
    if (this.tries < 2) {
      this.bound = { x: Math.round(e.x), y: Math.round(e.y), paces: [], i: 0, on: null, ticks: 0, stuck: 0, lastX: p.x, lastY: p.y, careful: true };
      this.plan();
      // The way there may go over somebody's ground where the straight line did not.
      const theirs = this.trespass(this.bound.paces);
      if (theirs && this.sim.minded(theirs, e.line)) return void (this.bound = null);
      if (this.bound.paces.length) {
        this.tries++;
        this.errand = { line: e.line, x: e.x, y: e.y, d: e.d, from: this.sim.state.room };
        return;
      }
      this.bound = null;
    }
    this.queue.push({ t: 'say', line: e.line, far: true });
  }

  /** Whoever is keeping ground that these paces go over. */
  private trespass(paces: { x: number; y: number }[]): ActorState | undefined {
    const { sim } = this;
    const about = sim.rs.actors.filter((a) => a.kind === 'enemy' && hostile(sim, a) && keeping(sim, a));
    let from: { x: number; y: number } = sim.p;
    for (const to of about.length ? paces : []) {
      const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
      for (let i = 1; i <= n; i++) {
        const [x, y] = [from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n];
        const by = about.find((a) => Math.hypot(x - a.ai.px, (y - a.ai.py) * 2) <= postOf(sim, a));
        if (by) return by;
      }
      from = to;
    }
    return undefined;
  }

  /** The walk a typed line asked for is over: send the line again from here. */
  private arrive(): void {
    const e = this.errand;
    this.errand = null;
    this.bound = null;
    if (e) this.queue.push({ t: 'say', line: e.line, afoot: true, from: e.from });
  }

  /** Where a pointed-at walk will end, while one is under way: so the picture can mark the spot. */
  get heading(): { x: number; y: number } | null {
    const b = this.bound;
    const end = b?.paces[b.paces.length - 1];
    return b && end && b.i < b.paces.length ? { x: end.x, y: end.y } : null;
  }

  private plan(): void {
    const b = this.bound!;
    const room = this.sim.room;
    const p = this.sim.p;
    // Ground that does something when stepped on is kept off, unless it is where the walk is going or already stands.
    const holds = (z: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number): boolean => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
    // A walk the player pointed out may end on such ground. One made on their behalf never sets
    // foot on a threshold, nor on ground that would do something to them as things now stand.
    const live = (id: string): boolean => (room.rules ?? []).some((r) => r.zone === id && all(this.sim, r.if));
    const shut = b.careful
      ? [...(room.doors ?? []), ...(room.zones ?? []).filter((z) => live(z.id))].filter((z) => !holds(z, p.x, p.y))
      : [...(room.doors ?? []), ...(room.zones ?? []).filter((z) => live(z.id))].filter((z) => !holds(z, b.x, b.y) && !holds(z, p.x, p.y));
    const blocked = shut.length ? (x: number, y: number): boolean => shut.some((z) => holds(z, x, y)) : undefined;
    // A walk goes round whatever is keeping its own ground, and wide of anything that has not yet
    // seen the player: going round is what they are told to do, and a tap should do it. Only
    // when there is no way round, or the walk is to somewhere inside that ground, does it go
    // straight, as it was pointed.
    const wary = this.wary();
    const sc = this.sim.scene();
    b.hold = false;
    // Going round keeps off the very top and foot of the picture too, unless that is the way it
    // is going: a step too far there is a step into the next screen. (No further than the walk begins.)
    const [goN, goS] = [b.on?.[1] === -1, b.on?.[1] === 1];
    const [goE, goW] = [b.on?.[0] === 1, b.on?.[0] === -1];
    const rim = (x: number, y: number): boolean => (!goS && y > Math.max(footOf() - 8, p.y)) || (!goN && y < Math.min(sc.walkTop + 4, p.y)) || (!!b.on && ((!goE && x > Math.max(PW - 14, p.x)) || (!goW && x < Math.min(13, p.x))));
    let plain = routeTo(sc, p.x, p.y, b.x, b.y, blocked);
    if (b.on) {
      const clear = routeTo(sc, p.x, p.y, b.x, b.y, (x, y) => !!blocked?.(x, y) || rim(x, y));
      const [e, f] = [clear.at(-1), plain.at(-1)];
      if (e && f && Math.hypot(e.x - f.x, (e.y - f.y) * 2) <= 4) plain = clear;
    }
    b.paces = plain;
    // What a walk to somewhere in the open would have to cross, or what stands about where it ends.
    const inside = wary.filter((z) => z.has(b.x, b.y));
    if (wary.length && !inside.some((z) => !z.moving)) {
      const round = routeTo(sc, p.x, p.y, b.x, b.y, (x, y) => !!blocked?.(x, y) || rim(x, y) || wary.some((z) => z.has(x, y)));
      const end = round[round.length - 1] ?? { x: p.x, y: p.y };
      const last = plain[plain.length - 1] ?? { x: p.x, y: p.y };
      // Round it is a way there, or as near as the plain way gets (off an edge, that is the edge).
      if (!inside.length && Math.hypot(end.x - last.x, (end.y - last.y) * 2) <= 4) b.paces = round;
      // In the way of one of the dead on its way north, or standing by what the walk is for: go
      // as near as can be gone without being noticed, and stand, and let it go by.
      else if (inside.length || wary.some((z) => z.moving)) {
        b.paces = round;
        b.hold = true;
        if (!b.told) {
          b.told = true;
          const def = this.content.enemies[(inside[0] ?? wary.find((z) => z.moving)!).foe.ref];
          this.showNote(this.content.text[this.sim.room.scene.kind === 'outdoor' ? 'letPass' : 'letPassIn'].replace('%s', def?.name ?? 'stranger'));
        }
      }
    }
    b.wary = wary.some((z) => z.moving);
    b.i = 0;
  }

  /** A guard is what the blow (or arrow) being wound up at the player calls for, and that is to be pointed out (foes.ts, `known`). */
  guardNow(): boolean {
    return this.answers('guard');
  }
  /** The same for a step aside, or for standing still. */
  answers(how: MoveDef['answer']): boolean {
    const sim = this.sim;
    if (this.modal || sim.isDark()) return false;
    const p = sim.p;
    return sim.rs.actors.some((a) => {
      if (a.kind !== 'enemy' || a.act === 'dead' || !(a.ai.wind > 0) || Math.hypot(a.x - p.x, (a.y - p.y) * 2) >= 140) return false;
      const def = this.content.enemies[a.ref];
      const m = moveOf(sim, a, def);
      return m ? m.answer === how && known(sim, def, m) : how === 'guard';
    });
  }

  /** Something within reach has been left open: the moment to strike. */
  hitNow(): boolean {
    const p = this.sim.p;
    return !this.modal && !this.sim.isDark() && this.sim.rs.actors.some((a) => a.ai.open > 0 && hostile(this.sim, a) && Math.abs(a.x - p.x) < 34 && Math.abs(a.y - p.y) < 12);
  }

  /**
   * Ground a walk keeps off: whatever something out here is keeping (a den, a kill, a camp), and
   * a berth round anything that means harm and has not yet seen the player (the dead on their
   * way north, chiefly), wider than it would notice them at.
   */
  wary(): { has: (x: number, y: number) => boolean; moving: boolean; foe: ActorState }[] {
    const sim = this.sim;
    const p = sim.p;
    const out: { has: (x: number, y: number) => boolean; moving: boolean; foe: ActorState }[] = [];
    for (const a of sim.rs.actors) {
      if (a.kind !== 'enemy' || !hostile(sim, a) || (a.ai.lag ?? 0) > 0) continue;
      const def = this.content.enemies[a.ref];
      if (!def || def.ai === 'boss') continue;
      if (keeping(sim, a)) out.push({ has: berth(p, a.ai.px, a.ai.py, aside(sim, a)), moving: false, foe: a });
      // The dead held at the edge of warded ground have eyes for nothing else: no berth needed.
      // (One that has been struck knows very well who is there.)
      else if (!a.ai.seen && a.hp >= (a.ai.max ?? def.hp) && !(a.ai.post > 0) && !(def.drift && warded(sim, a))) {
        // The dead on their road turn only for somebody close, or coming at them (and a walk
        // never steps at them): a short berth does. Anything else has to be kept well clear of.
        const r = def.drift ? 40 : (def.ai === 'archer' ? 170 : 120) + 12;
        out.push({ has: berth(p, a.x, a.y, r), moving: !!def.drift && a.act !== 'idle', foe: a });
      }
    }
    return out;
  }

  private direction(): [number, number] {
    const go = this.closing();
    if (go) return go;
    const h = this.held;
    const keys: [number, number] = [(h.has('ArrowRight') ? 1 : 0) - (h.has('ArrowLeft') ? 1 : 0), (h.has('ArrowDown') ? 1 : 0) - (h.has('ArrowUp') ? 1 : 0)];
    const b = this.bound;
    if (b) {
      const p = this.sim.p;
      b.stuck = p.x === b.lastX && p.y === b.lastY ? b.stuck + 1 : 0;
      [b.lastX, b.lastY] = [p.x, p.y];
      // A key takes over at once; and a walk that has gone on far too long is given up.
      if (keys[0] || keys[1] || this.tapDir[0] || this.tapDir[1] || ++b.ticks > (b.hold ? 900 : 600)) this.bound = this.errand = null;
      // Near enough for what was typed, with something to spare (whoever it is may shift): no need to tread on its toes.
      else if (this.errand && this.sim.within(this.errand.x, this.errand.y, Math.min(this.errand.d - 4, this.errand.d * 0.8))) this.arrive();
      else {
        // Stepping out across quiet country, the player can be a pace ahead of the way: keep up.
        while (b.i < b.paces.length && Math.abs(p.x - b.paces[b.i].x) <= 0.5 && Math.abs(p.y - b.paces[b.i].y) <= 0.5) b.i++;
        // Knocked off the way (a blow, a swing, a raised guard): find it again from here.
        const at = b.i ? b.paces[b.i - 1] : null;
        if ((at && (Math.abs(p.x - at.x) > 0.5 || Math.abs(p.y - at.y) > 0.5)) || (b.wary && b.ticks % 15 === 0)) this.plan();
        const pace = b.paces[b.i];
        // Never a step at one of the dead on its road that has not seen the player: stand, and
        // let it go by, and look for the way again in a moment.
        const by = pace && b.wary ? this.wary().find((z) => z.moving && Math.hypot(p.x - z.foe.x, (p.y - z.foe.y) * 2) < 84 && pace.dx * (p.x - z.foe.x) + 4 * pace.dy * (p.y - z.foe.y) < -0.6 * Math.hypot(pace.dx, pace.dy * 2) * Math.hypot(p.x - z.foe.x, (p.y - z.foe.y) * 2)) : undefined;
        if (by) {
          b.hold = true;
          if (!b.told) {
            b.told = true;
            this.showNote(this.content.text[this.sim.room.scene.kind === 'outdoor' ? 'letPass' : 'letPassIn'].replace('%s', this.content.enemies[by.foe.ref]?.name ?? 'stranger'));
          }
          return [0, 0];
        }
        b.i++;
        if (pace) return [pace.dx, pace.dy];
        // Standing aside for something to go by: wait, and look again in a moment.
        if (b.hold && b.ticks < 900) return [0, 0];
        // Arrived. At the edge of the picture, keep on until it gives way or will not.
        if (b.on && b.stuck <= 6) return b.on;
        if (this.errand) this.arrive();
        // At a door and not through it: it was already underfoot, or it has opened since it was
        // stepped on. Either way, on through it (or be told it is shut, if that was asked for).
        if (b.door !== undefined) {
          const d = this.sim.room.doors?.[b.door];
          if (d && (b.from || all(this.sim, d.if))) this.queue.push({ t: 'through', door: b.door });
        }
        this.bound = null;
      }
    }
    if (this.settings.tapToWalk) return this.tapDir;
    return keys;
  }

  /**
   * A blow, felt as well as seen: the picture shakes (hardest when it is the player who is hurt),
   * the world holds still for a moment on it, and a phone buzzes. A blow taken is felt more than
   * one given, and the last blow of a fight most of all.
   */
  private feel(k: 'hit' | 'kill' | 'hurt' | 'block' | 'parry'): void {
    const [power, ticks, still, buzz] = ({ hit: [1, 3, 45, 12], kill: [2, 5, 110, 35], hurt: [3, 7, 80, 45], block: [1, 3, 40, 15], parry: [2, 4, 90, 25] } as const)[k];
    if (power >= this.jolt.power || this.uiTick >= this.jolt.until) this.jolt = { power, until: this.uiTick + ticks, hurt: k === 'hurt' };
    this.stillFor = Math.max(this.stillFor, still);
    this.buzz.push(buzz);
    // Hurt while standing, or waiting for something else: time to think again.
    if (k === 'hurt') this.beat = 0;
  }

  /** Where the hero was when last looked at. */
  private stood: Stood | null = null;

  /** Turn simulation events into boxes and sounds. */
  private absorb(): void {
    let ended = false;
    const events = this.sim.drain();
    // What was being read when a big scene began does not come back up over the end of it.
    if (events.some((e) => e.t === 'big')) this.noteUntil = Math.min(this.noteUntil, this.uiTick);
    // Two remarks made at the same moment are both shown, one after the other, not the second over the first.
    let noted = false;
    let signed = false;
    // A word about something done in the thick of a fight (a draught drunk) does not stop it.
    const says = events.filter((e) => e.t === 'say');
    const passing = this.sim.live && !this.sim.p.dead && says.length === 1 && says[0].text.length <= PASSING && !says[0].who && !says[0].text.includes('"')
      && !events.some((e) => STAGED.includes(e.t)) && fightOn(this.sim).length > 0;
    // Whatever is heard between one box and the next is heard as the next comes up; and after the
    // last, with the last, unless the player has been taken somewhere else since it was said.
    const boxed = !passing && events.some((e) => this.sim.momentOf(e));
    let cues: (() => void)[] = [];
    let last: Modal | undefined;
    let moved = false;
    let flared = false;
    let veiled = false;
    const cue = (f: () => void): void => void (boxed ? cues.push(f) : f());
    for (const [i, e] of events.entries()) {
      const at = this.sim.momentOf(e);
      const open = this.modals.length;
      if (e.t === 'say' && passing) {
        this.remember(e.text);
        if (this.signed && this.uiTick < this.noteUntil && this.noteText === this.signed) this.noteNext.push(e.text);
        else this.showNote(e.text);
      }
      else if (e.t === 'say') {
        this.message(e.text, e.who, at);
        const box = this.modals[open];
        if (flared && box?.k === 'msg') box.late = FLARE;
        flared = false;
      }
      else if (e.t === 'talk') {
        // A new conversation starts at the top of its menu, wherever the last one was left.
        if (this.talkingTo !== e.char) this.talkLast = this.talkFold = this.talkKept = null;
        this.talkingTo = e.char;
      } else if (e.t === 'approach') this.goFor(e);
      else if (e.t === 'walk') this.walkTo(e.x, e.y, true, e.door, e.side);
      else if (e.t === 'note' && e.sign) {
        // What a foe has begun is read first, and by itself; whatever else was said at that moment comes after.
        this.showNote(e.text);
        this.signed = e.text;
        signed = true;
      }
      else if (e.t === 'note' && e.aside) this.waitingTurn.push({ t: 'aside', text: e.text, heard: e.heard, room: this.sim.state.room, at: this.sim.state.tick });
      else if (e.t === 'note' && (signed || (this.warned && !this.modal))) this.noteNext.push(e.text);
      else if (e.t === 'note') {
        // A note that goes with something said is shown once that has been read, not in the
        // middle of it: whether it came just after the words or just before them.
        if (this.modal?.k === 'msg' || events.slice(i + 1).some((x) => x.t === 'say')) this.noteHeld = this.noteHeld ? `${this.noteHeld} ${e.text}` : e.text;
        else this.showNote(noted && !e.text.startsWith(this.noteText) ? `${this.noteText} ${e.text}` : e.text);
        noted = true;
      }
      else if (e.t === 'page') this.pageOut(e.title, e.lines, e.heads, e.board);
      else if (e.t === 'gain') this.waitingTurn.push({ ...e, room: this.sim.state.room, at: this.sim.state.tick });
      else if (e.t === 'map') this.modals.push({ k: 'map', dx: 0, dy: 0 }), look(this.sim, 'map');
      else if (e.t === 'choose') this.modals.push({ ...this.choice(e.title, e.rows), face: (e.who && facesHere()?.of(this.sim, e.who, '')) || undefined });
      else if (e.t === 'flare') {
        cue(() => void (this.flare = { ...e, at: this.uiTick }));
        flared = true;
      }
      else if (e.t === 'veil') veiled = true;
      else if (e.t === 'sound') cue(() => void (this.settings.sound && this.sounds.push({ s: e.id, vol: e.vol ?? 1, pan: e.pan ?? 0, k: e.k ?? 1 })));
      else if (e.t === 'impact') this.feel(e.k);
      else if (e.t === 'placed') this.bound = this.errand = null;
      else if (e.t === 'room') {
        this.beats.push({ e: 'room', d: e.id });
        this.cameIn = this.uiTick;
        this.cameTo = this.sim.state.room;
        // What was only just being said in passing goes on being said along an open road, and otherwise waits again.
        const midway = !!this.telling && this.uiTick - this.telling.at < GLANCE;
        const said = midway && !boxed && !this.hushed ? this.noteText : '';
        if (midway && !said) this.waitingTurn.unshift(...this.telling!.told);
        this.telling = null;
        this.talkingTo = null;
        this.bound = this.errand = null;
        // Not at the very start: a new game must not overwrite, or pose as, a game in progress.
        if (this.sim.state.tick > 0) {
          this.save('auto', true);
          // And a second, kept from the last place nothing was hunting you: a way back out of a
          // fight that was lost before it began.
          if (!this.sim.rs.actors.some((a) => threat(this.sim, a))) this.save('safe', true);
        }
        const name = this.sim.placeName();
        const here = e.id === this.sim.state.room;
        moved = true;
        this.banner = null;
        cue(() => {
          // (A place only passed through in the telling is not named as the one it ended in.)
          // (Nor is one that was left again before the boxes were read.)
          if (!here || e.id !== this.sim.state.room) return;
          if (said) return this.showNote(said, READ);
          this.noteText = name;
          this.noteUntil = this.uiTick + 60;
          // A place with a name of its own is named across the picture.
          this.banner = e.place ? { text: e.place, until: this.uiTick + 70 } : null;
        });
        // Come somewhere for the first time, or to somewhere sent for: the walk stops there, and
        // a held key or thumb must be lifted and pressed again to go on.
        if (e.halt) {
          this.held.clear();
          this.tapDir = [0, 0];
        }
        // Going through a door halts the walk: the key must be pressed again to move on.
        else if (!this.sim.p.mdx && !this.sim.p.mdy) {
          this.held.clear();
          this.tapDir = [0, 0];
          this.sent = [0, 0];
        }
      }
      else if (e.t === 'warned') {
        // Warned off somebody's ground: a walk that goes round it goes on; one that would go onto
        // it, or a held key or thumb, stops, and must be pressed again to go on.
        const b = this.bound;
        const kept = this.wary().filter((z) => !z.moving);
        if (b && b.paces.slice(b.i).some((pc) => kept.some((z) => z.has(pc.x, pc.y)))) this.bound = this.errand = null;
        if (!this.bound) {
          this.held.clear();
          this.tapDir = [0, 0];
        }
      }
      else if (e.t === 'died') {
        this.fell = true;
        this.beats.push({ e: 'died', d: this.sim.state.room });
        // "Continue" on the title page must not bring back the fight that was just lost: from now
        // on it takes up the game where "Try again" would, at the last safe place.
        const safe = this.read('safe') && this.store.get('thanes-quest:save:safe');
        if (safe) this.put('auto', safe);
        this.talkingTo = null;
        this.bound = this.errand = null;
        this.after = [];
        this.message(e.text);
        this.deathMenu();
      } else if (e.t === 'won') {
        this.beats.push({ e: 'won' });
        this.message(e.text);
        ended ||= e.end;
      }
      // Every box this made shows the moment it was said at; the first of them is what was waited for.
      const made = at ? this.modals.slice(open) : [];
      if (made.length) {
        const [box, was] = [made[0], this.modals[open - 1]?.at ?? (this.stood?.room === at!.room ? this.stood : undefined)];
        if (box.k === 'msg' && !box.late && (veiled || (was && apart(was, at!)))) [box.veil, box.late] = [true, VEIL.over];
        veiled = false;
        for (const m of made) m.at = at;
        made[0].cues = cues;
        [cues, last, moved] = [[], made[0], false];
      }
    }
    if (last && !moved) last.cues = [...(last.cues ?? []), ...cues];
    else if (last) this.afterBoxes.push(...cues);
    else for (const f of cues) f();
    this.cueUp();
    this.stood = { room: this.sim.state.room, player: { x: this.sim.p.x, y: this.sim.p.y } };
    const marked = events.some((e) => e.t === 'big');
    if (marked || events.filter((e) => e.t === 'say' || e.t === 'won').length >= 3) this.big = { room: this.sim.state.room, lull: marked ? MARKED : 200, until: this.uiTick + (marked ? MARKED : 200) };
    // The end of the story: after its last words, the saga as a skald would sing it (what this
    // player did, and nothing they did not), and then the game's name, as at the start.
    if (ended) {
      const deeds = (this.content.deeds ?? []).filter((d) => all(this.sim, d.if)).map((d) => this.sim.fill(d.text));
      if (deeds.length) this.pageOut(this.sim.text('endDeeds'), deeds.flatMap((d, i) => (i ? ['', d] : [d])));
      this.modals.push(this.endCard());
    }
    const scored = this.sim.state.scored;
    for (; this.scoredSeen < scored.length; this.scoredSeen++) this.beats.push({ e: 'score', d: scored[this.scoredSeen] });
    // Arriving in a room stops the walk, so a held key does not carry the player straight through.
    if (this.modal) this.held.clear();
  }

  /**
   * The last card: stay, or start again; and under them, quietly, a word to whoever made the game,
   * which brings the card back once it is sent.
   */
  private endCard(): Modal {
    const rows: [string, () => void][] = [
      [this.sim.text('endStay'), () => {}],
      ['Start again', () => this.confirmRestart()],
      [this.sim.text('endFeedback'), () => this.feedback(() => this.modals.push(this.endCard()))],
    ];
    return { k: 'list', title: this.sim.text('endTitle'), items: rows.map((r) => r[0]), sel: 0, cancel: true, banner: this.content.title.toUpperCase(), front: true, hold: 30, quiet: [2], pick: (i) => rows[i][1]() };
  }

  // -------------------------------------------------------------------------------------------
  // Feedback

  /** Open the box for a word to whoever makes the game. `then`: what comes once it is closed. */
  feedback(then?: () => void): void {
    if (pageOwn(this.modal)) return;
    this.input = '';
    this.held.clear();
    this.tapDir = [0, 0];
    this.afterFeedback = then ?? null;
    this.modals.unshift({ k: 'feedback' });
  }

  /** The feedback box is closed: sent (and thanked for), or put away. */
  closeFeedback(sent: boolean): void {
    if (this.modal?.k !== 'feedback') return;
    this.modals.shift();
    this.putAway();
    if (sent) this.message(this.sim.text('feedbackThanks'));
    const then = this.afterFeedback;
    this.afterFeedback = null;
    then?.();
    if (!this.modal) this.resume();
  }

  // -------------------------------------------------------------------------------------------
  // The player's account, for whoever wants one (src/account.ts, src/sync.ts)

  /** `on`: there are accounts to be had, from where this page came. `email`: whose is signed in to. The browser layer keeps both. */
  account: { on: boolean; email: string | null } = { on: false, email: null };
  private afterAccount: (() => void) | null = null;
  /** Open a page of the site beside the game. */
  visit: (path: string) => void = () => {};

  /** Open the box for signing in, or for the account signed in to. `then`: what comes once it is closed. */
  openAccount(then?: () => void): void {
    if (pageOwn(this.modal)) return;
    this.input = '';
    this.held.clear();
    this.tapDir = [0, 0];
    this.afterAccount = then ?? null;
    this.modals.unshift({ k: 'account' });
  }

  closeAccount(): void {
    if (this.modal?.k !== 'account') return;
    this.modals.shift();
    this.putAway();
    const then = this.afterAccount;
    this.afterAccount = null;
    then?.();
    if (!this.modal) this.resume();
  }

  /** Offer an account, once in all, between one thing and the next, to somebody far enough in to have a game worth keeping (`Content.worth`). */
  private offerAccount(): void {
    if (!this.account.on || this.account.email || this.settings.offered || !this.content.worth) return;
    if (this.gains.length || this.worthSaying.length || this.queue.length || !all(this.sim, this.content.worth) || !this.between) return;
    this.settings.offered = true;
    this.keepSettings();
    this.held.clear();
    this.tapDir = [0, 0];
    this.modals.unshift({
      k: 'list', title: this.sim.text('accountOffer'), items: [this.sim.text('accountYes'), this.sim.text('accountNo')], sel: 0, cancel: true, hold: 10,
      pick: (i) => (i ? this.message(this.sim.text('accountLater')) : this.openAccount()),
    });
  }

  /** May the player be asked something that has nothing to do with where they are? */
  get mayAsk(): boolean {
    return this.modal === this.title ? this.atTitle : this.quiet && !this.input && !this.sim.p.dead && !this.sim.rs.actors.some((a) => threat(this.sim, a));
  }
  /** Is there a game being played, that would go on from where it is whatever became of the saved one? */
  get playing(): boolean {
    return !this.atTitle && this.sim.state.tick > 0;
  }

  /** Two devices have gone on from the same game: ask which it is to be. */
  askWhich(title: string, pick: (other: boolean) => void): void {
    this.held.clear();
    this.tapDir = [0, 0];
    this.modals.unshift({ k: 'list', title, items: [this.sim.text('whichHere'), this.sim.text('whichThere')], sel: 0, cancel: false, hold: 10, pick: (i) => pick(i === 1) });
  }

  /** The game as it stands has been put down for the one in a slot. */
  goOnWith(slot: string): void {
    if (this.restore(slot)) this.beats.push({ e: 'restore' });
    else this.message(this.sim.text(this.unfit(slot) ?? 'emptySlot'));
  }

  /** A passing word from the browser layer, under the picture. */
  remark(key: string): void {
    if (!this.atTitle) this.showNote(this.sim.text(key));
  }

  /**
   * Where the player is in the game, as sent with their words: the room by its id and the name
   * they know it by, how far along each story is, the score, minutes played, and the last few
   * lines of play.
   */
  whereabouts(): { room: string; place: string; story: string; quests: Record<string, string>; score: number; minutes: number; day: number; recent: string[] } {
    const sim = this.sim;
    const quests: Record<string, string> = {};
    for (const q of Object.values(this.content.quests)) {
      const stage = Number(sim.state.flags[questKey(q.id)] ?? 0);
      if (stage > 0) quests[q.id] = `${stage}/${q.done}${q.repeats ? '' : stage >= q.done ? ' (done)' : ''}`;
    }
    // The story: the first of the main ones not yet finished, at its stage; or the last, finished.
    const mains = Object.values(this.content.quests).filter((q) => q.main).map((q) => ({ id: q.id, stage: Number(sim.state.flags[questKey(q.id)] ?? 0), done: q.done }));
    const open = mains.find((m) => m.stage < m.done);
    const story = sim.state.tick === 0 ? 'title' : open ? `${open.id} ${open.stage}` : mains.length ? `${mains[mains.length - 1].id} done` : 'none';
    return {
      room: sim.state.room,
      place: sim.placeName(),
      story,
      quests,
      score: this.renown,
      minutes: Math.round((this.played * TICK_MS) / 6000) / 10,
      day: Math.floor(sim.state.tick / DAY_LENGTH) + 1,
      recent: [...this.recent],
    };
  }

  // -------------------------------------------------------------------------------------------
  // Keys

  keyDown(key: string): boolean {
    const m = this.modal;
    // The feedback box takes every key itself. One that strays here (the box has lost the focus)
    // does nothing, but Esc, which puts the box away.
    if (pageOwn(m)) {
      if (key === 'Escape') m!.k === 'account' ? this.closeAccount() : this.closeFeedback(false);
      return true;
    }
    if (m) {
      const open = this.modals.length;
      // Typing goes on to the typing line whatever is open over the picture, short of a choice that
      // must be made (a level, or what to do after dying). A space only types once something has been.
      const typed = key.length === 1 && !this.content.partial && (m.k !== 'list' || m.cancel) && this.input.length < MAX_INPUT && (/[a-z]/i.test(key) || !!this.input);
      if (typed) this.input += key;
      else if (key === 'Backspace' && (m.k !== 'list' || m.cancel)) this.input = this.input.slice(0, -1);
      // A card that must be seen (the end) is not put away by a key pressed as it comes up, by
      // somebody still pressing on through the boxes before it.
      if (m.k === 'list' && this.holding(m) && (key === 'Enter' || key === 'Escape' || key === ' ' || key.startsWith('Arrow'))) return true;
      if (m.k === 'list') {
        if (key === 'ArrowUp') m.sel = (m.sel + m.items.length - 1) % m.items.length;
        else if (key === 'ArrowDown') m.sel = (m.sel + 1) % m.items.length;
        else if (key === 'Enter' && this.input && m.cancel) {
          // A line typed over a menu is sent, and the menu put away: never a row picked by its Enter.
          this.modals.shift();
          m.onCancel?.(true);
          this.after = [];
          this.submit(this.input);
        } else if (key === 'Enter') {
          this.modals.shift();
          m.pick(m.sel);
        } else if (key === 'Escape' && m.cancel) {
          this.modals.shift();
          m.onCancel?.();
        }
      } else if (m.k === 'map' && key === 'Enter' && this.mapTarget()) {
        this.askJourney(this.mapTarget()!);
      } else if (m.k === 'map' && key === 'Enter' && this.mapBar()) {
        // Pointed at and not to be walked to: the reason is given, and the map is still there under it.
        this.modals.unshift({ k: 'msg', text: this.mapBar()! });
      } else if (m.k === 'map' && key.startsWith('Arrow')) {
        // Look about the map, as far as the country known so far: the place under the cursor is named below it.
        this.pointMap(m.dx + (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0), m.dy + (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0));
      } else if (key === 'Enter' || key === 'Escape' || (key === ' ' && !typed) || (m.k === 'msg' && m.any)) {
        if (this.hurry()) return true;
        this.modals.shift();
        // Esc puts the whole of a page away, not just the sheet of it showing.
        if (key === 'Escape' && m.k === 'page') while (this.modal?.k === 'page' && this.modal.title === m.title) this.modals.shift();
        // A line typed while the box was up is sent, and carried out once any boxes still to come are read.
        if (key === 'Enter' && this.input) this.submit(this.input);
      }
      if (this.modals.length < open) this.putAway(m);
      // The last box closed: back to the menu or the bag it was opened from, if it was, and nothing is still to come.
      if (!this.modal) this.resume();
      return true;
    }
    if (this.content.partial) return true;
    if (key.startsWith('Arrow')) {
      if (this.settings.tapToWalk) {
        const d: [number, number] = key === 'ArrowLeft' ? [-1, 0] : key === 'ArrowRight' ? [1, 0] : key === 'ArrowUp' ? [0, -1] : [0, 1];
        this.tapDir = d[0] === this.tapDir[0] && d[1] === this.tapDir[1] ? [0, 0] : d;
      } else {
        this.held.add(key);
        this.balked = false;
      }
      return true;
    }
    // Function keys, after the fashion of the old typing adventures.
    if (key === 'F1') this.pageOut('How to play', this.sim.text(this.helpText).split('\n'));
    else if (key === 'F2') {
      const on = !(this.settings.music || this.settings.sound);
      this.settings.music = this.settings.sound = on;
      this.keepSettings();
      this.noteText = on ? 'Sound on.' : 'Sound off.';
      this.noteUntil = this.uiTick + 50;
    } else if (key === 'F3') this.input = this.last.slice(0, MAX_INPUT);
    else if (key === 'F4') this.queue.push({ t: 'say', line: 'map' });
    else if (key === 'Control') this.strike();
    else if (key === 'Shift') this.guard(true);
    // Space on an empty line is a second attack key, for keyboards where Ctrl+arrow is taken.
    else if (key === ' ' && !this.input) this.strike();
    else if (key === 'Tab') this.bag();
    else if (key === 'Escape') this.menu();
    // An empty Enter repeats the last line; but not straight after a box was closed, when it is
    // only one press more than there were boxes, and would give the coal away a second time.
    else if (key === 'Enter') {
      if (this.input || this.uiTick - this.closed > 20) this.submit(this.input || this.last);
    }
    else if (key === 'Backspace') this.input = this.input.slice(0, -1);
    // A digit on an empty line is the offer showing that number (see `suggest`), and
    // never the start of a line: a number pressed a moment late would otherwise sit on the line
    // and quietly turn every number after it into typing. Further along a line it is only a digit.
    else if (this.digits && !this.input && key.length === 1 && key >= '0' && key <= '9') {
      const line = this.numbered(key);
      if (line) this.submit(line, 'offered');
    }
    else if (key.length === 1 && this.input.length < MAX_INPUT) this.input += key;
    else return false;
    return true;
  }

  /** A card that must be seen, in its first moments: a key or a tap then was meant for what came before it. */
  private holding(m: Modal): boolean {
    return m.k === 'list' && !!m.hold && (m !== this.shown || this.uiTick - this.shownAt < m.hold);
  }
  /** Is the box in front such a card, still in its first moments? A tap on a row of it then marks nothing. */
  get holdingCard(): boolean {
    return !!this.modal && this.holding(this.modal);
  }

  /** Who the hero is talking with, if anybody: their menu comes back after each reply. */
  get talking(): string | null {
    return this.talkingTo;
  }

  /** Done talking: the reply in front is put away, and the menu does not come back after it. */
  endTalk(): void {
    this.talkingTo = null;
    if (this.modal?.k === 'msg') this.press();
    else if (this.modal?.k === 'list' && this.modal.cancel) this.keyDown('Escape');
  }

  /** What is asked of a box that is holding back is the box, and not that it should go. */
  private hurry(): boolean {
    const m = this.modal;
    if (m?.k !== 'msg' || !this.late) return false;
    m.late = 0;
    m.veil = false;
    return true;
  }

  /** A click or a tap on whatever is open: the row under it chosen, or the box put away. It never sends the typing line. */
  press(): void {
    const m = this.modal;
    if (!m || pageOwn(m) || this.holding(m) || this.hurry()) return;
    // A place on the map that can be walked to by the way already known: asked, not closed.
    const to = this.mapTarget();
    if (to) return this.askJourney(to);
    this.modals.shift();
    if (m.k === 'list') m.pick(m.sel);
    this.putAway(m);
    if (!this.modal) this.resume();
  }

  /** A foe being gone at, to be struck as soon as it is in reach, and for how many ticks more. */
  private rush: { id: string; n: number; near?: number; since?: number; round?: Pace[] } | null = null;
  /** The next step of that; null if there is nobody to go at, or they are there. */
  private closing(): [number, number] | null {
    const r = this.rush;
    if (!r) return null;
    const a = this.sim.rs.actors.find((b) => b.id === r.id);
    const p = this.sim.p;
    if (!a || !hostile(this.sim, a) || r.n-- <= 0 || this.held.size || this.tapDir[0] || this.tapDir[1]) return (this.rush = null);
    const [dx, dy] = [a.x - p.x, a.y - p.y];
    if (Math.abs(dx) < 23 && Math.abs(dy) <= 6) {
      this.rush = null;
      this.queue.push({ t: 'move', dx: 0, dy: 0 }, { t: 'attack' });
      this.sent = [0, 0];
      this.beat = Math.max(this.beat, 8);
      return [0, 0];
    }
    this.beat = Math.max(this.beat, 2);
    // Caught on something that stands between (a tent, a trunk): by the shorter way round it.
    const off = Math.hypot(dx, dy * 2);
    if (off < (r.near ?? 999) - 1) [r.near, r.since] = [off, 0];
    else if (!r.round?.length && (r.since = (r.since ?? 0) + 1) > 5) {
      const sc = this.sim.scene();
      const long = (w: Pace[]): number => (w.length && Math.hypot(w.at(-1)!.x - a.x, (w.at(-1)!.y - a.y) * 2) < 30 ? w.length : 999);
      r.round = [21, -21].map((d) => routeTo(sc, p.x, p.y, ...nearestGround(sc, a.x + d, a.y, 12))).sort((v, w) => long(v) - long(w))[0];
      r.n = r.round.length + 20;
      [r.near, r.since] = [off, 0];
    }
    const pace = r.round?.shift();
    if (pace) return [pace.dx, pace.dy];
    return [Math.abs(dx) >= 20 ? Math.sign(dx) : 0, Math.abs(dy) > 4 ? Math.sign(dy) : 0];
  }
  /**
   * Whoever a blow is meant for, when nobody is in reach of it: what is left open, or else the
   * nearest. Where fights do not pause, that is only somebody a step or two off, and only for
   * somebody who is not walking: a blow struck on the move is struck there and then.
   */
  private meant(noun?: string, line = ''): ActorState | undefined {
    const sim = this.sim;
    const p = sim.p;
    const { pause } = this.settings;
    if (!this.content.fight || (p.weapon && this.content.items[p.weapon]?.kind === 'bow')) return undefined;
    if (!pause && !noun && (this.held.size || this.tapDir[0] || this.tapDir[1])) return undefined;
    const off = (a: ActorState): number => Math.hypot(a.x - p.x, (a.y - p.y) * 2) - (a.ai.open > 0 ? 60 : 0);
    const all_ = noun ? sim.rs.actors.filter((a) => a.kind === 'enemy' && hostile(sim, a) && !((a.ai.lag ?? 0) > 0) && this.content.enemies[a.ref].nouns.includes(noun)) : fightOn(sim).filter((a) => off(a) < (pause ? 90 : 48));
    // ("Attack the archer" is not to be the axeman, who is nearer.)
    const said = line.toLowerCase().split(/[^a-z]+/);
    const named = (a: ActorState): number => Number(calledBy(this.content.enemies[a.ref], said));
    const a = all_.sort((x, y) => named(y) - named(x) || off(x) - off(y))[0];
    return a && !(Math.abs(a.x - p.x) < 24 && Math.abs(a.y - p.y) <= 8) ? a : undefined;
  }

  private strike(at?: string): void {
    const far = at ? undefined : this.meant();
    if (far) {
      this.rush = { id: far.id, n: 60 };
      this.bound = this.errand = null;
      this.takes(2);
      return;
    }
    this.queue.push(at ? { t: 'attack', at } : { t: 'attack' });
    this.takes(5);
  }
  /** A guard, put up by a key or a button that may be held down, or else (said, or only tapped) until it has met something. */
  private guard(held = false): void {
    this.queue.push({ t: 'block', on: true });
    this.guardAt = this.uiTick;
    if (!fightOn(this.sim).length) return;
    if (held && !this.settings.pause) return void (this.guarding = false);
    this.guarding = true;
    this.met = false;
    this.beat = Math.max(this.beat, this.settings.pause ? 44 : 24);
  }
  private guardAt = 0;

  keyUp(key: string): void {
    this.held.delete(key);
    if (!this.held.size) this.balked = false;
    if (key !== 'Shift' || this.guarding) return;
    // Only tapped, in a fight: it stays up for long enough to be of use.
    if (this.uiTick - this.guardAt < 6 && fightOn(this.sim).length) this.guard();
    else this.queue.push({ t: 'block', on: false });
  }

  /** Forget held keys, for when the window loses focus. */
  release(): void {
    this.held.clear();
  }

  /** Stop the world while the player is looking elsewhere: it is a poor time to be bitten. */
  pause(): void {
    this.held.clear();
    this.tapDir = [0, 0];
    if (this.modal || this.sim.p.dead || this.sim.state.tick === 0) return;
    this.modals.unshift({ k: 'msg', text: this.sim.text('paused'), any: true });
  }

  /**
   * A typed line, or one of the offers chosen (`how`). A few commands belong to the player's side
   * and never reach the simulation.
   */
  submit(line: string, how: 'typed' | 'offered' = 'typed'): void {
    this.input = '';
    if (!line.trim()) return;
    this.last = line;
    this.remember(`> ${line}`);
    if (how === 'typed') line = this.offered(line);
    if (asksFeedback(line)) return void (this.tally[how]++, this.feedback());
    if (this.account.on && asksAccount(line)) return void (this.tally[how]++, this.openAccount());
    const o = how === 'offered' && this.suggest().find((x) => x.line === line);
    if (o && this.unsure(line, o.label)) return;
    if (this.blow(line)) return void this.tally[how]++;
    const r = this.sim.parser.parse(line);
    this.tally[how]++;
    if (how === 'typed' && !r.ok) this.tally.unparsed++;
    const verb = r.ok ? r.verb : '';
    if (verb === 'save') this.saveMenu();
    else if (verb === 'restore') this.restoreMenu(false);
    else if (verb === 'restart') this.confirmRestart();
    else if (verb === 'help' && !(r.ok && r.nouns.length)) this.pageOut('How to play', this.sim.text(this.helpText).split('\n'));
    else if (verb === 'quit') this.menu();
    else if (verb === 'inventory' && r.ok && !r.nouns.length) this.bag();
    else this.send(line);
  }

  /**
   * The offer a number stands for. Numbers move along as things come and go, so a key pressed just
   * as they did means what it stood for a moment before, if that can still be done, or else nothing.
   */
  private numbered(key: string): string | undefined {
    const now = this.suggest();
    const line = now.find((o) => o.key === key)?.line;
    const { was, at } = this.numbers;
    if (this.uiTick - at > SETTLE || was === null || was[key] === line) return line;
    return now.some((o) => o.line === was[key]) ? was[key] : undefined;
  }
  private numbers: { now: Record<string, string> | null; was: Record<string, string> | null; at: number } = { now: null, was: null, at: 0 };
  /** What each number has stood for since the fight there is began, and where, and when it was last on. */
  private fightKeys: { keys: Map<string, string>; room: string; at: number } | null = null;
  /**
   * For as long as a fight lasts every number goes on meaning what it meant, whatever is used up or put
   * down in the middle of it: a number with nothing behind it any more does nothing, and what is new
   * takes one that nothing has had.
   */
  private keepNumbers(list: Offer[]): void {
    const was = this.fightKeys;
    const on = fightOn(this.sim).length > 0;
    if (!on && (!was || was.room !== this.sim.state.room || this.uiTick - was.at > 60)) return void (this.fightKeys = null);
    const now = (this.fightKeys = was?.room === this.sim.state.room ? was : { keys: new Map(), room: this.sim.state.room, at: 0 });
    if (on) now.at = this.uiTick;
    const free = (k: string): boolean => ![...now.keys.values()].includes(k);
    const fresh = list.filter((o) => !now.keys.has(o.line));
    for (const o of fresh) if (o.key && free(o.key)) now.keys.set(o.line, o.key);
    for (const o of fresh) {
      const k = now.keys.has(o.line) ? undefined : '1234567890'.split('').find(free);
      if (k) now.keys.set(o.line, k);
    }
    for (const o of list) {
      const k = now.keys.get(o.line);
      if (k) o.key = k;
      else delete o.key;
    }
  }
  /** The fight whose buttons keep their places, if there is one: a different thing for each. */
  get embattled(): object | null {
    return this.fightKeys;
  }
  /** Keep note of what the numbers stand for, whenever it changes. */
  private renumber(list: Offer[]): void {
    const { numbers: n } = this;
    const now = Object.fromEntries(list.flatMap((o) => (o.key ? [[o.key, o.line]] : [])));
    if (n.now && Object.keys({ ...n.now, ...now }).every((k) => n.now![k] === now[k])) return;
    this.numbers = { now, was: n.now, at: this.uiTick };
  }

  /** An offer that would spend what there is no getting back, or go a long way in a breath, asks once first. True if it has. */
  private unsure(line: string, label: string, picked = false): boolean {
    const ask = sure(this.sim, line, label, picked);
    if (!ask) return false;
    this.modals.push({ k: 'list', title: ask, lead: true, items: [label, this.sim.text('sure.no')], sel: 1, cancel: true, pick: (i) => void (i === 0 && this.send(line)) });
    return true;
  }

  /** A button's own words, typed, are the button: "pay an armful of firewood", "go deeper". Anything else is left as it is. */
  private offered(line: string): string {
    const plain = (s: string): string => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const said = plain(line);
    if (!said.includes(' ')) return line;
    const row = this.suggest().find((o) => !o.wait && plain(o.label) === said);
    return row ? row.line : line;
  }

  /** A blow or a guard asked for in words, in a fight: the same as the key for it. */
  private blow(line: string): boolean {
    const m = /^(?:(strike|swing|hit|attack|stab)|guard|block|parry|defend|raise (?:my |your |the )?(?:guard|shield))(?: (?:out|now|it|them|him|her|myself))?$/i.exec(line.trim());
    // Said of something further off than an arm: go over, and strike.
    const r = m ? null : this.sim.parser.parse(line);
    const foe = r?.ok && r.verb === 'attack' && r.nouns.length === 1 && !this.modal ? this.meant(r.nouns[0], line) : undefined;
    if (foe) return (this.rush = { id: foe.id, n: 200 }), (this.bound = this.errand = null), true;
    if (!m || !fightOn(this.sim).length) return false;
    if (m[1]) this.strike();
    else this.guard();
    return true;
  }

  /** Send a line to the world, as typed. */
  private send(line: string): void {
    // A new line drops whatever walk the last one was waiting on.
    this.bound = this.errand ? null : this.bound;
    this.errand = this.rush = null;
    this.tries = 0;
    this.queue.push({ t: 'say', line, afoot: true });
    // In a fight, whatever is done takes its moment; only looking and asking are free.
    const verb = this.sim.parser.parse(line);
    if (!(verb.ok && FREE.includes(verb.verb))) this.takes(/^stand your ground$/.test(line) ? 44 : 10);
  }

  /**
   * Things worth doing right here, as ready-made commands: who to talk to, what to pick up or
   * examine, which spells and words are to hand. They are shown as buttons: by the picture where
   * there is a keyboard (with the digit key that does the same), above the pad on a touch screen.
   *
   * Two kinds, kept apart so that a key pressed in a hurry does what it did a moment ago. What is
   * known and carried (the runewords, the spells, the draughts) holds the first numbers, in the
   * order it was learned, and keeps them: a word that is not ready yet stays where it is, with
   * the wait on it. What belongs to this spot comes first in the row, numbered after them: LOOK
   * and the map (or the way out, indoors), which never move, then somebody to talk to and things
   * to take or try, which are free to come and go.
   *
   * In a fight with a wound, the draught goes to the very front, so that a thumb finds it without
   * looking; its number does not change. If there are more than will fit it is spells that go
   * unshown, never a word that a story may be waiting on.
   */
  suggest(): Offer[] {
    if (this.modal || this.content.partial) return [];
    const sim = this.sim;
    const p = sim.p;
    const c = this.content;
    const belt: Offer[] = [];
    for (const id of p.words) {
      const w = Object.values(c.words).find((x) => x.id === id);
      if (!w) continue;
      const left = p.cd[id] ?? 0;
      belt.push(left > 0 ? { label: w.verb.toUpperCase(), line: w.verb, wait: Math.ceil(left / 20) } : { label: w.verb.toUpperCase(), line: w.verb });
    }
    const busy = this.pressed();
    // Each spell keeps its place among the numbers, whether or not it has a button of its own just now.
    const slot = new Map<string, number>();
    const first = belt.length;
    for (const { at, ...o } of spellOffers(sim, busy)) slot.set(o.line, first + at), belt.push(o);
    const unused = first + p.spells.length - belt.length;
    const draughts = p.inv.potion ?? 0;
    const drink: Offer = { label: draughts > 1 ? `Drink a draught (${draughts})` : 'Drink a draught', line: 'drink potion' };
    if (draughts > 0) belt.push(drink);

    // Looking about, and the map (or the way out, indoors), always stand first and in the same
    // place, so that a thumb going to them does not land on something that has just come in ahead.
    // In a fight, what can be done about it comes first, and looking about after it; the rest can wait.
    const fight = fightOffers(sim);
    // (A touch screen has buttons of its own for these two.)
    if (fight.length && !this.pads && fightOn(sim).length) fight.unshift({ label: 'Strike', line: 'strike' }, { label: 'Raise your guard', line: 'guard' });
    const here: Offer[] = [...fight, { label: 'Look around', line: 'look' }];
    if (fight.length) this.talkOffer = null;
    else if (sim.room.scene.kind === 'outdoor') here.push({ label: 'Map', line: 'map' });
    else if (sim.room.doors?.length) here.push({ label: 'Go out', line: 'leave' });
    // What a story is waiting for comes before anything there is to look at.
    const { wanted } = this;
    if (wanted && !fight.length) here.unshift({ label: wanted.label, line: wanted.line, wanted: true });
    const dist = (x: number, y: number): number => Math.hypot(p.x - x, (p.y - y) * 2);
    // By a door, going in at it, as going out is offered indoors.
    if (sim.room.scene.kind === 'outdoor' && sim.room.doors?.some((d) => all(sim, d.if) && dist((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2) <= 70)) here.push({ label: 'Go in', line: 'go in' });
    const people = sim.rs.actors.filter((a) => a.kind === 'npc' && c.chars[a.ref]);
    // Whoever was offered last stays offered a little further off, so that a button does not
    // blink out under a thumb as somebody shifts their feet, or the nearest changes by a step.
    const nearest = people.filter((a) => dist(a.x, a.y) <= TALK).sort((a, b) => dist(a.x, a.y) - dist(b.x, b.y))[0];
    const kept = people.find((a) => a.ref === this.talkOffer && dist(a.x, a.y) <= TALK + 16);
    const who = kept && (!nearest || dist(nearest.x, nearest.y) > dist(kept.x, kept.y) - 6) ? kept : nearest;
    this.talkOffer = who?.ref ?? null;
    // Where several stand together, each has a button, the nearest first: nobody should have to be typed to.
    const others = people.filter((a) => a !== who && dist(a.x, a.y) <= TALK).sort((a, b) => dist(a.x, a.y) - dist(b.x, b.y)).slice(0, 2);
    for (const a of who ? [who, ...others] : []) here.push({ label: `Talk to ${c.chars[a.ref].name.replace(/^The /, 'the ')}`, line: `talk to ${c.chars[a.ref].nouns[0]}` });
    // Somebody hostile who has words and is keeping to their own ground can be spoken to, rather than fought.
    const warden = sim.rs.actors.find((a) => a.kind === 'enemy' && this.parley(a) && dist(a.x, a.y) < 200);
    if (warden && !who) here.push({ label: `Talk to the ${c.enemies[warden.ref].name.replace(/^the /, '')}`, line: `talk to ${c.enemies[warden.ref].nouns[c.enemies[warden.ref].nouns.length - 1]}` });
    const things = sim.things();
    // (Nobody searches a heap of bones with a wolf at their throat.)
    const hands = fight.length > 0 && !sim.rs.actors.some((a) => c.enemies[a.ref]?.ai === 'boss');
    // A thing to be tried with something carried ("lay the log on the hearth") is offered only to whoever carries it.
    // (Not what is standing there: a dog can be called that is not yet at anybody's heel.)
    const about = new Set(sim.rs.actors.filter((a) => a.act !== 'dead').flatMap((a) => (c.enemies[a.ref] ?? c.chars[a.ref])?.nouns ?? []));
    // (In a fight, only what has to do with somebody in it: a name to call.)
    const close = things.filter((t) => dist(t.x, t.y) <= (t.reach ?? 30));
    const touches = (line: string): boolean => {
      const r = sim.parser.parse(line);
      return r.ok && r.nouns.some((n) => about.has(n));
    };
    const muse = hands ? { look: [], lines: [] } : musings(sim);
    const doing = new Set<string>();
    const same = (r: ReturnType<typeof sim.parser.parse>): string => (r.ok ? `${r.verb} ${r.nouns.join(' ')}` : '');
    const lacking = (line: string): boolean => {
      const r = sim.parser.parse(line);
      return r.ok && r.nouns.some((n) => !about.has(n) && !things.some((t) => t.nouns.includes(n)) && Object.values(c.items).some((it) => it.nouns.includes(n)) && !Object.keys(p.inv).some((id) => c.items[id]?.nouns.includes(n)));
    };
    // (What is done at one of the great landmarks is done with what is there, whatever else has the name.)
    // In the dark there is nothing to be seen to try, only the light to make, and what the hand finds.
    // (Many things lying in one place are taken up all together: one by one they can be had from the bag.)
    const heaped = close.filter((t) => t.pile);
    if (heaped.length > 1 && !hands) here.push(sim.state.flags['pack.at'] === sim.state.room ? { label: 'Pick up your pack', line: 'pick up my pack' } : { label: 'Take it all', line: 'take it all' });
    for (const t of sim.isDark() ? close.filter((t) => t.felt) : close) {
      if (t.take && !hands && !(t.pile && heaped.length > 2)) here.push({ label: `Take the ${t.nouns[0]}`, line: `take ${t.nouns[0]}` });
      // (What is the answer to something is not said unasked: there is the thing to be looked at first, and then it can be thought over.)
      const see = muse.look.find((l) => l.t === t)?.word;
      if (see) here.push({ label: `Look at the ${see}`, line: `look ${see}` });
      const lines = hands ? sim.triesOf(t) : triesOn(sim, t).lines;
      for (const line of lines) if (line !== wanted?.line && (t.id === GREAT || !lacking(line)) && (!hands || touches(line))) here[hands ? 'unshift' : 'push']({ label: tryLabel(sim, line), line }), doing.add(same(sim.parser.parse(line)) || line);
    }
    if (p.inv.torch && sim.isDark()) here.push({ label: 'Light the torch', line: 'light torch' });
    // The other way of fighting: a bow carried and not in hand is offered, since it reaches what a
    // blade does not; with the bow in hand, the best blade carried. Otherwise, the weapon put away.
    const carried = Object.keys(p.inv).filter((id) => p.inv[id] > 0 && id !== p.weapon).map((id) => c.items[id]).filter(Boolean);
    const inHand = p.weapon ? c.items[p.weapon] : null;
    const bow = inHand?.kind === 'bow' ? null : carried.find((it) => it.kind === 'bow');
    const blade = inHand?.kind === 'bow' ? carried.filter((it) => it.kind === 'weapon').sort((a, b) => (b.power ?? 0) - (a.power ?? 0))[0] : null;
    // (The one it was changed for only if it is the better of the two, or nothing is in hand; and nobody is armed at over a word.)
    const last = p.other && p.other !== p.weapon && p.inv[p.other] ? c.items[p.other] : null;
    const spare = bow ?? blade ?? (last && (last.power ?? 0) >= (inHand?.power ?? 0) ? last : null);
    if (spare && (!who || busy)) here.push({ label: `Ready the ${spare.name.split(' ').pop()}`, line: `ready ${spare.nouns[0]}` });
    for (const [id, n] of Object.entries(p.inv)) {
      // Things carried that are worth using where the player now stands, as the game's data marks them.
      const it = c.items[id];
      if (n > 0 && it?.offer && all(sim, it.offer.if)) here.push({ label: it.offer.label, line: it.offer.say });
    }
    // (A thing here that is to be lit is the fire: not two buttons for the one.)
    const begun: Offer[] = [];
    for (const o of hands ? [] : c.offers ?? []) {
      if (!all(sim, o.if) || doing.has(same(sim.parser.parse(o.say)))) continue;
      if (!offerHeld(sim, o)) (o.begun ? begun : here).push({ label: offerLabel(sim, o.label), line: o.say, ...(o.begun ? { begun: true as const } : {}) });
    }
    // (What can be made of a house of one's own is offered next to the way out of it, before each thing there is to do in it.)
    const fore = here.findIndex((o) => c.offers?.some((x) => x.fore && x.say === o.line));
    if (fore > 0) here.splice(here.findIndex((o) => o.line === 'leave') + 1, 0, ...here.splice(fore, 1));
    here.unshift(...begun);
    if (muse.lines.length) here.push({ label: 'Think it over', line: 'think' });

    const seen = new Set<string>();
    const once = (list: Offer[]): Offer[] => list.filter((o) => !seen.has(o.line) && seen.add(o.line));
    const fixed = once(belt);
    // (One way in at a door is enough.)
    const free = once(here.some((o) => /^go (in(side$| at )|down$)/.test(o.line)) ? here.filter((o) => o.line !== 'go in') : here);
    // The numbers: the belt's first, in its own order; then what is here, in the order shown.
    [...fixed, ...free].forEach((o, i) => {
      const n = slot.get(o.line) ?? (i < first ? i : i + unused);
      if (n < 10) o.key = String((n + 1) % 10);
    });
    this.keepNumbers([...fixed, ...free]);
    const flask = fixed.find((o) => o.line === drink.line);
    // (By a keyboard the row does not move for the first scratch, either.)
    const front = flask && (p.hp < p.maxHp || !this.pads) && this.pressed() ? [flask] : [];
    const shown = [...front, ...free, ...fixed.filter((o) => !front.includes(o))];
    this.renumber(shown);
    if (shown.length <= OFFERS) return shown;
    // Too many: spells are dropped from the end before anything else.
    const isSpell = (line: string): boolean => line === 'cast' || p.spells.some((id) => line === `cast ${id}` || line.startsWith(`cast ${id} at`));
    let over = shown.length - OFFERS;
    const out = [...shown];
    for (let i = out.length - 1; i >= 0 && over > 0; i--) if (isSpell(out[i].line)) out.splice(i, 1), over--;
    return out.slice(0, OFFERS);
  }

  /** Who "Talk to" was last offered for, so that the offer holds while they are still about. */
  private talkOffer: string | null = null;

  private fightUntil = 0;
  /** When a box or a menu was last put away (uiTick). */
  private closed = -100;

  /** Is a fight on: something hostile close by, or in the middle of a blow? */
  private pressed(): boolean {
    const sim = this.sim;
    const p = sim.p;
    return !p.dead && sim.rs.actors.some((a) => threat(sim, a) && (a.ai.atk > 0 || Math.hypot(a.x - p.x, (a.y - p.y) * 2) < 120));
  }

  /** Is a fight on, or about to be? For the page to know what to put under the thumb. */
  get danger(): boolean {
    return this.pressed();
  }


  /** Which tune suits this moment: the title, a fight, or wherever the player is standing. */
  musicCue(): string {
    const { cues } = this.content;
    if (this.modals.some((m) => m.k === 'list' && m.banner)) return cues.title;
    const sim = this.view;
    const p = sim.p;
    // A fight is on while something hostile is close or mid-swing; the music lingers a little after.
    if (this.pressed()) this.fightUntil = this.uiTick + 70;
    if (this.uiTick < this.fightUntil) return cues.boss && sim.rs.actors.some((a) => hostile(sim, a) && this.content.enemies[a.ref]?.ai === 'boss') ? cues.boss : cues.battle;
    // Where the snow hangs in the air there is nothing at all to be heard, music or anything else.
    if (hangs(sim)) return '';
    // Out of doors after dark, the night has its own music.
    if (cues.night && sim.room.scene.kind === 'outdoor' && sim.daylight() < 0.3) return cues.night;
    if (sim.room.tuneless && all(sim, sim.room.tuneless)) return '';
    return sim.room.music ?? cues.fallback;
  }

  /**
   * A choice the world has put to the player (what to brew, say): a list whose rows each send a
   * line, or open a list of their own in front of it.
   */
  private choice(title: string, rows: ChoiceRow[]): Modal {
    return {
      k: 'list', title, items: rows.map((r) => r.label), sel: 0, cancel: true,
      pick: (i) => {
        const r = rows[i];
        if (r?.rows) this.modals.unshift(this.choice(r.title ?? r.label, r.rows));
        else if (r?.line) {
          this.tries = 0;
          this.queue.push({ t: 'say', line: r.line, afoot: true });
        }
      },
    };
  }

  /** The fold of the conversation menu that the last thing chosen was in, to come back to. */
  private talkFold: string | null = null;
  /** The rows in sight when this conversation began: they keep their places until it is over. */
  private talkKept: Set<string> | null = null;

  /** The conversation menu: what this character can be asked, sold or given right now (see talkRows). */
  private openTalk(): void {
    const id = this.talkingTo!;
    const def = this.content.chars[id];
    const rows = def && !this.wanted?.still ? talkRows(this.sim, id, this.talkKept ?? undefined) : [];
    if (!rows.length || !this.sim.isNear(id, 60)) {
      this.talkingTo = this.talkFold = null;
      return;
    }
    const face = facesHere()?.of(this.sim, def.name, '') ?? undefined;
    this.talkKept ??= new Set(rows.flatMap((r) => ('say' in r ? [r.label] : [])));
    const leave = (): void => {
      this.talkingTo = this.talkFold = null;
      this.parted = this.uiTick;
      // However long the talk was, it is the player who has said that it is over. (A scene marked as one takes its own time.)
      if (this.big && this.big.lull < MARKED) this.big = null;
    };
    // The cursor waits on the row just chosen. If that row has gone (a thing bought, a thing
    // given), it waits on Farewell: never on whatever slid up into its place, which may cost silver.
    const at = (of: { label: string }[], label: string | null): number => {
      const i = label === null ? 0 : of.findIndex((o) => o.label === label);
      return i < 0 ? of.length : i;
    };
    const send = (r: TalkRow): void => {
      this.talkLast = r.label;
      // Standing near enough to talk is not always near enough to trade: the row walks the last step itself.
      this.tries = 0;
      if (r.prefill) {
        leave();
        this.prefill(r.say);
        return;
      }
      chose(this.sim, id, r.say);
      // More than one could change hands: how many is asked, and what it comes to, before anything does.
      const many = howMany(this.sim, r.say);
      if (many) this.modals.unshift(this.choice(this.sim.text('howMany'), many));
      else this.queue.push({ t: 'say', line: r.say, afoot: true });
    };
    const back = (f: TalkFold): void => void ((this.talkFold = null), (this.talkLast = f.label));
    // A fold stands in place of the list it was opened from, and going back opens that again.
    const unfold = (f: TalkFold): Modal => ({
      k: 'list', face, title: def.name, items: [...f.rows.map((o) => this.sim.fill(o.label)), 'Back'], sel: at(f.rows, this.talkLast), cancel: true,
      // (Put away by a line typed over it, it is the conversation that is left.)
      onCancel: (typed) => (typed ? leave() : back(f)),
      pick: (i) => (f.rows[i] ? send(f.rows[i]) : back(f)),
    });
    const fold = rows.find((r): r is TalkFold => 'rows' in r && r.label === this.talkFold);
    // What was chosen out of a fold comes back to it: more may be wanted of the same.
    if (fold) return void this.modals.push(unfold(fold));
    this.talkFold = null;
    this.modals.push({
      k: 'list', face, title: def.name, items: [...rows.map((o) => this.sim.fill(o.label)), 'Farewell'], sel: at(rows, this.talkLast), cancel: true, onCancel: leave,
      pick: (i) => {
        const r = rows[i];
        if (!r) {
          this.talkLast = null;
          leave();
          // Said in passing: there is nothing to answer, or to tap away.
          const bye = goodbye(this.sim, id);
          // (Not over something that has been waiting for the talk to end.)
          if (bye && !this.worthSaying.length) this.sim.note(bye);
        } else if ('rows' in r) {
          this.talkFold = r.label;
          this.talkLast = null;
          this.modals.unshift(unfold(r));
        } else send(r);
      },
    });
  }

  // -------------------------------------------------------------------------------------------
  // Menus and saving

  /** Where closing what is open will lead: back to the menu, or straight back to the game. */
  get backToMenu(): boolean {
    return this.after.length > 0;
  }

  /** Places to come back to once every box is closed, the most recent last. */
  private after: Return[] = [];

  /**
   * With every box closed and nothing still to come of what was chosen: go back to the menu or
   * the bag that it was chosen from. A walk that something chosen sent the player on comes first.
   */
  private resume(): void {
    if (this.modal || this.queue.length || this.errand) return;
    const back = this.after.pop();
    if (back?.to === 'menu') this.menu(back.sel);
    // Not if what was done took the player somewhere else.
    else if (back?.to === 'bag' && back.room === this.sim.state.room && !this.sim.p.dead) this.bag(back.item);
  }

  private menu(sel = 0): void {
    // The menu is the bottom of everything: nothing opened before it is waiting to be gone back to.
    this.after = [];
    const rows: [string, () => void][] = [
      ['Resume', () => {}],
      ['Bag', () => this.bag()],
      ['Map', () => this.send('map')],
      ['Quests', () => this.send('quests')],
      ['Character', () => this.send('skills')],
      ['Journal', () => this.send('journal')],
      ['Save game', () => this.saveMenu()],
      ['Restore game', () => this.restoreMenu(false)],
      ['Settings', () => this.settingsMenu()],
      ...(this.account.on ? [['Account', () => this.openAccount()] as [string, () => void]] : []),
      ['How to play', () => this.pageOut('How to play', this.sim.text(this.helpText).split('\n'))],
      ['Send feedback', () => this.feedback()],
      ['Start again', () => this.confirmRestart()],
    ];
    this.list(this.content.title, rows.map((r) => r[0]), (i) => {
      // Whatever a row opens comes back here when it is closed, with the cursor on that row.
      if (i > 0) this.after.push({ to: 'menu', sel: i });
      rows[i][1]();
    });
    const m = this.modals[0];
    if (m.k === 'list') {
      m.sel = Math.max(0, Math.min(rows.length - 1, sel));
      m.front = true;
      const news: [string, Place][] = [['Bag', 'bag'], ['Map', 'map'], ['Quests', 'quests'], ['Quests', 'feats'], ['Character', 'character']];
      m.fresh = news.filter(([, at]) => fresh(this.sim, at).length).map(([row]) => rows.findIndex((r) => r[0] === row));
    }
  }

  /** What is carried, a row for each kind of thing; choosing one shows it, and what can be done with it. */
  bag(item?: string): void {
    const sim = this.sim;
    const rows = bagRows(sim);
    const news = fresh(sim, 'bag');
    look(sim, 'bag');
    const close = this.backToMenu ? 'Back' : 'Close';
    // How full the pack is, beside the silver: a full pack is worth knowing about before a fight, not after.
    const load = `Load: ${loadText(sim)}${sim.load() > sim.limit() ? ' (slow)' : ''}`;
    const title = `Your bag\n${rows.length ? '' : sim.text('emptyHanded') + '\n'}${load.padEnd(18)} Silver: ${sim.p.gold}${rows.length ? `\n${roadText(sim)}` : ''}`;
    // What lies on the ground here, and what is kept in a chest here, can be gone through from the bag too.
    const ground = groundRows(sim);
    const store = storeHere(sim);
    const kept = store ? storedRows(sim) : [];
    const extra: [string, () => void][] = [];
    if (ground.length) extra.push([`On the ground here (${ground.reduce((n, g) => n + g.n, 0)})`, () => this.heap('ground')]);
    if (store) extra.push([`In the ${store.nouns[0]} (${kept.reduce((n, g) => n + g.n, 0)})`, () => this.heap('store')]);
    this.modals.unshift({
      k: 'list', title, lead: true, items: [...rows.map((r) => weighed(r.label, r.weight)), ...extra.map((e) => e[0]), close], cancel: true, bag: rows.map((r) => r.id), fresh: rows.flatMap((r, i) => (news.includes(r.id) ? [i] : [])),
      sel: Math.max(0, item?.startsWith(':') ? rows.length + extra.findIndex((e) => e[0].startsWith(item === ':ground' ? 'On the ground' : 'In the')) : rows.findIndex((r) => r.id === item)),
      pick: (i) => (rows[i] ? this.itemMenu(rows[i].id) : extra[i - rows.length]?.[1]()),
    });
  }

  /**
   * What lies on the ground here, or what is kept in the chest here: a row for each kind, and
   * choosing one takes it (one, or all of them) into the pack.
   */
  private heap(where: 'ground' | 'store'): void {
    const sim = this.sim;
    const rows = where === 'ground' ? groundRows(sim) : storedRows(sim);
    const store = storeHere(sim);
    const back = where === 'ground' ? ':ground' : ':store';
    const from = where === 'store' && store ? ` from ${store.nouns[0]}` : '';
    const title = where === 'ground' ? 'On the ground here' : `In the ${store?.nouns[0] ?? 'chest'}`;
    const lot = Number(where === 'ground' && rows.length > 1);
    const empty = rows.length ? '' : `\n${sim.text(where === 'ground' ? 'nothingDown' : 'storeEmpty')}`;
    this.modals.unshift({
      k: 'list', title: `${title}${empty}\nLoad: ${loadText(sim)}`, lead: true, items: [...(lot ? ['Take it all'] : []), ...rows.map((r) => weighed(r.label, r.weight)), 'Back'], sel: 0, cancel: true,
      onCancel: () => this.bag(back),
      pick: (i) => {
        if (lot && !i) return this.send('take it all');
        const r = rows[i - lot];
        if (!r) return this.bag(back);
        // A word for it that nothing else lying there answers to.
        const nouns = this.content.items[r.id].nouns;
        const noun = nouns.find((w) => rows.every((o) => o.id === r.id || !this.content.items[o.id].nouns.includes(w))) ?? nouns[0];
        const acts = [{ label: 'Take one', line: `take ${noun}${from}` }, ...(r.n > 1 ? [{ label: `Take all ${r.n}`, line: `take all ${noun}${from}` }] : [])];
        this.modals.unshift({
          k: 'list', title: `${cap(r.label)}\nWeighs ${sim.weight(r.id)}${r.n > 1 ? ' each' : ''}. Load: ${loadText(sim)}`, lead: true,
          items: [...acts.map((a) => a.label), 'Back'], sel: 0, cancel: true,
          onCancel: () => this.heap(where),
          pick: (j) => {
            const a = acts[j];
            if (!a) return this.heap(where);
            // Back to the bag afterwards, to go on sorting.
            this.after.push({ to: 'bag', item: back, room: sim.state.room });
            this.send(a.line);
          },
        });
      },
    });
  }

  /** One thing from the bag: what it is, what it weighs, and the things that can be done with it. */
  private itemMenu(id: string): void {
    const sim = this.sim;
    const it = this.content.items[id];
    const acts = itemActions(sim, id);
    const n = sim.p.inv[id] ?? 0;
    const each = sim.weight(id);
    const weight = it?.keep ? 'Weighs nothing to speak of.' : each === 0 ? 'Weighs next to nothing.' : it?.per ? `${n > 1 ? `Weighs ${sim.bulk(id, n)} in all` : 'Weighs hardly anything'}: ${it.per} of them come to ${each}.` : `Weighs ${each}${n > 1 ? ` each, ${each * n} in all` : ''}.`;
    this.modals.unshift({
      k: 'list', title: `${cap(it?.name ?? id)}${n > 1 ? ` x${n}` : ''}\n${weight}${sim.onPerson(id) && n === 1 ? (sim.p.weapon === id || sim.p.shield === id ? ' In hand, not in the pack.' : ' Worn, not in the pack.') : ''}\n${it ? sim.lookOf(it) : ''}`, lead: true,
      items: [...acts.map((a) => a.label), 'Back'], sel: 0, cancel: true, item: id,
      onCancel: () => this.bag(id),
      pick: (i) => {
        const a = acts[i];
        if (!a) return this.bag(id);
        if (this.unsure(a.line, a.label, true)) return;
        // Something that is not used up by this comes back to the bag afterwards.
        if (!it?.consumed) this.after.push({ to: 'bag', item: id, room: sim.state.room });
        this.send(a.line);
      },
    });
  }

  /** The place under the open map's cursor, if the player can walk there by the way they know (see journey.ts). */
  mapTarget(): string | null {
    const m = this.modal;
    if (m?.k !== 'map' || !(m.dx || m.dy)) return null;
    const at = cellOf(this.content, this.sim.state.room);
    if (!at) return null;
    const id = placeAt(this.content, at[0] + m.dx, at[1] + m.dy);
    return journeyBar(this.sim, id) ? null : id;
  }

  /** Why the place under the open map's cursor cannot be walked to from here, if it cannot. */
  mapBar(): string | null {
    const m = this.modal;
    const at = cellOf(this.content, this.sim.state.room);
    if (m?.k !== 'map' || !(m.dx || m.dy) || !at) return null;
    return journeyBar(this.sim, placeAt(this.content, at[0] + m.dx, at[1] + m.dy));
  }

  /** Asked from the map: walk to the place under its cursor? Staying goes back to the map. */
  private askJourney(id: string): void {
    const m = this.modals.shift();
    const sim = this.sim;
    const needs = journeyNeeds(sim, id);
    const ask = [sim.text('journeyAsk', roomOf(this.content, id)?.name ?? id).replace('%h', journeyTime(sim, id)), needs].filter(Boolean).join(' ');
    this.list(ask, [sim.text('journeyGo'), ...(needs ? [sim.text('journeyBag')] : []), sim.text('journeyStay')], (i) => {
      if (needs && i === 1) return this.bag();
      // Gone from here: whatever menu the map was opened from is not to be gone back to.
      if (i === 0) (this.after = []), this.queue.push({ t: 'journey', to: id });
      else if (m) this.modals.unshift(m);
    });
  }

  /** Point the open map's cursor at a place, or as near to it as the map goes. */
  pointMap(dx: number, dy: number): void {
    const m = this.modal;
    if (m?.k !== 'map') return;
    const [x0, y0, x1, y1] = this.mapBounds();
    m.dx = Math.max(x0, Math.min(x1, dx));
    m.dy = Math.max(y0, Math.min(y1, dy));
  }

  /** How far the map's cursor may go, as offsets from where the player stands: the country known so far, and a step beyond. */
  private mapBounds(): [number, number, number, number] {
    const cells = greatHands.chart?.(this.content, this.sim.state.flags, this.sim.state.room) ?? [];
    const here = cells.find((c) => c.here) ?? { x: 0, y: 0 };
    const xs = cells.map((c) => c.x - here.x);
    const ys = cells.map((c) => c.y - here.y);
    return [Math.min(-1, ...xs) - 1, Math.min(-1, ...ys) - 1, Math.max(1, ...xs) + 1, Math.max(1, ...ys) + 1];
  }

  private settingsMenu(sel = 0): void {
    const s = this.settings;
    const flip = (k: 'music' | 'sound' | 'tapToWalk' | 'stats' | 'pause') => (i: number): void => {
      s[k] = !s[k];
      this.tapDir = [0, 0];
      this.keepSettings();
      // Back to the same row, so a setting can be flipped to and fro.
      this.settingsMenu(i);
    };
    const rows: [string, (i: number) => void][] = [
      [`Music: ${s.music ? 'on' : 'off'}`, flip('music')],
      [`Sound effects: ${s.sound ? 'on' : 'off'}`, flip('sound')],
      [`Walking: ${s.tapToWalk ? 'tap to start and stop' : 'hold the key'}`, flip('tapToWalk')],
      [
        // Gentle is gentle with the cold as well, where there is any: it does not bite at all.
        `${this.content.cold ? 'Fights and cold' : 'Fights'}: ${this.sim.state.flags.gentle ? 'gentle' : 'fair'}`,
        (i) => {
          // This one belongs to the game in progress, and is saved with it.
          const gentle = !this.sim.state.flags.gentle;
          this.sim.state.flags.gentle = gentle;
          this.queue.push({ t: 'ease', gentle });
          this.settingsMenu(i);
        },
      ],
      ...(this.content.fight ? [[`Pause fights until I act: ${s.pause ? 'on' : 'off'}`, flip('pause')] as [string, (i: number) => void]] : []),
      [`Anonymous play statistics: ${s.stats ? 'on' : 'off'}`, flip('stats')],
      ['Privacy', (i) => (this.visit('/privacy.html'), this.settingsMenu(i))],
      // Back to the menu these were opened from: closing them is enough.
      ['Back', () => {}],
    ];
    this.list('Settings', rows.map((r) => r[0]), (i) => rows[i][1](i));
    const m = this.modals[0];
    if (m.k === 'list') m.sel = sel;
  }

  /** Saved games that turned out, when tried, not to load. */
  private failed = new Set<string>();

  /** The game in a slot, if there is one and it can be taken up. A place that is no more is no bar to that: see Sim.adopt. */
  private read(slot: string): SaveFile | null {
    try {
      const f = JSON.parse(this.store.get(`thanes-quest:save:${slot}`) ?? 'null') as SaveFile | null;
      return f && f.v === 1 && f.state?.v === 1 && f.content === this.content.saveVersion && !this.failed.has(slot) ? f : null;
    } catch {
      return null;
    }
  }

  /** Why the game in a slot cannot be taken up; null if it can, or if there is none. */
  private unfit(slot: string): Unfit | null {
    const raw = this.store.get(`thanes-quest:save:${slot}`);
    if (!raw || this.read(slot)) return null;
    try {
      const { content } = JSON.parse(raw) as SaveFile;
      if (content < this.content.saveVersion) return 'oldSave';
      if (content > this.content.saveVersion) return 'newerSave';
    } catch {
      // Not to be read at all.
    }
    return 'brokenSave';
  }

  /** The time by the clock on the wall, in milliseconds. Not given, nobody is ever found to have been away overnight. */
  clock?: () => number;
  /** A game has just been taken up again; and whether a night has gone by since it was put down. */
  private back: { night: boolean } | null = null;

  /** Told of whatever goes wrong with saved games, for whoever makes the game to hear of it. */
  trouble: (what: 'save' | 'restore', error: unknown) => void = () => {};
  /** The player has been told that this browser is not keeping the game. */
  private unkept = false;

  /**
   * Put a game in a slot. If the browser will not have it (its storage is full, or shut, as in some
   * private windows) the player is told, once: nobody should find out by losing an evening's play.
   */
  private put(slot: string, file: string): boolean {
    const key = `thanes-quest:save:${slot}`;
    try {
      // A game that cannot be taken up is not written over: it is set aside under a name of its own.
      const there = this.unfit(slot) && this.store.get(key);
      if (there) {
        try {
          this.store.set(`thanes-quest:old:${slot}`, there);
        } catch {
          // No room for both: the game being played comes first.
        }
      }
      this.store.set(key, file);
      this.failed.delete(slot);
      return true;
    } catch (e) {
      if (!this.unkept) {
        this.unkept = true;
        this.trouble('save', e);
        this.message(this.sim.text('unkept'));
      }
      return false;
    }
  }

  private keepSettings(): void {
    try {
      this.store.set('thanes-quest:settings', JSON.stringify(this.settings));
    } catch {
      // They hold until the page is closed. If games cannot be kept either, the player is told that.
    }
  }

  /**
   * Keep the game as it stands, if nothing in the room is hostile: as the latest game, and as the
   * last safe place. It is done every few seconds, at once when something is earned, and when the
   * page is put away, so "Continue" takes up the game where it was left, not where the room began.
   * A game not yet begun (nothing earned) is not kept: it must not pose as a game in progress.
   */
  keep(): void {
    const sim = this.sim;
    if (!sim.state.score || sim.p.dead || sim.rs.actors.some((a) => threat(sim, a))) return;
    this.keptAt = sim.state.tick;
    this.keptScore = sim.state.score;
    this.save('auto', true);
    this.save('safe', true);
  }

  save(slot: string, quiet = false): void {
    const st = this.sim.state;
    if (st.player.dead) return;
    const label = `${this.sim.placeName()}, ${renown(this.sim).points} renown`;
    const told = this.unkept;
    const kept = this.put(slot, JSON.stringify({ v: 1, content: this.content.saveVersion, label, state: st, ...(this.clock ? { at: this.clock() } : {}), ...(this.waitingTurn.length ? { owed: this.waitingTurn } : {}) } satisfies SaveFile));
    // Whoever asks for a save is told how it went every time.
    if (!quiet && (kept || told)) this.message(this.sim.text(kept ? 'saved' : 'unkept'));
  }

  restore(slot: string): boolean {
    const f = this.read(slot);
    if (!f) return false;
    // How fights go is the player's setting, not the saved game's: a game taken up again from
    // before it was changed goes on as it was last set.
    const gentle = this.sim.state.flags.gentle;
    try {
      this.fresh(f.state);
    } catch (e) {
      // It was not to be: the game that was being played, if any, goes on.
      this.failed.add(slot);
      this.trouble('restore', e);
      return false;
    }
    if (gentle !== undefined) this.sim.state.flags.gentle = gentle;
    if (Array.isArray(f.owed)) this.waitingTurn.unshift(...f.owed);
    return true;
  }

  private slotLabels(withAuto: boolean): { ids: string[]; labels: string[] } {
    const ids = withAuto ? ['auto', 'safe', ...SLOTS, ...KEPT.filter((k) => this.store.get(`thanes-quest:save:${k}`))] : SLOTS;
    const names: Record<string, string> = { auto: 'Latest', safe: 'Last safe place' };
    const labels = ids.map((id) => `${names[id] ?? id}: ${this.read(id)?.label ?? this.sim.text(`${this.unfit(id) ?? 'emptySlot'}Label`)}`);
    return { ids, labels };
  }

  private saveMenu(): void {
    const { ids, labels } = this.slotLabels(false);
    this.list('Save to which slot?', [...labels, 'Back'], (i) => i < ids.length && this.save(ids[i]));
  }

  /**
   * What a dead player may do. First, as a rule, the last place nothing was hunting them: a fight
   * lost is better tried again from before it began than from the middle of it.
   */
  private deathMenu(): void {
    const safe = this.read('safe');
    const where = safe && roomOf(this.content, safe.state.room)?.name;
    const rows: [string, () => void][] = [
      // Tried again, it is tried whole: from the last safe place, and with the wounds that were
      // carried into it mended, so that a fight lost does not set up the next one to be lost.
      ...(where ? [[`Try again from ${where}`, () => this.restore('safe') && this.mended() && this.beats.push({ e: 'restore' })] as [string, () => void]] : []),
      ['Restore a saved game', () => this.restoreMenu(true)],
      // (Asked about first, as it is everywhere: one press of Up from the top of this list comes round to it.)
      ['Start again', () => this.confirmRestart(() => this.deathMenu())],
    ];
    this.modals.push({ k: 'list', title: this.sim.text('deathPrompt'), items: rows.map((r) => r[0]), sel: 0, cancel: false, pick: (i) => rows[i][1]() });
  }

  /** Whole again, as somebody is who comes back to try a thing a second time. */
  private mended(): true {
    const p = this.sim.p;
    p.hp = p.maxHp;
    p.sp = p.maxSp;
    return true;
  }

  private restoreMenu(afterDeath: boolean): void {
    const { ids, labels } = this.slotLabels(true);
    const back = (): void => {
      if (!afterDeath) return;
      // Dead players must choose again; there is no game to go back to.
      this.deathMenu();
    };
    this.list('Restore which game?', [...labels, 'Back'], (i) => {
      if (i >= ids.length || !this.restore(ids[i])) {
        if (i < ids.length) this.message(this.sim.text(this.unfit(ids[i]) ?? 'emptySlot'));
        back();
      } else this.beats.push({ e: 'restore' });
    }, !afterDeath);
  }

  private confirmRestart(no?: () => void): void {
    this.list('Start again from the beginning?', ['No', 'Yes'], (i) => (i === 1 ? this.restart() : no?.()), !no);
  }

  restart(): void {
    const gentle = this.sim.state.flags.gentle;
    this.fresh();
    if (gentle !== undefined) this.sim.state.flags.gentle = gentle;
    this.beats.push({ e: 'start', d: 'again' });
  }
}

