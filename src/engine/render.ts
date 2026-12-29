// Draws one frame into a 320x200 indexed framebuffer from the simulation and interface state.
// Pure with respect to the game: it reads state and keeps only caches.

import { greatHands } from './greats';
import { above, below, type Beyond } from './beyond';
import { coldOn, fireLow, stage as coldStage, warmth } from './cold';
import { breathes, rears, sunk, charSprite, type Facing, type Sprite } from './doll';
import { ROW, drawText, notePages, wrap } from './font';
import { depthOf, made, parseWild, roomOf } from './frontier';
import { ICONS } from './icons';
import { bayer4, clamp, hash2, mix, vnoise } from './noise';
import { PALE, EMBER_OF, MOON_OF, R, UI, blendThreshold, sceneColour, spriteColour } from './palette';
import { hostile, keeping, postOf, threat } from './combat';
import { scents } from './brew';
import { met, moveOf } from './foes';
import { ravensNear } from './wildlife';
import { GAP, HERD, auroraNight, herdPassing } from './rare';
import { thawAt, yearNow } from './thaw';
import { flyLow, sightDist, skyView, squareAcross, squareAlong, type SkyView } from './weather';
import { facesHere } from './looks';
import { all } from './rules';
import { PH, PW, Recent, deep, flameAt, type Flame, type Scene } from './scene';
import { FACED, type Shell } from './shell';
import { DAY_LENGTH, type Sim } from './sim';
import { mainGround, showing } from './walk';
import { countryOf } from './works';
import type { Act, ActorState, CharSpec, Dir, EnemyDef, Faces, Look, SceneDef, Shot } from './types';

export const SW = 320;
export const SH = 200;
const PIC_Y = 8;
/** Rows kept to draw on under the picture, for whoever is walking on the ground there. */
const ROOM = 44;

const facingOf = (d: Dir): Facing => (d === 'left' || d === 'right' ? 'side' : d);
const beast = (spec: CharSpec): boolean => !!spec.body && spec.body !== 'human';

/** How far above the top of the picture the sky's furthest point is reckoned to stand, in rows (see Renderer.feetOf). */
const FAR = 512;

/** How long a draught of anything lasts, in ticks: what its bar is measured against. */
const LASTS = 4800;
/** The draughts with names of their own: what they are called here, their flag, and what they stand for. */
const BLENDS: [string, string, string[]][] = [['Owl', 'owl', ['hush', 'keen', 'light', 'clear']], ['Wolf', 'pack', ['hush', 'keen']], ['Hare', 'hare', ['hush', 'warm']], ['Clear', 'clearhead', ['still', 'light', 'clear']]];

/** What a keen nose makes out over the edge of the picture: small marks, a row to a string. */
const SCENTS: Record<string, string[]> = {
  paw: ['.#.#.#.', '.#.#.#.', '.......', '..###..', '.#####.', '..#.#..'],
  hoof: ['..#.#..', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '..#.#..'],
  bird: ['...#...', '.#.#.#.', '..###..', '...#...', '...#...', '...#...'],
  man: ['...#...', '...#...', '..#.#..', '..###..', '.#...#.', '#..#..#'],
  dead: ['..###..', '.#####.', '.#.#.#.', '.#####.', '..#.#..', '..###..'],
};
/** The mark for a kind of thing that lives: by its body, and by whether it is still alive. */
const scentOf = (def: EnemyDef | undefined): string => (!def ? 'paw' : def.undead ? 'dead' : ({ deer: 'hoof', bird: 'bird', human: 'man' } as Record<string, string>)[def.spec.body ?? 'human'] ?? 'paw');
/** The most that fog or driven snow hides of anything standing within reach: a ghost of it always shows. */
const THING_VEIL = 0.8;
/** How much of the hero has to show past what stands in front of him: with any less, he is drawn through it. */
const HIDDEN = 0.3;
/** And something coming for the hero through it: enough of a shape to be seen before it arrives. */
const FOE_VEIL = 0.62;

/** Further off than anything can be. */
const NEVER = 5000;
/** A horizontal noise, for the gusts in a storm. */
const gustNoise = (() => {
  const n = new Float32Array(64 * 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) n[y * 64 + x] = vnoise(x * 0.18, y * 0.3, 77);
  return n;
})();

// The loops that every point of the picture goes through in a storm or a fog. They stand by
// themselves, with all they need handed to them, because a browser makes far quicker work of a
// small plain function than of the same loop inside a large one: some four times quicker, here.

/** How much further off a gust lets a point be seen, or how much less, along four rows of the picture. */
function gustRow(gusts: Float64Array, from: number, to: number, noise: Float32Array, row: number, drift: number, most: number): void {
  for (let x = from; x < to; x++) gusts[x] = (noise[row + (((x - drift) >> 2) & 63)] - 0.5) * most;
}
/** Lose a row in the pale wherever it is too far off: all of it stands at the one distance up and down the picture. (What is less than nothing far is kept so when squared.) */
function loseRow(sheet: Uint8Array, i: number, x: number, to: number, pale: Uint8Array, p: number, gusts: Float64Array, enough: Float64Array, k: number, across: Float64Array, own: number): void {
  for (; x < to; i++, x++, p++) {
    const far = enough[k + (x & 3)] - gusts[x];
    if (across[x] + own > far * Math.abs(far)) sheet[i] = pale[p];
  }
}
/** The same for a row of the picture, where each point stands on ground of its own. */
function losePoints(fb: Uint8Array, top: number, i: number, x: number, to: number, pale: Uint8Array, gusts: Float64Array, enough: Float64Array, k: number, across: Float64Array, feet: Int16Array, along: Float64Array): void {
  for (; x < to; i++, x++) {
    const foot = feet[i];
    const far = enough[(foot >> 10) * 16 + k + (x & 3)] - gusts[x];
    if (across[x] + along[foot & 1023] > far * Math.abs(far)) fb[i + top] = pale[i];
  }
}

/** Something here that takes a whole fight to bring down, and has its name across the top of the picture. */
const great = (sim: Sim): ActorState | undefined => sim.rs.actors.find((a) => a.kind === 'enemy' && a.act !== 'dead' && (sim.content.enemies[a.ref]?.ai === 'boss' || (a.ai.seen > 0 && !(a.ai.post > 0 && a.act === 'sit') && !!sim.content.enemies[a.ref]?.phases)));

/** The points of a sprite that are drawn, each twice its place, and one more at the edge. */
const pointsOf = new WeakMap<Sprite, number[]>();

export class Renderer {
  readonly fb = new Uint8Array(SW * (PIC_Y + PH + ROOM));
  private pics = new Recent<Uint8Array>(24);
  private sprites = new Map<string, Sprite>();
  /** How dark the picture should be shown, 0 (day) to 1 (night). Indoors it is always 0. */
  night = 0;
  /** The message box on screen, if any: it is not dimmed by night. */
  overlay: { x: number; y: number; w: number; h: number } | null = null;
  /** The first of the rows at the foot of the picture borrowed for words, or -1: not dimmed by night either. */
  band = -1;
  /**
   * How many columns of the picture to show, at most. A phone held upright is narrow: there the
   * picture is shown larger, a part of it at a time, and the part shown follows the hero (and
   * whatever is coming for him).
   */
  zoomW = SW;
  /** The columns of the framebuffer being shown just now: the line across the top is drawn inside them. */
  view = { x: 0, w: SW };
  /** Where the view is, unrounded, and the room it was in: it glides, except into a new room. */
  private cam = { x: 0, room: '', at: 0 };
  /**
   * Rows of the place to draw beyond the picture, over it (more sky, or a high roof) and under it
   * (the ground running on toward the eye, as far as it can be walked on). A phone held upright is
   * taller than the picture is, and shows them down to where the controls are.
   */
  extra = { up: 0, down: 0 };
  /** How many of the rows under the picture anybody may be drawn on: those that can be walked on. */
  private get low(): number {
    return this.bare ? Math.min(deep, this.extra.down, ROOM) : 0;
  }
  /** What is drawn on those rows just now, `extra.up` rows and `extra.down` rows of indexed colour. */
  top = new Uint8Array(0);
  foot = new Uint8Array(0);
  /** Which row of the framebuffer the first row on the page is: above it (negative), where rows are drawn over the picture. */
  get row0(): number {
    return this.bare ? PIC_Y - this.extra.up : 0;
  }
  /** On a phone or a tablet the page itself shows the bars, the names, the words, and the frost and blood at the edges: nothing is written or drawn over the picture. */
  bare = false;
  /** Looking about: how far the view has been dragged from where it would be. It goes back as the hero moves. */
  peek = 0;
  /** The falling snow's own clock: it stands still while ISKA holds it. */
  private snowT = 0;
  private snowAt = 0;
  /** Where whatever follows at the hero's heel stands: it is only drawn, and the simulation knows nothing of it. */
  private trail: { room: string; tick: number; x: number; y: number; dir: Dir; act: Act; frame: number; t: number } | null = null;

  /** Move what follows at the hero's heel on toward a stride behind him, once for each tick gone by. */
  private heel(room: string, tick: number, p: { x: number; y: number; dir: Dir }, off = 16): { x: number; y: number; dir: Dir; act: Act; frame: number } {
    const back = p.dir === 'left' ? off : p.dir === 'right' ? -off : p.x > 160 ? 2 - off : off - 2;
    const [tx, ty] = [Math.max(8, Math.min(PW - 9, p.x + back)), p.y + (p.dir === 'up' ? 6 : p.dir === 'down' ? -6 : 1)];
    let f = this.trail;
    if (!f || f.room !== room || tick < f.tick || tick - f.tick > 40) f = this.trail = { room, tick, x: tx, y: ty, dir: tx > p.x ? 'left' : 'right', act: 'idle', frame: 0, t: 0 };
    for (; f.tick < tick; f.tick++) {
      const [dx, dy] = [tx - f.x, ty - f.y];
      const far = Math.hypot(dx, dy * 2);
      if (far < 3) {
        f.act = 'idle';
        f.dir = p.x >= f.x ? 'right' : 'left';
        continue;
      }
      const v = Math.min(far, far > 30 ? 2.6 : 1.8) / far;
      f.x += dx * v;
      f.y += dy * v;
      f.act = 'walk';
      if (Math.abs(dx) > 0.5) f.dir = dx > 0 ? 'right' : 'left';
      f.t++;
      f.frame = Math.floor(f.t / 2) & 3;
    }
    return f;
  }

  /** The note under the picture last drawn, and when it was first drawn: a long one is shown a page at a time. */
  private noteSeen = '';
  private noteFrom = 0;
  private noteTill = 0;
  /** Where the rows of the list on screen are, so a tap can pick one. */
  private listRows: { x: number; y: number; w: number; n: number; pitch: number; first: number } | null = null;

  /** Which row of the open list contains a framebuffer point, or -1. */
  hitList(x: number, y: number): number {
    const r = this.listRows;
    if (!r || x < r.x || x >= r.x + r.w || y < r.y - 6 || y >= r.y + r.n * r.pitch + 6) return -1;
    // A finger is not a pointer: take the nearest row.
    return r.first + Math.max(0, Math.min(r.n - 1, Math.floor((y - r.y) / r.pitch)));
  }

  private pic(id: string, sc: Scene, grey = false): Uint8Array {
    const key = grey ? `${id}|grey` : id;
    let pic = this.pics.get(key);
    if (!pic) {
      pic = new Uint8Array(PW * PH);
      for (let y = 0; y < PH; y++)
        for (let x = 0; x < PW; x++) {
          const i = y * PW + x;
          // Under cloud the blue goes out of the sky: grey, a little lighter toward the skyline.
          pic[i] = grey && sc.ramp[i] === R.sky && sc.pri[i] === 0 && sc.mix[i] <= blendThreshold(x, y) ? sceneColour(R.snow, 0.5 + 0.32 * sc.shade[i], x, y) : this.ground(sc, i, x, y, 1);
        }
      this.pics.set(key, pic);
    }
    return pic;
  }

  /** The weather here as it was last drawn (or null for none). */
  private sky: SkyView | null = null;
  private skyHz = 60;
  private hero = { x: 0, y: 0 };

  /**
   * How far into the fog or the snow a point on the ground is, 0 (clear) to 1 (lost): measured from
   * the hero as the fight measures it, so that what the picture hides is what the words do not tell.
   */
  private veilAt(gx: number, gy: number, x: number, y: number, tick: number, most = 0.97): number {
    const v = this.sky;
    if (!v || !v.sight) return 0;
    const d = sightDist(gx - this.hero.x, gy - this.hero.y);
    const span = v.sight < 120 ? 50 : 110;
    let a = (d - v.sight + 20) / span;
    // In a wind the snow comes in gusts: the veil thickens and thins, and runs with it.
    if (v.wind > 1) {
      const n = gustNoise[((y >> 2) & 31) * 64 + ((((x - Math.round(tick * v.wind * 0.7 * v.way)) >> 2) % 64) + 64) % 64];
      a += (n - 0.5) * 0.5;
    }
    return clamp(a) * Math.min(most, v.sight <= 100 ? 0.97 : v.sight <= 160 ? 0.85 : 0.5);
  }

  /** The colour of the fog or the falling snow at a point: pale, and a little greyer in a storm. */
  private veilColour(x: number, y: number): number {
    return sceneColour(R.snow, this.sky?.kind === 'fog' ? 0.86 : 0.74 + 0.08 * (y / PH), x, y);
  }

  /** The fog or the snow by itself, a whole picture of it: the fog's, and a storm's. */
  private static veils = [true, false].map((fog) => {
    const px = new Uint8Array(PW * PH);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) px[y * PW + x] = sceneColour(R.snow, fog ? 0.86 : 0.74 + 0.08 * (y / PH), x, y);
    return px;
  });
  /**
   * Where on the ground each point of a picture stands, as a row (from FAR above the top of it): what
   * is drawn there stands at its own foot; the sky is beyond the skyline. With 1024 added for what
   * stands on ground that can be walked to: that keeps a ghost of its shape, to be found by.
   */
  private feet = new WeakMap<Scene, Int16Array>();
  private feetOf(sc: Scene, hz = this.skyHz): Int16Array {
    let feet = this.feet.get(sc);
    if (!feet) {
      this.feet.set(sc, (feet = new Int16Array(PW * PH)));
      const edge = hz + 6;
      for (let y = 0; y < PH; y++)
        for (let x = 0; x < PW; x++) {
          const i = y * PW + x;
          const off = sc.far ? sc.far[i] & 127 : 0;
          const gy = sc.pri[i] > 0 ? sc.pri[i] : off ? Math.min(y, Math.round(sc.walkTop + 10 - off * 2.4)) : y >= edge ? y : Math.round(y - (edge - y) * 3);
          feet[i] = gy + FAR + (sc.pri[i] > 0 && gy >= sc.walkTop ? 1024 : 0);
        }
    }
    return feet;
  }
  /** How far off across the picture, and up and down it, squared: tables, filled for where the hero stands. */
  private across = new Float64Array(PW);
  private along = new Float64Array(1024);
  private gusts = new Float64Array(PW);

  /**
   * Lay the fog or the falling snow over the picture as it stands, by how far off each point of the
   * ground is. It is `veilAt` for every point, turned about so that there is next to nothing to do
   * for each: how far off a point must be for the snow to take it depends only on its place in the
   * dither (and on the gust it is in), so the distances are compared squared, out of tables.
   */
  private veil(sc: Scene, tick: number): void {
    const v = this.sky;
    if (!v || !v.sight) return;
    const { fb, across, along } = this;
    const feet = this.feetOf(sc);
    const pale = Renderer.veils[v.kind === 'fog' ? 0 : 1];
    const span = v.sight < 120 ? 50 : 110;
    for (let x = 0; x < PW; x++) across[x] = squareAcross(x - this.hero.x);
    for (let i = 0; i < along.length; i++) along[i] = squareAlong(i - FAR - this.hero.y);
    // For each place in the dither, how far off is far enough: for the ground, and for what stands on it.
    const cap = v.sight <= 100 ? 0.97 : v.sight <= 160 ? 0.85 : 0.5;
    const enough = Float64Array.from({ length: 32 }, (_, k) => {
      const share = (bayer4(k & 3, (k >> 2) & 3) * 0.94 + 0.03) / Math.min(k < 16 ? 0.97 : THING_VEIL, cap);
      // (Never lost: further than anything is.)
      return share < 1 ? v.sight - 20 + span * share : NEVER;
    });
    // In a wind the snow comes in gusts: the veil thickens and thins, and runs with it.
    const drift = Math.round(tick * v.wind * 0.7 * v.way);
    const { x: from, w } = this.view;
    const to = from + w;
    const { gusts } = this;
    const windy = v.wind > 1;
    const gust = (y: number): void => gustRow(gusts, from, to, gustNoise, ((y >> 2) & 31) * 64, drift, 0.5 * span);
    if (!windy) gusts.fill(0);
    // Over and under the picture a whole row stands at the one distance: the sky's, beyond everything, or its own.
    const { up } = this.extra;
    const widest = Math.max(across[from], across[to - 1]);
    const ground = [...enough.subarray(0, 16)].filter((d) => d < NEVER);
    const [least, most] = [Math.max(0, Math.min(...ground) - span / 4) ** 2, (Math.max(0, ...ground) + span / 4) ** 2];
    const beyond = (sheet: Uint8Array, rows: number, turn: number, own: (y: number) => number): void => {
      let blown = -1;
      for (let y = 0; y < rows; y++) {
        const k = (y + turn) & 3;
        const off = along[own(y) + FAR];
        const [i, p] = [y * PW + from, (turn || y >= PH ? k : y) * PW + from];
        // Near by, nothing in the row can be lost; and far enough off, all of it is that ever is.
        if (widest + off < least) continue;
        if (off > most) {
          for (let c = 0; c < 4; c++) if (enough[k * 4 + ((from + c) & 3)] < NEVER) for (let n = c; n < w; n += 4) sheet[i + n] = pale[p + n];
          continue;
        }
        if (windy && blown !== y >> 2) gust(y), (blown = y >> 2);
        loseRow(sheet, i, from, to, pale, p, gusts, enough, k * 4, across, off);
      }
    };
    if (!this.lost) beyond(this.top, up, 4 - (up & 3), () => -400);
    else if (!this.lost.done) {
      // (All the width of it, and not only what is in view: it is kept.)
      const { top } = this.lost;
      for (let y = 0, k = -up & 3; y < up; y++, k = (k + 1) & 3) for (let x = 0; x < PW; x++) if (enough[k * 4 + (x & 3)] < NEVER) top[y * PW + x] = pale[k * PW + x];
      this.top.set(top);
      this.lost.done = true;
    }
    beyond(this.foot, this.extra.down, 0, (y) => Math.min(PH + y, FAR - 1));
    for (let y = 0; y < PH; y++) {
      if (windy && !(y & 3)) gust(y);
      losePoints(fb, PIC_Y * SW, y * PW + from, from, to, pale, gusts, enough, (y & 3) * 4, across, feet, along);
    }
  }

  private clear = new Uint8Array(PW * PH);
  /** The sky over the picture as it is with the weather down on it, where that is always the same. */
  private lost: Beyond['lost'] | null = null;
  private around = new Recent<Beyond>(12);
  /** What lies over and under a place's picture, as the place itself goes on there: as much of it as has been drawn so far. */
  private aroundOf(key: string, def: SceneDef, sc: Scene, grey: boolean): Beyond {
    const { up, down } = this.extra;
    const k = `${key}|${grey}|${up}|${down}`;
    let b = this.around.get(k);
    if (!b) {
      const top = new Uint8Array(up * PW);
      this.around.set(k, (b = { top, sky: above(sc, def, top, grey), foot: new Uint8Array(down * PW), rows: 0 }));
    }
    return b;
  }
  /** The same with all of it there that is asked for. */
  private aroundNow(key: string, def: SceneDef, sc: Scene, grey: boolean, rows: number): Beyond {
    const b = this.aroundOf(key, def, sc, grey);
    while (b.sky && !b.sky.next().done);
    b.sky = undefined;
    if (b.rows < rows) below(sc, def, b.foot, b.rows, rows), (b.rows = rows);
    return b;
  }
  /** Lay it out for this frame. */
  private beyond(key: string, def: SceneDef, sc: Scene, dark: boolean, grey: boolean): void {
    const { up, down } = this.extra;
    if (this.top.length !== up * PW) this.top = new Uint8Array(up * PW);
    if (this.foot.length !== down * PW) this.foot = new Uint8Array(down * PW);
    if (dark) return void (this.top.fill(UI.black), this.foot.fill(UI.black));
    const b = this.aroundNow(key, def, sc, grey, down);
    // (Under cloud, in a fog or a storm, all of the sky up there is lost in it, and always looks the same.)
    const v = this.sky;
    const pall = v?.cloud && v.sight ? `${v.kind}|${v.sight}` : '';
    if (pall && b.lost?.in !== pall) {
      this.top.set(b.top);
      b.lost = { in: pall, top: this.top.slice(), done: false };
    }
    this.lost = pall ? b.lost! : null;
    this.top.set(this.lost?.done ? this.lost.top : b.top);
    this.foot.set(b.foot);
  }
  /**
   * Make a place's picture ready before it is come to (src/ahead.ts), a little at a time, so that
   * nothing is held up on the way in.
   */
  *ready(sim: Sim, id: string): Generator<void> {
    const def = roomOf(sim.content, id)?.scene;
    yield;
    if (!def) return;
    const key = sim.sceneKey(id);
    yield* sim.sceneSoon(id, key);
    const sc = sim.scene(id, key);
    yield;
    mainGround(sc);
    yield;
    // (The sky is the same one there, if it is out of doors.)
    const sky = def.kind === 'outdoor' ? skyView(sim) : null;
    const grey = !!sky?.cloud;
    this.pic(key, sc, grey);
    yield;
    if (sky?.sight) this.feetOf(sc, def.horizon ?? 60), yield;
    if (!this.bare) return;
    const b = this.aroundOf(key, def, sc, grey);
    while (b.sky && !b.sky.next().done) yield;
    b.sky = undefined;
    while (b.rows < this.extra.down) {
      const to = Math.min(this.extra.down, b.rows + 8);
      below(sc, def, b.foot, b.rows, to);
      b.rows = to;
      yield;
    }
  }

  private ground(sc: Scene, i: number, x: number, y: number, dim: number): number {
    if (sc.mix[i] > blendThreshold(x, y)) return sceneColour(sc.ramp2[i], sc.shade2[i] * dim, x, y);
    return sceneColour(sc.ramp[i], sc.shade[i] * dim, x, y);
  }

  /** The hero as he is dressed just now: whatever armour he has on, and a wrap over it. */
  private heroLook(sim: Sim): [string, CharSpec] {
    // Snowshoes come off at the door, and in the dark under the ground.
    const outdoors = sim.room.scene.kind === 'outdoor';
    const worn = sim.wearing().filter((id) => sim.content.items[id]?.wear && (outdoors || sim.content.items[id].slot !== 'under'));
    // How much is on his back shows, and so does being badly hurt, or bent under more than is comfortable.
    const full = sim.load() / sim.limit();
    const pack = full > 0.8 ? 3 : full > 0.5 ? 2 : full > 0.2 ? 1 : 0;
    const hunch = full > 0.95 || sim.p.hp < sim.p.maxHp * 0.3;
    if (!worn.length && !pack && !hunch) return ['hero', sim.content.hero];
    const key = `hero:${worn.join('+')}${pack || ''}${hunch ? '~' : ''}`;
    return [key, Object.assign({}, sim.content.hero, ...worn.map((id) => sim.content.items[id].wear), pack && { pack }, hunch && { hunch })];
  }

  private sprite(key: string, spec: CharSpec, dir: Dir, act: Act, frame: number): Sprite {
    const facing = facingOf(dir);
    const f = act === 'walk' || act === 'swing' ? frame : act === 'block' ? 1 : breathes.has(spec.body ?? '') && act !== 'dead' ? frame : 0;
    const k = `${key}|${facing}|${act}|${f}`;
    let sp = this.sprites.get(k);
    if (!sp) this.sprites.set(k, (sp = charSprite(spec, facing, act, f)));
    return sp;
  }

  private fill(x0: number, y0: number, w: number, h: number, c: number): void {
    for (let y = Math.max(0, y0); y < Math.min(this.fb.length / SW, y0 + h); y++) this.fb.fill(c, y * SW + Math.max(0, x0), y * SW + Math.min(SW, x0 + w));
  }

  /**
   * Sprite with its foot point at (ax, ay) in picture coordinates, hidden behind nearer props.
   */
  private drawSprite(sc: Scene, sp: Sprite, ax: number, ay: number, flip: boolean, dark: number, glowOnly: boolean, solid = -1, lift = 0, veil = 0, night = 0, through = false, under = false): void {
    const fx = Math.round(ax);
    const fy = Math.round(ay);
    const bx = fx - (flip ? sp.w - 1 - sp.ox : sp.ox);
    // Up in the air (a bird), it is drawn above its foot, and hidden only by what stands in front of where it is over.
    const by = fy - sp.oy - Math.round(lift);
    // Only as much of it as is in view.
    const last = Math.min(sp.w, this.view.x + this.view.w - bx);
    for (let j = Math.max(0, -by), end = Math.min(sp.h, PH + this.low - by); j < end; j++) {
      const y = by + j;
      for (let i = Math.max(0, this.view.x - bx); i < last; i++) {
        const c = sp.cells[j * sp.w + (flip ? sp.w - 1 - i : i)];
        if (!c) continue;
        const x = bx + i;
        // Far off in a fog or a storm, a figure is only a shape in it, or nothing.
        if (veil > 0 && veil > bayer4(x, y) * 0.94 + 0.03) {
          if (!(sc.pri[y * PW + x] > fy)) this.fb[(y + PIC_Y) * SW + x] = this.veilColour(x, y);
          continue;
        }
        if (sc.pri[y * PW + x] > fy) {
          // The hero, out of sight behind a house, is a shape seen through the front of it: nobody loses themselves.
          if (through && (x + y) & 1) this.fb[(y + PIC_Y) * SW + x] = UI.white;
          continue;
        }
        if (under && sc.ramp[Math.min(y, PH - 1) * PW + x] !== R.ice) continue;
        const ramp = (c - 1) >> 2;
        if (glowOnly && ramp !== R.glow) continue;
        // A pale coat goes grey against the snow as the light goes, and then the moon takes it.
        const moon = night > 0.1 ? PALE.get(ramp) ?? 9 : 9;
        const tone = ((c - 1) & 3) - (ramp === R.glow ? 0 : dark) - (moon < 9 && night <= moon ? 1 : 0);
        this.fb[(y + PIC_Y) * SW + x] = solid >= 0 ? solid : spriteColour(night > moon ? R.moon : ramp, tone < 0 ? 0 : tone);
      }
    }
  }

  /**
   * The hero, once what stands nearer has been drawn: where something as big as a house covers most of
   * them, their shape is let show through it. `at` is what each point of them was when they were drawn.
   */
  private shape: { sp: Sprite; x: number; y: number; flip: boolean; at: Uint8Array } | null = null;
  private stood(sp: Sprite, ax: number, ay: number, flip: boolean): void {
    const s = (this.shape = { sp, x: Math.round(ax) - (flip ? sp.w - 1 - sp.ox : sp.ox), y: Math.round(ay) - sp.oy + PIC_Y, flip, at: new Uint8Array(sp.w * sp.h) });
    this.eachOf(s, (i, k) => void (s.at[k] = this.fb[i]));
  }
  private eachOf({ sp, x, y, flip }: { sp: Sprite; x: number; y: number; flip: boolean }, f: (i: number, k: number, edge: boolean) => void): void {
    const { w, h, cells } = sp;
    const foot = PIC_Y + PH + this.low;
    // (Which points there are, and which of them are at the edge, is worked out once for a sprite.)
    let points = pointsOf.get(sp);
    if (!points) {
      points = [];
      for (let k = 0; k < w * h; k++) if (cells[k]) points.push(k * 2 + (k % w && (k + 1) % w && cells[k - 1] && cells[k + 1] && cells[k - w] && cells[k + w] ? 0 : 1));
      pointsOf.set(sp, points);
    }
    for (const v of points) {
      const k = v >> 1;
      const j = (k / w) | 0;
      const sx = x + (flip ? w - 1 - (k - j * w) : k - j * w);
      if (sx >= 0 && sx < SW && y + j >= PIC_Y && y + j < foot) f((y + j) * SW + sx, k, (v & 1) > 0);
    }
  }
  private shownThrough(): void {
    const s = this.shape!;
    let [n, over] = [0, 0];
    this.eachOf(s, (i, k) => (n++, this.fb[i] !== s.at[k] && over++));
    if (over > n * 0.25) this.eachOf(s, (i, k, edge) => void (this.fb[i] = edge ? UI.white : s.at[k]));
  }

  /**
   * What each foe has left, over its head, and over that what it is about to do. No two are put in the
   * same place: whatever would come over another goes above it.
   */
  private signs(items: { y: number; draw: () => void }[], cues: { cue: string; ink: number; x: number; y: number; soon: number }[], hurts: { x: number; y: number; k: number }[], sim: Sim): void {
    const taken: number[][] = [];
    // The name of a great one, and its health, go across the top.
    const roof = great(sim) ? PIC_Y + 22 : PIC_Y + 1;
    const hit = (x: number, y: number, w: number, h: number): number[] | undefined => taken.find(([a, b, c, d]) => x < a + c && a < x + w && y < b + d && b < y + h);
    const put = (x: number, y: number, w: number, h: number): [number, number] => {
      let at: number[] | undefined;
      for (let n = 0; n < 8 && (at = hit(x, y, w, h)); n++) {
        if (at[1] - h - 1 >= roof) y = at[1] - h - 1;
        // No more room above: to the side of it.
        else x = x + w / 2 < at[0] + at[2] / 2 ? at[0] - w - 1 : at[0] + at[2] + 1;
      }
      taken.push([x, y, w, h]);
      return [x, y];
    };
    const inView = (x: number, w: number): number => Math.max(this.view.x + 3, Math.min(this.view.x + this.view.w - w - 3, x));
    for (const { x, y, k } of hurts) {
      const [left, top] = put(x - 11, y, 22, 5);
      // Big enough to read on a phone: what a blow took off it shows at once.
      items.push({ y: 999, draw: () => (this.fill(left, top, 22, 5, UI.black), this.fill(left + 1, top + 1, 20, 3, UI.grey), this.fill(left + 1, top + 1, Math.max(1, Math.round(20 * k)), 3, UI.health)) });
    }
    // Whatever is about to land has the first of the room there is, and then whoever is open.
    for (const { cue, ink, x, y } of cues.sort((a, b) => a.soon - b.soon)) {
      const big = cue === '!' ? 2 : 1;
      const [tall, long] = [big === 1 ? 12 : 18, cue.length * 8 * big - (big === 2 ? 5 : 0) + 4];
      const over = (w: number): [number, number] => [inView(x - (w >> 1), w), Math.max(roof, y - tall)];
      // All of it is kept in view, however little of the picture is: on a phone that is less than half.
      // (The word is a long one: where it would come over anybody else's sign, three stars say it.)
      const stars = big === 1 && (cues.length > 1 || !!hit(...over(long), long, tall));
      const w = stars ? 25 : long;
      const [wx, wy] = put(...over(w), w, tall);
      items.push({ y: 998, draw: () => (this.fill(wx, wy, w, tall, ink), this.fill(wx + 1, wy + 1, w - 2, tall - 2, UI.black), stars ? [5, 12, 19].forEach((s, i) => this.star(wx + s, wy + (i === 1 ? 5 : 6))) : drawText(this.fb, SW, wx + 2, wy + 2, cue, ink, -1, big)) });
    }
  }
  private star(x: number, y: number): void {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) this.fill(x + dx, y + dy, 1, 1, dx || dy ? UI.gold : UI.white);
  }

  private groundShadow(sc: Scene, ax: number, ay: number, rx: number): void {
    const fx = Math.round(ax);
    const fy = Math.round(ay);
    for (let dy = -2; dy <= 1; dy++)
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx / rx) ** 2 + ((dy + 0.5) / 2.2) ** 2 > 1) continue;
        const x = fx + dx;
        const y = fy + dy;
        if (x < 0 || x >= PW || y < 0 || y >= PH + this.low) continue;
        const i = Math.min(y, PH - 1) * PW + (y < PH ? x : sc.under(x, y));
        if (sc.pri[i] === 0) this.fb[(y + PIC_Y) * SW + x] = this.ground(sc, i, x, y, 0.66);
      }
  }

  /** Ground the Frost spell has turned to ice: blue, with cracks of light across it, breaking up at the edge. */
  private glaze(sc: Scene, cx: number, cy: number): void {
    for (let y = Math.max(0, cy - 20); y <= Math.min(PH - 1, cy + 20); y++)
      for (let x = Math.max(0, cx - 40); x <= Math.min(PW - 1, cx + 40); x++) {
        const d = Math.hypot(x - cx, (y - cy) * 2) / 40;
        const i = y * PW + x;
        if (sc.pri[i] !== 0 || y <= sc.walkTop || 1 - d < bayer4(x, y) * 0.35) continue;
        this.fb[(y + PIC_Y) * SW + x] = sceneColour(R.ice, (x + y * 3) % 23 < 2 ? 0.95 : 0.45 + 0.25 * vnoise(x / 9, y / 4, 7), x, y);
      }
  }

  /**
   * Out of doors at night, a fire lights the snow round it: a pool of warm light, brightest at its
   * foot and breaking up at the edge, that breathes a little as the flames do.
   */
  private firelight(sc: Scene, tick: number, more: Flame[] = [], low = false): void {
    const strength = Math.min(1, (this.night - 0.3) / 0.4);
    for (const [k, f] of [...sc.flames, ...more].entries()) {
      // Anything but a fire (`more`) gives a paler light: the Light spell, round whoever said it.
      const tone = k < sc.flames.length ? EMBER_OF : MOON_OF;
      // (A fire laid low by the Frost spell lights less of the ground.)
      const r = (low && k < sc.flames.length ? 34 : 60) * f.size ** 1.3 * (1 + 0.04 * Math.sin(tick * 0.31 + k * 2.1));
      const ry = r * 0.5;
      const cy = f.y - f.up * 0.5;
      // The light falls off as (1 - d) ** 1.8, and a point is lit if there is more of it there than its
      // place in the dither asks. So how near the fire is near enough depends on that place alone.
      const within = (light: number): number => Math.max(0, 1 - (light / (2 * strength)) ** (1 / 1.8)) ** 2;
      const lit = Float64Array.from({ length: 16 }, (_, k) => within(bayer4(k & 3, k >> 2)));
      const bright = Float64Array.from({ length: 16 }, (_, k) => Math.min(0.45 ** 2, within(0.8 + bayer4((k & 3) + 2, (k >> 2) + 1) * 0.6)));
      const [from, to] = [Math.max(this.view.x, Math.floor(f.x - r)), Math.min(this.view.x + this.view.w, Math.ceil(f.x + r))];
      for (let y = Math.max(0, Math.floor(cy - ry - f.up)); y < Math.min(PH, Math.ceil(cy + ry)); y++) {
        // Above the foot of the fire the pool reaches up the walls and trunks behind it, less far.
        const dy = (y < cy ? (cy - y) / (ry + f.up) : (y - cy) / ry) ** 2;
        for (let x = from; x < to; x++) {
          const d = ((x - f.x) / r) ** 2 + dy;
          const k = (y & 3) * 4 + (x & 3);
          // Not the sky, and not the face of anything standing between the fire and the eye.
          if (d >= lit[k] || sc.ramp[y * PW + x] === R.sky || sc.pri[y * PW + x] > f.y + 6) continue;
          const i = (y + PIC_Y) * SW + x;
          this.fb[i] = tone[d < bright[k] ? 1 : 0][this.fb[i]] ?? this.fb[i];
        }
      }
    }
  }

  private drawFlame(sc: Scene, f: Flame, tick: number, seed: number, wind = 0): void {
    // A flame pressed flat is squat and wide, and its tongues lie over to one side; in a wind it leans with it.
    const sy = f.size * (1 - (f.flat ?? 0) * 0.7);
    const sx = f.size * (1 + (f.flat ?? 0) * 0.4);
    const lean = (f.flat ?? 0) * 1.6 + wind * 0.22;
    for (let up = 0; up <= 15 * sy; up++)
      for (let dx = Math.floor(-8 * sx + Math.min(0, lean * up)); dx <= 8 * sx + Math.max(0, lean * up); dx++) {
        const s = flameAt((dx - lean * up) / sx, up / sy, tick, seed);
        if (s <= 0) continue;
        const x = f.x + dx;
        const y = f.y - f.up - up;
        if (x < 0 || x >= PW || y < 0 || y >= PH || sc.pri[y * PW + x] > f.y) continue;
        this.fb[(y + PIC_Y) * SW + x] = sceneColour(R.fire, s, x, y);
      }
  }

  /** Rain, so many drops of it, slanting with the wind; held by ISKA, it stands in the air where it was. */
  private rain(n: number, wind: number, stilled: boolean): void {
    const t = this.snowT;
    for (let i = 0; i < n; i++) {
      const near = i % 3 === 0;
      const x = Math.floor(hash2(i, 1, 9) * PW + t * wind);
      const y = Math.floor(hash2(i, 2, 9) * PH + t * (near ? 5 : 3.5));
      for (let k = 0; k < (stilled ? 1 : near ? 4 : 2); k++) {
        const yy = (((y - k) % PH) + PH) % PH;
        this.fb[(PIC_Y + yy) * SW + ((((x - Math.sign(wind) * (k >> 1)) % PW) + PW) % PW)] = spriteColour(R.ice, stilled ? 2 : near ? 1 : 0);
      }
    }
  }

  /** The snow out in the weather: none under a clear sky, light, heavy, or driven flat by a gale; held in the air by ISKA. */
  private weatherSnow(sc: Scene, v: SkyView, stilled: boolean): void {
    const fb = this.fb;
    const t = this.snowT;
    const wind = stilled ? 0 : v.wind * v.way;
    if (v.kind === 'rain') return this.rain(110, wind, stilled);
    const n = [0, 70, 170, 320][v.fall] ?? 0;
    for (let i = 0; i < n; i++) {
      const near = i % 3 === 0;
      const speed = stilled ? 0 : ((near ? 1.5 : 0.8) + hash2(i, 3, 7) * 0.5) * (v.fall >= 3 ? 1.3 : 1);
      const sway = v.fall >= 3 ? 1.5 : 5;
      const x = Math.floor(hash2(i, 1, 7) * PW + Math.sin((t + i * 37) * 0.04) * sway + t * ((hash2(i, 4, 7) - 0.5) * 0.4 + wind * (near ? 1 : 0.6)));
      const y = Math.floor(hash2(i, 2, 7) * PH + t * speed);
      const [fx, fy] = [((x % PW) + PW) % PW, ((y % PH) + PH) % PH];
      fb[(PIC_Y + fy) * SW + fx] = spriteColour(stilled && i % 2 ? R.ice : R.snow, near ? 3 : 2);
      // Driven by a gale, a flake is a streak.
      if (!stilled && v.fall >= 3 && i % 2 === 0)
        for (let k = 1; k <= (near ? 4 : 2); k++) {
          const sx = fx - Math.sign(wind) * k;
          if (sx >= 0 && sx < PW) fb[(PIC_Y + fy) * SW + sx] = spriteColour(R.snow, 2);
        }
      // Held by ISKA, the nearest are small crystals standing in the air.
      if (stilled && near && i % 2 === 0)
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const [cx, cy] = [fx + dx, fy + dy];
          if (cx >= 0 && cx < PW && cy >= 0 && cy < PH) fb[(PIC_Y + cy) * SW + cx] = spriteColour(R.ice, 1);
        }
    }
    // A hard wind lifts the snow off the ground and runs it along in streaks.
    if (stilled || v.wet || v.wind < 1.6) return;
    const top = sc.walkTop;
    for (let i = 0; i < 110; i++) {
      const y = top + Math.floor(hash2(i, 5, 11) * (PH - top - 2));
      const len = 3 + Math.floor(hash2(i, 6, 11) * 6);
      const x0 = Math.floor(hash2(i, 7, 11) * PW + t * wind * (1.6 + hash2(i, 8, 11)));
      for (let k = 0; k < len; k++) {
        const x = ((((x0 - Math.sign(wind) * k) % PW) + PW) % PW);
        if (sc.pri[y * PW + x] > y) continue;
        fb[(PIC_Y + y) * SW + x] = spriteColour(R.snow, k < len / 2 ? 3 : 2);
      }
    }
  }

  /** Smoke off a fire out in the country: straight up in still air, leaning over in a wind. */
  private smoke(sc: Scene, f: Flame, tick: number, seed: number, lean: number): void {
    if ((f.flat ?? 0) > 0.5) return;
    const slope = 0.12 + Math.abs(lean) * 0.55;
    const dir = lean < 0 ? -1 : 1;
    const rise = (tick * 0.15) % 1.4;
    for (let k = 0; k < 26; k++) {
      const up = k * 1.4 + rise;
      const cx = f.x + dir * up * slope * Math.min(1, 0.3 + up / 12) + Math.sin(up * 0.35 + seed) * (1.2 + up * 0.05);
      const cy = f.y - f.up - 14 * f.size - up * (1.3 - Math.min(0.9, Math.abs(lean) * 0.25));
      const rad = 1.4 + up * 0.09;
      for (let py = Math.floor(cy - rad); py <= cy + rad; py++)
        for (let px = Math.floor(cx - rad); px <= cx + rad; px++) {
          if (px < 0 || px >= PW || py < 0 || py >= PH || (px - cx) ** 2 + (py - cy) ** 2 >= rad * rad) continue;
          if (hash2(px + (tick >> 3), py, 52 + seed) < 0.35 + k * 0.024 || sc.pri[py * PW + px] > f.y) continue;
          this.fb[(py + PIC_Y) * SW + px] = sceneColour(R.rock, 0.62 + 0.25 * hash2(px, py, 53), px, py);
        }
    }
  }

  /** Breath on a cold day: a small cloud now and then, and one after another when there is little left. */
  private breath(p: { x: number; y: number; dir: Dir; sp: number; maxSp: number }, tick: number): void {
    const spent = 1 - p.sp / p.maxSp;
    const every = spent > 0.7 ? 12 : spent > 0.4 ? 22 : 56;
    const t = tick % every;
    if (t > 9 || p.dir === 'up') return;
    const way = p.dir === 'right' ? 1 : p.dir === 'left' ? -1 : 0;
    const [cx, cy, rad] = [p.x + way * (5 + t * 0.7), p.y - 28 - t * 0.4 + PIC_Y, 1 + t * 0.22];
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
      for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
        if (x >= 0 && x < PW && y >= PIC_Y && Math.hypot(x - cx, y - cy) <= rad && bayer4(x & 3, y & 3) > t * 0.1) this.fb[y * SW + x] = sceneColour(R.white, 0.9, x, y);
  }

  private drawIcon(sc: Scene, icon: { w: number; h: number; px: ([number, number] | null)[] }, ax: number, ay: number, lift: number): void {
    const bx = Math.round(ax) - (icon.w >> 1);
    const by = Math.round(ay) - icon.h - lift;
    for (let j = 0; j < icon.h; j++)
      for (let i = 0; i < icon.w; i++) {
        const c = icon.px[j * icon.w + i];
        const x = bx + i;
        const y = by + j;
        if (!c || x < 0 || x >= PW || y < 0 || y >= PH + this.low || sc.pri[y * PW + x] > ay) continue;
        this.fb[(y + PIC_Y) * SW + x] = spriteColour(c[0], c[1]);
      }
  }

  /** Arrows are a dark streak; bolts are a flickering knot of fire or frost. */
  private drawShot(sc: Scene, s: Shot, tick: number, burns = false): void {
    const cx = Math.round(s.x);
    // Let go after being held, it drops, faster as it goes, to lie in the snow.
    const fall = s.drop === undefined ? 0 : Math.min(15, Math.round(s.drop * s.drop * 0.25));
    const cy = Math.round(s.y) - 15 + fall;
    const put = (x: number, y: number, c: number): void => {
      if (x >= 0 && x < PW && y >= 0 && y < PH + this.low && !(sc.pri[y * PW + x] > s.y)) this.fb[(y + PIC_Y) * SW + x] = c;
    };
    // Held by a word, it is rimed over, and glints now and then, so that it reads as stopped.
    const held = (s.held ?? 0) > 0;
    if (s.kind === 'arrow') {
      // Aimed, it flies at a slant: drawn as the nearest of the eight ways.
      const ang = Math.atan2(s.dy * 2, s.dx);
      const oct = Math.round(ang / (Math.PI / 4));
      const sx = Math.round(Math.cos(oct * (Math.PI / 4)));
      const sy = Math.round(Math.sin(oct * (Math.PI / 4)));
      const glint = held && ((tick >> 3) & 3) === 0;
      // One lit before it was loosed carries its fire at the head, streaming back along the shaft.
      const lit = burns && !held && s.drop === undefined;
      // Thick enough to see coming on a phone: a dark shaft with a pale fletch, and a bright head.
      for (let k = 0; k < 9; k++) {
        const c = held ? spriteColour(R.ice, glint && k < 2 ? 4 : k < 2 ? 2 : 0) : k < 2 ? spriteColour(R.metal, 3) : k > 6 ? spriteColour(R.white, 2) : spriteColour(R.wood, 1);
        put(cx - sx * k, cy - sy * k, c);
        put(cx - sx * k + (sy ? 1 : 0), cy - sy * k + (sx ? 1 : 0), k > 6 ? spriteColour(R.white, 1) : UI.black);
      }
      if (lit)
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const d = Math.hypot(dx, dy) + ((dx * 7 + dy * 13 + tick * 5) & 3) * 0.4;
            if (d < 2.8) put(cx + dx, cy + dy, sceneColour(R.fire, 1 - d / 3.6, cx + dx, cy + dy));
          }
      return;
    }
    const ramp = s.kind === 'frost' ? R.ice : R.fire;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx, dy * 1.2) + ((dx * 7 + dy * 13 + tick * 5) & 3) * 0.5;
        if (d < 4.2) put(cx + dx, cy + dy, sceneColour(ramp, 1 - d / 5.5, cx + dx, cy + dy));
      }
  }

  /**
   * What is lending its help just now, or taking it away, and how much of its time is left (1 for
   * what has no end to be waited for): a ward, borrowed strength, a carried light, what a draught
   * is doing, and what the cold has done. A draught with a name of its own stands for all of what is in it.
   */
  boons(sim: Sim): [string, number][] {
    const f = sim.state.flags;
    const until = (k: string): boolean => Number(f[k] ?? 0) > sim.state.tick;
    // And whatever the cold has done: it is said here too, for as long as it lasts.
    const chill = ['', 'Chilled', 'Cold', 'Numb'][coldStage(sim)];
    // And what something drunk is doing: going quietly, a keen nose, a steady voice, a deep wind; a
    // draught with a name of its own stands for all of what is in it. Under each, how much of it is left.
    const left = (k: string): number => Number(f[k] ?? 0) - sim.state.tick;
    const own = BLENDS.filter(([, k]) => until(k));
    const part = (k: string): boolean => until(k) && !own.some(([, , parts]) => parts.includes(k));
    return [
      ...(until('ward') ? [['Ward', left('ward') / 240]] : []), ...(until('might') ? [['Might', 1]] : []), ...(until('rimed') ? [['Rime', left('rimed') / 500]] : []), ...(until('arrow.lit') ? [['Lit', left('arrow.lit') / 400]] : []),
      ...(until('glow') || (until('light') && sim.room.dark) ? [['Light', left(until('glow') ? 'glow' : 'light') / (until('glow') ? 1800 : LASTS)]] : []),
      ...own.map(([label, k]) => [label, left(k) / LASTS]),
      ...(until('warm.until') && coldOn(sim) && !own.some(([, , parts]) => parts.includes('warm')) ? [['Warmed', left('warm.until') / LASTS]] : []),
      ...[['Hush', 'hush'], ['Keen', 'keen'], ['Still', 'still'], ['Wind', 'wind'], ...(until('glow') ? [] : [['Sight', 'clear']])].filter(([, k]) => part(k)).map(([label, k]) => [label, left(k) / LASTS]),
      ...(until('rested') ? [['Rested', 1]] : []), ...(chill ? [[chill, 1]] : []),
    ] as [string, number][];
  }

  /** What a keen nose makes out on each side, as marks: worked out once a second, for it asks after every place round about. */
  private smells(sim: Sim): { side: string; kinds: string[] }[] {
    const key = `${sim.state.room}|${Math.floor(sim.state.tick / 20)}`;
    if (this.smelt.key !== key) this.smelt = { key, of: scents(sim).map(({ side, kinds }) => ({ side, kinds: [...new Set(kinds.map((k) => scentOf(sim.content.enemies[k])))] })) };
    return this.smelt.of;
  }
  private smelt: { key: string; of: { side: string; kinds: string[] }[] } = { key: '', of: [] };

  private bar(x: number, label: string, v: number, max: number, colour: number, w = 24): void {
    drawText(this.fb, SW, x, 0, label, UI.black);
    this.fill(x + 9, 1, w + 2, 6, UI.black);
    this.fill(x + 10, 2, w, 4, UI.grey);
    this.fill(x + 10, 2, Math.round((w * Math.max(0, Math.min(max, v))) / max), 4, colour);
  }

  /**
   * Rime at the edges of the picture, as thick as the cold has got in: nothing while warm, a little
   * in the corners when chilled, feathers along every edge when cold, a deep frame when numb.
   */
  private frost(w: number): void {
    const f = Math.max(0, Math.min(1, (64 - w) / 60));
    if (f <= 0) return;
    const { fb } = this;
    const { x: vx, w: vw } = this.view;
    // How far in it reaches, at most; chilled, it is only in the corners.
    const reach = Math.round(4 + 18 * f);
    const corners = f < 0.4;
    for (let y = 0; y < PH; y++) {
      const dy = Math.min(y, PH - 1 - y);
      for (let x = 0; x < vw; x++) {
        const dx = Math.min(x, vw - 1 - x);
        if (dx >= reach && dy >= reach) {
          // Nothing more on this row until the far band.
          if (x < vw - reach) x = vw - reach - 1;
          continue;
        }
        const inCorner = dx < reach && dy < reach;
        if (corners && !inCorner) continue;
        // Deeper into the corners than along the edges.
        const boost = inCorner ? Math.max(0, reach - Math.hypot(reach - dx, reach - dy)) * 0.7 : 0;
        const d = Math.min(dx, dy) - boost;
        // Feathered: long fronds reaching in, from coarse noise along the edge, and a fine grain.
        const along = dx < dy ? y : x;
        const frond = 0.35 + 0.65 * hash2((vx + along) >> 2, dx < dy ? 1 : 2, 61) * (0.6 + 0.4 * hash2(vx + x, y, 63));
        const t = reach * frond * (corners ? 0.8 : 1);
        if (d >= t) continue;
        const k = d < t * 0.4 ? 3 : d < t * 0.75 ? 2 : 1;
        if (k === 1 && hash2(vx + x, y, 62) < 0.45) continue;
        fb[(PIC_Y + y) * SW + vx + x] = spriteColour(R.ice, k);
      }
    }
  }

  /**
   * The line across the top. From the left: the hero's level, on a red plate of its own, since
   * it says at a glance how far a game has got; a sun or a moon for the hour; renown; the silver in
   * the purse (a silver coin and the amount); then health, mana and stamina. Each has a place of its
   * own, so nothing runs into anything else.
   */
  private statusLine(shell: Shell): void {
    const { fb } = this;
    const sim = shell.view;
    const p = sim.p;
    this.fill(0, 0, SW, 8, UI.white);
    // (Just gone up, it blinks for as long as it takes to be seen.)
    const lit = shell.uiTick < shell.levelLit && (shell.uiTick >> 3) & 1;
    const level = `Level ${shell.levelShown}`;
    this.fill(0, 0, level.length * 8 + 3, 8, UI.red);
    drawText(fb, SW, 2, 0, level, lit ? UI.gold : UI.white);
    // A small sun or moon, so the hour can be told at a glance: night matters out in the wild.
    const moon = sim.daylight() < 0.5;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = dx * dx + dy * dy;
        if (d > 10 || (moon && (dx + 2) * (dx + 2) + (dy + 1) * (dy + 1) < 8)) continue;
        fb[(4 + dy) * SW + 74 + dx] = moon ? spriteColour(R.blue, 1) : d > 5 ? UI.gold : spriteColour(R.fire, 3);
      }
    // No ceiling is shown: the world is meant to keep growing, and renown with it.
    drawText(fb, SW, 81, 0, `Renown ${shell.renownShown}`, UI.black);
    // Silver in the purse: a silver coin with a dark rim, then how many.
    const cx = Math.max(169, 85 + 8 * `Renown ${shell.renownShown}`.length);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = dx * dx + dy * dy;
        if (d > 10) continue;
        fb[(4 + dy) * SW + cx + dx] = d > 5 ? spriteColour(R.metal, 1) : (dx + dy < -1 ? spriteColour(R.metal, 3) : spriteColour(R.metal, 2));
      }
    drawText(fb, SW, cx + 5, 0, String(p.gold), UI.black);
    // Badly hurt, the health bar flashes: it is easy to miss in the middle of a fight.
    const bw = 22;
    const step = bw + 14;
    const bx = SW - 3 * step;
    // (And so, more slowly, does whichever a step up in renown has just made longer.)
    const grew = shell.grew && shell.uiTick < shell.grew.until && (shell.uiTick >> 3) & 1 ? shell.grew.pool : null;
    this.bar(bx, 'H', p.hp, p.maxHp, grew === 'health' || (p.hp < p.maxHp * 0.3 && !p.dead && (shell.uiTick >> 2) & 1) ? UI.white : UI.health, bw);
    this.bar(bx + step, 'M', p.mp, p.maxMp, grew === 'mana' ? UI.white : UI.mana, bw);
    this.bar(bx + 2 * step, 'S', p.sp, p.maxSp, grew === 'stamina' ? UI.white : UI.stamina, bw);
  }

  /**
   * Choose the columns to show: all of them, or, over a narrower view, the part round the hero,
   * drawn toward whatever is coming for him so that both are in sight. It glides after him, and
   * only once he is a little way off the middle, so that a step or two does not swing the picture.
   */
  private aim(shell: Shell): void {
    const w = Math.max(160, Math.min(SW, Math.round(this.zoomW)));
    if (w >= SW) {
      this.view = { x: 0, w: SW };
      this.cam.room = '';
      return;
    }
    const sim = shell.view;
    const p = sim.p;
    let focus = p.x;
    const foes = sim.rs.actors.filter((a) => threat(sim, a) && Math.abs(a.x - p.x) < w);
    if (foes.length) {
      const near = foes.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
      focus = (p.x + near.x) / 2;
    }
    const lo = 0;
    const hi = SW - w;
    const fresh = this.cam.room !== sim.state.room;
    const centre = this.cam.x + w / 2;
    const slack = foes.length ? 0 : w * 0.14;
    const want = focus > centre + slack ? focus - slack : focus < centre - slack ? focus + slack : centre;
    const target = Math.max(lo, Math.min(hi, want - w / 2));
    // As far in each of the shell's ticks, however often the picture is drawn.
    const ticks = Math.min(20, shell.uiTick - this.cam.at);
    if (fresh) this.cam = { x: Math.max(lo, Math.min(hi, focus - w / 2)), room: sim.state.room, at: shell.uiTick };
    else (this.cam.x += (target - this.cam.x) * (1 - 0.68 ** ticks)), (this.cam.at = shell.uiTick);
    if (fresh || foes.length || p.act === 'walk') this.peek = Math.abs(this.peek) < 1 ? 0 : this.peek * 0.61 ** ticks;
    this.peek = Math.max(lo - this.cam.x, Math.min(hi - this.cam.x, this.peek));
    this.view = { x: Math.max(lo, Math.min(hi, Math.round(this.cam.x + this.peek))), w };
  }

  /** A box for so many letters by so many rows, with a face at the left of them if there is one to show; and where the letters start. */
  private box(cols: number, rows: number, look?: Look, faces?: Faces): { x: number; y: number } {
    const aside = look && faces ? faces.w + 6 : 0;
    const w = cols * 8 + 20 + aside;
    const h = Math.max(rows * 9 + 17, aside ? faces!.h + 20 : 0);
    const x = (SW - w) >> 1;
    const y = PIC_Y + Math.max(0, (PH - h) >> 1);
    this.overlay = { x, y, w, h };
    this.fill(x, y, w, h, UI.white);
    this.fill(x, y, w, 1, UI.black);
    this.fill(x, y + h - 1, w, 1, UI.black);
    this.fill(x, y, 1, h, UI.black);
    this.fill(x + w - 1, y, 1, h, UI.black);
    this.fill(x + 3, y + 3, w - 6, 2, UI.red);
    this.fill(x + 3, y + h - 5, w - 6, 2, UI.red);
    this.fill(x + 3, y + 3, 2, h - 6, UI.red);
    this.fill(x + w - 5, y + 3, 2, h - 6, UI.red);
    if (look && faces) {
      const cells = faces.draw(look);
      this.fill(x + 8, y + 9, faces.w + 2, faces.h + 2, UI.black);
      for (let j = 0; j < faces.h; j++) this.fb.set(cells.subarray(j * faces.w, (j + 1) * faces.w), (y + 10 + j) * SW + x + 9);
    }
    return { x: x + 10 + aside, y: y + 9 };
  }

  private drawModal(shell: Shell): void {
    const m = shell.modal;
    this.listRows = null;
    this.overlay = null;
    // The feedback box, the account's and the map are the page's own, over the picture.
    if (!m || m.k === 'feedback' || m.k === 'account' || m.k === 'map' || shell.late) return;
    const { fb } = this;
    if (m.k === 'msg') {
      // Speech carries the speaker's name above it.
      const head = m.who ? [m.who, ''] : [];
      const face = m.face && facesHere();
      const wide = face ? FACED : 32;
      const lines = [...head, ...wrap(m.text, wide)];
      const cols = Math.max(...lines.map((l) => l.length), m.more ? wide : 0);
      const o = this.box(cols, lines.length + (m.more ? 1 : 0), face ? m.face : undefined, face);
      lines.forEach((l, i) => drawText(fb, SW, o.x, o.y + i * 9, l, m.who && i === 0 ? UI.red : UI.black));
      if (m.who) this.fill(o.x, o.y + 10, m.who.length * 8, 1, UI.red);
      // A long message continues in the next box.
      if (m.more) drawText(fb, SW, o.x + (cols - 6) * 8, o.y + lines.length * 9, '(more)', UI.red);
    } else if (m.k === 'page') {
      const body = m.lines.flatMap((l, n) => (l ? wrap(l, 34) : ['']).map((text) => ({ text, head: !!m.heads?.includes(n) })));
      const lines = [{ text: m.title, head: true }, { text: '', head: false }, ...body].slice(0, 15);
      // A last row: "(more)" if the page goes on, or else how to leave it.
      const o = this.box(34, lines.length + 1);
      lines.forEach((l, i) => drawText(fb, SW, o.x, o.y + i * 9, l.text, l.head ? UI.red : UI.black));
      const foot = lines.length * 9;
      if (m.more) drawText(fb, SW, o.x + 28 * 8, o.y + foot, '(more)', UI.red);
      else this.hint(o.x + 34 * 8, o.y + foot, this.leave(shell));
    } else {
      if (m.banner) {
        // The game's name, large, with a drop shadow.
        const bx = (SW - m.banner.length * 16) >> 1;
        drawText(fb, SW, bx + 2, 26, m.banner, UI.black, -1, 2);
        drawText(fb, SW, bx, 24, m.banner, UI.gold, -1, 2);
      }
      const title = wrap(m.title, 32);
      const cols = Math.min(37, Math.max(...title.map((l) => l.length), ...m.items.map((l) => l.length + 2)));
      // As many rows as the box can hold; a longer list scrolls with the cursor.
      const room = 16 - title.length - 1;
      // On touch screens the rows are spaced out, as far as the box allows.
      const pitch = 9;
      const n = Math.min(m.items.length, Math.max(1, Math.floor((room * 9) / pitch)));
      let first = Math.max(0, Math.min(m.items.length - n, m.top ?? 0));
      if (m.sel < first) first = m.sel;
      if (m.sel >= first + n) first = m.sel - n + 1;
      if (n < m.items.length || m.top !== undefined) m.top = first;
      const o = this.box(cols, title.length + 1 + Math.ceil((n * pitch) / 9), cols <= FACED ? m.face : undefined, facesHere());
      title.forEach((l, i) => drawText(fb, SW, o.x, o.y + i * 9, l, m.lead && i === 0 ? UI.red : UI.black));
      if (m.lead) this.fill(o.x, o.y + 8, title[0].length * 8, 1, UI.red);
      const top = o.y + (title.length + 1) * 9 + ((pitch - 9) >> 1);
      this.listRows = { x: o.x - 2, y: top - 1 - ((pitch - 9) >> 1), w: cols * 8 + 4, n, pitch, first };
      m.items.slice(first, first + n).forEach((it, k) => {
        const i = first + k;
        const y = top + k * pitch;
        const on = i === m.sel;
        if (on) this.fill(o.x - 2, y - 1 - ((pitch - 9) >> 1), cols * 8 + 4, pitch, UI.black);
        // A quiet row (the end card's invitation to say what you thought) is there, but does not ask.
        drawText(fb, SW, o.x, y, (on ? '> ' : '  ') + it.slice(0, ROW), on ? UI.white : m.quiet?.includes(i) ? UI.dim : UI.black);
      });
      // Small arrows at the right-hand edge say there are more rows above or below.
      const ax = o.x + cols * 8 + 1;
      const arrow = (y: number, down: boolean): void => {
        for (let r = 0; r < 3; r++) this.fill(ax - r, y + (down ? r : 2 - r), 1 + 2 * r, 1, UI.red);
      };
      if (first > 0) arrow(top, false);
      if (first + n < m.items.length) arrow(top + (n - 1) * pitch + 4, true);
    }
  }

  /** How to leave what is open, in a word or two: back to the menu, or out to the game. */
  private leave(shell: Shell): string {
    return shell.backToMenu ? 'Esc: back' : 'Esc: close';
  }

  /** A quiet note, right-aligned to end at x. */
  private hint(x: number, y: number, text: string): void {
    drawText(this.fb, SW, x - text.length * 8, y, text, UI.dim);
  }

  /** On some nights the sky itself is lit: slow green curtains, high up. */
  private aurora(sc: Scene, day: number, tick: number, depth: number): void {
    if (!auroraNight(day)) return;
    const t = tick * 0.02;
    for (let x = this.view.x; x < this.view.x + this.view.w; x++) {
      const strength = clamp((vnoise(x * 0.012, t * 0.2 + day, 8) - 0.18) * 2.6) * depth;
      if (strength <= 0) continue;
      // With more sky over the picture the curtains hang in that, and are the longer for it.
      const { up } = this.extra;
      const top = up ? 20 - up + 16 * Math.sin(x * 0.021 + t * 0.6) + 20 * vnoise(x * 0.03, t * 0.3, 5) : 1 + 6 * Math.sin(x * 0.021 + t * 0.6) + 7 * vnoise(x * 0.03, t * 0.3, 5);
      const len = (20 + 20 * vnoise(x * 0.06 + 40, t * 0.5, 6)) * (up ? 1 + up / 80 : 1);
      const ray = 0.4 + 0.6 * vnoise(x * 0.45, t * 1.2, 7);
      for (let k = 0; k < len; k++) {
        const y = Math.round(top + k);
        if (y < -up || y >= PH) continue;
        const i = y * PW + x;
        if (y >= 0 && (sc.ramp[i] !== R.sky || sc.pri[i] !== 0)) continue;
        const least = 0.04 + 0.62 * bayer4(x, y & 3);
        // (A power is dear, and most points are too faint to need it: it is never more than the line that touches it at 1.)
        const left = 1 - k / len;
        if (strength * ray * (0.2001 + 0.8 * left) < least) continue;
        const s = strength * ray * left ** 0.8;
        if (s < least) continue;
        if (y < 0) {
          this.top[(y + up) * PW + x] = sceneColour(R.glow, 0.45 + 0.55 * s, x, y & 3);
          continue;
        }
        this.fb[(y + PIC_Y) * SW + x] = sceneColour(R.glow, 0.45 + 0.55 * s, x, y);
      }
    }
  }

  /** Stars and a moon, when it is dark enough to see them and nothing is in the way. */
  private nightSky(sc: Scene, tick: number, day: number, ring = false): void {
    const depth = (this.night - 0.35) / 0.65;
    if (depth <= 0) return;
    // A ring round the moon, faint, wide: snow coming.
    if (ring)
      for (let a = 0; a < 120; a++) {
        const th = (a / 120) * Math.PI * 2;
        const x = Math.round(262 + Math.cos(th) * 15);
        const y = Math.round(20 + Math.sin(th) * 14);
        if (x >= 0 && x < PW && y >= 0 && y < PH && sc.ramp[y * PW + x] === R.sky && sc.pri[y * PW + x] === 0 && (a & 1)) this.fb[(y + PIC_Y) * SW + x] = spriteColour(R.star, a % 4 === 1 ? 1 : 0);
      }
    this.aurora(sc, day, tick, depth);
    const sky = (x: number, y: number): boolean => sc.ramp[y * PW + x] === R.sky && sc.pri[y * PW + x] === 0;
    for (let k = 0; k < 70; k++) {
      // The faintest come out last.
      if (hash2(k, 5, 19) > depth) continue;
      const x = Math.floor(hash2(k, 1, 19) * PW);
      const y = Math.floor(hash2(k, 2, 19) ** 1.4 * 78);
      // And the same number again, higher up, where there is any higher to see.
      const up = this.extra.up - 1 - Math.floor(hash2(k, 4, 19) * 100);
      if (up >= 0) this.top[up * PW + x] = spriteColour(R.star, ((tick >> 3) + k * 5) % 23 === 0 ? 0 : hash2(k, 6, 19) < 0.3 ? 3 : 0);
      if (!sky(x, y)) continue;
      const twinkle = ((tick >> 3) + k * 7) % 23 === 0;
      this.fb[(y + PIC_Y) * SW + x] = spriteColour(R.star, twinkle ? 0 : hash2(k, 3, 19) < 0.3 ? 3 : 0);
    }
    // A gibbous moon, low in the east.
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const x = 262 + dx;
        const y = 20 + dy;
        if (dx * dx + dy * dy > 27 || (dx + 3) ** 2 + (dy + 1) ** 2 < 14 * (1 - depth) || !sky(x, y)) continue;
        this.fb[(y + PIC_Y) * SW + x] = spriteColour(R.star, (dx - 1) ** 2 + (dy - 2) ** 2 < 5 || (dx + 2) ** 2 + (dy + 2) ** 2 < 3 ? 0 : 3);
      }
  }

  /** Where a great herd goes by: the row, for each column, of the slope a cell and a half off, or -1 where something nearer hides it. */
  private slopes = new WeakMap<Scene, Int16Array>();
  private herd(sim: Sim, sc: Scene): void {
    const h = sc.far && herdPassing(sim);
    if (!h) return;
    let rows = this.slopes.get(sc);
    if (!rows) {
      rows = new Int16Array(PW).fill(-1);
      for (let x = 0; x < PW; x++) for (let y = 0; y < sc.walkTop; y++) if (Math.abs((sc.far![y * PW + x] & 127) - 21) <= 2 && !sc.pri[y * PW + x]) rows[x] = y;
      this.slopes.set(sc, rows);
    }
    for (let k = 0; k < HERD; k++) {
      const x = Math.round(h.x - h.way * (k * GAP + 3 * hash2(k, 1, 61)));
      const y = x < 0 || x >= PW ? -1 : rows[x];
      if (y < 0) continue;
      const step = (sim.state.tick >> 2) + k;
      const calf = hash2(k, 2, 61) < 0.25;
      const put = (dx: number, dy: number, shade: number): void => {
        const [px, py] = [x + dx * h.way, y + dy - (k % 3)];
        if (px >= 0 && px < PW && py >= 0 && !sc.pri[py * PW + px]) this.fb[(py + PIC_Y) * SW + px] = spriteColour(R.wood, shade);
      };
      for (let dx = -2; dx <= (calf ? 0 : 2); dx++) for (let dy = -3; dy >= (calf ? -3 : -4); dy--) put(dx, dy, dy === -3 ? 1 : 2);
      put(calf ? 1 : 3, -5, 2);
      put(calf ? 1 : 3, -4, 2);
      if (!calf) put(4, -5, 1), k % 4 === 0 && (put(3, -7, 3), put(2, -6, 3));
      for (const [leg, off] of [[-2, 0], [calf ? 0 : 2, 1]]) put(leg + ((step + off) & 1), -1, 0), put(leg, -2, 0);
    }
  }

  draw(shell: Shell): Uint8Array {
    const { fb } = this;
    const sim = shell.view;
    const st = sim.state;
    const p = st.player;
    const key = sim.sceneKey();
    const sc = sim.scene(st.room, key);
    const dark = sim.isDark();
    this.aim(shell);
    // Said ISKA: for as long as the word holds, the snow stops in the air and the fires lie down.
    const stilled = Number(st.flags.stilled ?? 0) > st.tick;
    if (!stilled) this.snowT += shell.uiTick - this.snowAt;
    this.snowAt = shell.uiTick;

    // The picture jolts for a moment when a blow lands: hardest when it is the hero who is struck.
    const jolt = shell.uiTick < shell.jolt.until ? shell.jolt.power : 0;
    const [jx, jy] = jolt ? [(shell.uiTick & 1 ? 1 : -1) * jolt, shell.uiTick & 2 ? Math.min(1, jolt - 1) : 0] : [0, 0];
    // The weather here, if any: the sky, what is falling, the wind, and how far can be seen.
    this.sky = dark ? null : skyView(sim);
    this.skyHz = sim.room.scene.horizon ?? 60;
    this.hero = { x: p.x, y: p.y };
    const sky = this.sky;
    if (dark) fb.fill(UI.black, PIC_Y * SW, (PIC_Y + PH) * SW);
    else fb.set(this.pic(key, sc, !!sky?.cloud).subarray(0, (PH - jy) * PW), (PIC_Y + jy) * SW + jx);
    if (this.bare) this.beyond(key, sim.room.scene, sc, dark, !!sky?.cloud);

    const outdoors = sim.room.scene.kind === 'outdoor';
    // The sun's word makes a noon of any hour, for a moment, and lets it go again.
    const noon = Math.min(1, Math.max(0, Number(sim.state.flags['sol.noon'] ?? 0) - sim.state.tick) / 15);
    this.night = outdoors ? (1 - sim.daylight()) * (1 - noon) * (Number(st.flags.owl ?? 0) > st.tick ? 0.5 : 1) : 0;
    // Under cloud there are no stars, no moon and no lights in the sky.
    if (outdoors && !dark && !sky?.cloud) this.nightSky(sc, shell.uiTick, Math.floor((st.tick + DAY_LENGTH * 0.12) / DAY_LENGTH), !!sky?.ring);
    if (outdoors && !dark) this.herd(sim, sc);
    if (!dark && String(st.flags.slick ?? '').split('|')[0] === st.room && Number(String(st.flags.slick).split('|')[1]) > st.tick) this.glaze(sc, Number(st.flags['slick.x']), Number(st.flags['slick.y']));
    if (outdoors && !dark && this.night > 0.3) this.firelight(sc, shell.uiTick, Number(st.flags.glow ?? 0) > st.tick ? [{ x: p.x, y: p.y, up: 0, size: 0.9 }] : [], fireLow(sim));
    // A fog, or falling snow thick enough to hide things: whatever is far from the hero is lost in it.
    if (sky) this.veil(sc, shell.uiTick);

    // Everything standing on the ground, back to front.
    const items: { y: number; draw: () => void }[] = [];
    const lightAt = (x: number, y: number): number => {
      if (!sc.light) return 0;
      const l = sc.light[Math.max(0, Math.min(PH - 1, Math.round(y))) * PW + Math.max(0, Math.min(PW - 1, Math.round(x)))];
      return l < 0.3 ? 2 : l < 0.7 ? 1 : 0;
    };
    const person = (key: string, spec: CharSpec, a: { x: number; y: number; dir: Dir; act: Act; frame: number; ai?: Record<string, number> }, flash: boolean, foe = false, white = false, wild = false): void => {
      const lift = a.ai?.alt ?? 0;
      items.push({
        // The hero stands in front of whatever shares his patch of ground, so big things do not hide him.
        y: key.startsWith('hero') ? a.y + 0.5 : a.y,
        draw: () => {
          // Something small is not much of a shadow; and a bird high up casts none to speak of.
          const small = spec.body === 'hare' || spec.body === 'bird' || spec.body === 'fox' || (spec.body === 'rat' && (spec.size ?? 1) < 2);
          if (!dark && lift < 10 && !sunk.has(spec.body ?? '')) this.groundShadow(sc, a.x, a.y, Math.round((small ? 5 : beast(spec) ? 12 : 7) * (spec.size ?? 1)));
          // A struck figure flashes a tone brighter.
          const tone = flash ? -1 : lightAt(a.x, a.y);
          // Far off in a fog or a storm, only a shape in it, or nothing; never the hero, or what is at his heel.
          const veil = /^(hero|heel|hound)/.test(key) ? 0 : this.veilAt(a.x, a.y, Math.round(a.x), Math.round(a.y), shell.uiTick, foe ? FOE_VEIL : THING_VEIL);
          // The very moment a blow lands, the one struck shows white all over: but not something that would fill the picture with it.
          this.drawSprite(sc, this.sprite(key, spec, a.dir, a.act, a.act === 'idle' || a.act === 'sit' ? (shell.uiTick >> (a.act === 'sit' ? 4 : 3)) & 3 : a.frame), a.x, a.y, a.dir === 'left', tone, dark, white && !dark && !breathes.has(spec.body ?? '') ? UI.white : -1, lift, veil, wild ? this.night : 0, key.startsWith('hero') && showing(sc, Math.round(a.x), Math.round(a.y)) < HIDDEN, sunk.has(spec.body ?? '') && (a.act === 'idle' || a.act === 'walk' || a.act === 'sit') && !((a.ai?.open ?? 0) > 0));
        },
      });
    };
    /** A gold mark, that rises and falls: over somebody with something to ask, or what a story is waiting for. */
    const mark = (x: number, up: number): void => {
      const y = up + ((shell.uiTick >> 3) & 1) + PIC_Y;
      items.push({
        y: 996,
        draw: () => {
          for (let j = -4; j <= 4; j++) this.fill(x - 4 + Math.abs(j), y + j, 9 - 2 * Math.abs(j), 1, UI.black);
          for (let j = -3; j <= 3; j++) this.fill(x - 3 + Math.abs(j), y + j, 7 - 2 * Math.abs(j), 1, UI.gold);
        },
      });
    };
    const wanted = dark || shell.modal ? undefined : shell.wanted;
    if (wanted) mark(wanted.x, wanted.y);
    const cues: { cue: string; ink: number; x: number; y: number; soon: number }[] = [];
    const hurts: { x: number; y: number; k: number }[] = [];
    for (const a of sim.leaving.length ? [...sim.rs.actors, ...sim.leaving.map((l) => l.a)] : sim.rs.actors) {
      const char = a.kind === 'npc' ? sim.content.chars[a.ref] : undefined;
      // Somebody who looks different for what has happened (no muffler, now) has a drawing for each way they look.
      const who = char ?? sim.content.enemies[a.ref];
      const now = who?.specWhen?.findIndex((w) => all(sim, w.if)) ?? -1;
      // And so does a great foe that has been brought low.
      const low = a.kind === 'enemy' && a.ai.phase > 0 ? sim.content.enemies[a.ref].phases?.[a.ai.phase - 1].spec : undefined;
      const spec = now >= 0 ? { ...who!.spec, ...who!.specWhen![now].spec } : low ? { ...who!.spec, ...low } : who?.spec;
      // Whatever is still on its way in after the player has not come into view yet.
      if (!spec || (a.ai.lag ?? 0) > 0) continue;
      // Somebody with a chill, or a cough, cannot keep still.
      const shivers = a.kind === 'npc' && shell.uiTick % 10 < 5 && countryOf(sim)?.shakes(sim, a.ref);
      person(now >= 0 ? `${a.ref}+${now}` : low ? `${a.ref}-${a.ai.phase}` : a.ref, spec, shivers ? { ...a, x: a.x + (shell.uiTick & 1 ? 1 : 0) } : a, a.ai.flash > 0, hostile(sim, a), a.ai.flash >= 4, a.kind === 'enemy');
      // Somebody with something to ask that has not been heard yet.
      if (char && this.bare && !dark && !shell.modal && shell.askers.has(a.ref)) {
        mark(Math.round(a.x), Math.round(a.y) - Math.round(38 * (spec.size ?? 1)) - 7);
      }
      // A wounded enemy shows how much fight it has left.
      const full = a.kind === 'enemy' ? a.ai.max ?? sim.content.enemies[a.ref].hp : 0;
      // A foe about to do something says so: this is the moment to answer it. Large and boxed, so
      // that it reads on a phone. Red, for a heavy blow, while that is being pointed out; and one
      // whose guard is down for a moment says that too.
      const head = (): number => {
        if (!rears.has(spec.body ?? '')) return Math.round((beast(spec) ? 22 : 38) * (spec.size ?? 1));
        const sp = this.sprite(a.ref, spec, a.dir, a.act, a.frame);
        return sp.oy - Math.floor(sp.cells.findIndex((c) => c > 0) / sp.w) + Math.round(a.ai.alt ?? 0);
      };
      const cue = a.act === 'dead' || dark ? '' : a.ai.wind > 0 ? '!' : a.ai.open > 0 && hostile(sim, a) ? 'Staggered!' : '';
      if (cue) {
        const def = sim.content.enemies[a.ref];
        const m = a.kind === 'enemy' ? moveOf(sim, a, def) : undefined;
        const ink = cue === '!' ? (!m ? UI.gold : !met(sim, def, m) ? UI.white : m.answer === 'aside' ? UI.health : m.answer === 'guard' ? UI.gold : UI.grey) : UI.white;
        // (The word is long enough to come over whoever is at it, and so goes above their head as well.)
        cues.push({ cue, ink, x: Math.round(a.x), y: Math.round(a.y) - Math.max(head(), cue === '!' ? 0 : 41) - 2 + PIC_Y, soon: cue === '!' ? 0 : 1 });
        // With several of them about, or in the dark, whoever is about to strike is edged in the colour of it.
        if (cue === '!' && (this.night > 0.5 || sim.rs.actors.some((b) => b !== a && hostile(sim, b) && Math.hypot(b.x - a.x, (b.y - a.y) * 2) < 70))) {
          const sp = this.sprite(low ? `${a.ref}-${a.ai.phase}` : a.ref, spec, a.dir, a.act, a.frame);
          const flip = a.dir === 'left';
          items.push({ y: a.y + 0.01, draw: () => this.eachOf({ sp, x: Math.round(a.x) - (flip ? sp.w - 1 - sp.ox : sp.ox), y: Math.round(a.y) - sp.oy - Math.round(a.ai.alt ?? 0) + PIC_Y, flip }, (i, _, edge) => void (edge && (this.fb[i] = ink))) });
        }
      }
      if (!dark && a.act !== 'dead' && a.hp < full) hurts.push({ x: Math.round(a.x), y: Math.max(1, Math.round(a.y) - head() - 2) + PIC_Y, k: Math.max(0, a.hp) / full });
      // A blow that lands shows where it landed: a burst of white on the one struck.
      if (!dark && a.kind === 'enemy' && a.ai.flash > 0) {
        const hx = Math.round(a.x);
        const hy = Math.round(a.y) - Math.round((beast(spec) ? 9 : 18) * (spec.size ?? 1)) + PIC_Y;
        const r = 7 - a.ai.flash;
        items.push({
          y: 997,
          draw: () => {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
              const k = dx && dy ? r - 1 : r + 1;
              for (let j = Math.max(1, k - 2); j <= k; j++) this.fill(hx + dx * j, hy + dy * j, 1, 1, j === k ? UI.gold : UI.white);
            }
          },
        });
      }
    }
    this.signs(items, cues, hurts, sim);
    // In the dark you can still just make out yourself.
    if (dark) items.push({ y: p.y, draw: () => this.drawSprite(sc, this.sprite(...this.heroLook(sim), p.dir, p.act, p.frame), p.x, p.y, p.dir === 'left', 3, false) });
    if (!dark) {
      // Ravens going round over a kill in the next place over, small against the sky that way.
      if (outdoors) {
        // (To know, the next place has to be made: that is done a little at a time, see ahead.ts.)
        const next = (['n', 'e', 'w'] as const).filter((s) => sim.room.exits?.[s] && made(sim.content, sim.room.exits[s]));
        for (const side of ravensNear(sim, next)) {
          const cx = side === 'e' ? PW - 46 : side === 'w' ? 46 : 160;
          // Before a storm they fly low.
          const cy = Math.max(12, sc.walkTop - (flyLow(sim) ? 22 : 52));
          items.push({
            y: -2,
            draw: () => {
              for (let k = 0; k < 3; k++) {
                const t = shell.uiTick * 0.035 + k * 2.1;
                const x = Math.round(cx + Math.cos(t) * 16);
                const y = Math.round(cy + Math.sin(t) * 5 + k * 2);
                const up = ((shell.uiTick >> 3) + k) & 1;
                for (const [dx, dy] of [[-2, up ? -1 : 0], [-1, 0], [0, 1], [1, 0], [2, up ? -1 : 0]]) if (sc.pri[(y + dy) * PW + x + dx] === 0) this.fill(x + dx, y + dy + PIC_Y, 1, 1, UI.black);
              }
            },
          });
        }
      }
      for (const t of sim.things()) {
        const icon = t.icon && ICONS[t.icon];
        if (icon) items.push({ y: t.y, draw: () => this.drawIcon(sc, icon, t.x, t.y, t.lift ?? 0) });
      }
      // Where a pointed-at walk is bound: a small mark on the ground, under everything.
      const to = shell.heading;
      if (to && (shell.uiTick >> 2) & 1)
        items.push({
          y: -1,
          draw: () => {
            // Gold over a dark edge: it has to show on snow and on a dark floor alike.
            const arms = [[0, 0], [-2, -1], [2, -1], [-2, 1], [2, 1]];
            for (const [dx, dy] of arms) this.fill(to.x + dx - 1, to.y + dy + PIC_Y, 4, 2, UI.black);
            for (const [dx, dy] of arms) this.fill(to.x + dx, to.y + dy + PIC_Y, 2, 1, UI.gold);
          },
        });
      // Just after a blow the hero flickers, which is also when he cannot be hit again.
      // And so can the hero, in white.
      // (Never out of sight: somebody watching a small screen must not lose themselves in the middle of a fight.)
      // Cold through, the hero shakes where he stands: now and then when cold, and all the time when numb.
      const st8 = coldStage(sim);
      const shake = st8 >= 3 ? ((shell.uiTick >> 1) & 1 ? 1 : -1) : st8 >= 2 && shell.uiTick % 14 < 4 ? (shell.uiTick & 1 ? 1 : -1) : 0;
      person(...this.heroLook(sim), shake && p.act !== 'walk' ? { ...p, x: p.x + shake } : p, p.hurtT > 0 && !!(shell.uiTick & 2));
      // Behind something as big as a house, too, they are a shape seen through it.
      const foes = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.y > p.y && (sim.content.enemies[a.ref]?.spec.size ?? 1) > 1.4 && Math.abs(a.x - p.x) < 12 + 22 * (sim.content.enemies[a.ref].spec.size ?? 1));
      if (foes.length) {
        const sp = this.sprite(...this.heroLook(sim), p.dir, p.act, p.act === 'idle' ? (shell.uiTick >> 3) & 3 : p.frame);
        items.push({ y: p.y + 0.55, draw: () => this.stood(sp, p.x, p.y, p.dir === 'left') }, { y: 995, draw: () => this.shownThrough() });
      }
      if (outdoors && thawAt(sim) < 3) items.push({ y: p.y + 0.6, draw: () => this.breath(p, shell.uiTick) });
      // Whatever follows the hero rather than being carried keeps at his heel, a few steps behind.
      const heel = Object.keys(p.inv).map((id) => (p.inv[id] > 0 ? sim.content.items[id]?.follows : undefined)).find(Boolean);
      if (heel && (outdoors || heel.body !== 'sledge')) person('heel', heel, this.heel(st.room, st.tick, p, heel.body === 'sledge' ? 27 : 16), false);
      else this.trail = null;
      const hound = greatHands.hound?.(sim);
      if (hound) person(hound.key, hound.spec, hound.at, false);
      // While ISKA holds, every fire in sight lies down flat on its sticks, and does not flicker.
      // In a wind they lean with it, and so does their smoke.
      const lean = sky && !stilled ? sky.wind * sky.way : 0;
      // (And one laid low by the Frost spell lies down too, until it gets up again.)
      const low = fireLow(sim);
      sc.flames.forEach((f, k) => items.push({ y: f.y, draw: () => this.drawFlame(sc, stilled || low ? { ...f, flat: 1 } : f, stilled ? this.snowT : shell.uiTick, k, lean) }));
      if (sky) sc.flames.forEach((f, k) => items.push({ y: f.y - 0.5, draw: () => this.smoke(sc, f, stilled ? this.snowT : shell.uiTick, k, lean) }));
      const caught = shell.flaring;
      if (caught) items.push({ y: caught.y, draw: () => this.drawFlame(sc, caught, shell.uiTick, 5) });
      for (const s of sim.rs.shots) items.push({ y: s.y, draw: () => this.drawShot(sc, s, shell.uiTick, !!(s.tip && sim.content.items[s.tip]?.arrow?.burns)) });
    }
    // Whoever walks on the ground under the picture is drawn on it there with everything else, and it is then put back where it belongs.
    const under = fb.subarray((PIC_Y + PH) * SW, (PIC_Y + PH + this.low) * SW);
    under.set(this.foot.subarray(0, under.length));
    items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
    this.foot.set(under);
    // Come to a place with a name of its own: the name, large, across the top of the picture.
    // (Not across the health of anything that has some.)
    const boss = dark ? undefined : great(sim);
    const ban = shell.banner;
    if (ban && !boss && shell.uiTick < ban.until && !shell.modal) {
      const { x: vx, w: vw } = this.view;
      const scale = ban.text.length * 16 <= vw - 16 ? 2 : 1;
      const bx = vx + ((vw - ban.text.length * 8 * scale) >> 1);
      const by = PIC_Y + 8;
      if (!this.bare) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [scale, scale]]) drawText(fb, SW, bx + ox, by + oy, ban.text, UI.black, -1, scale);
      if (!this.bare) drawText(fb, SW, bx, by, ban.text, UI.gold, -1, scale);
    }
    // Gone quiet, the hero can tell how near is too near: a broken ring round whatever keeps its ground here.
    if (!dark && !shell.modal && Number(st.flags.hush ?? 0) > st.tick)
      for (const a of sim.rs.actors) {
        if (a.kind !== 'enemy' || a.act === 'dead' || !keeping(sim, a)) continue;
        const r = postOf(sim, a);
        for (let k = 0, n = Math.max(12, Math.round(r / 3)); r > 0 && k < n; k++) {
          const t = ((k + ((shell.uiTick >> 4) & 1) * 0.5) / n) * Math.PI * 2;
          const [x, y] = [Math.round(a.ai.px + Math.cos(t) * r), Math.round(a.ai.py + (Math.sin(t) * r) / 2)];
          if (x < 1 || x >= PW - 1 || y <= sc.walkTop || y >= PH || sc.pri[y * PW + x] !== 0) continue;
          this.fill(x, y + PIC_Y, 2, 1, UI.gold);
        }
      }
    // A keen nose: marks at the edges of the picture for what is over each.
    if (!shell.modal && Number(st.flags.keen ?? 0) > st.tick)
      for (const { side, kinds } of this.smells(sim)) {
        const { x: vx, w: vw } = this.view;
        const n = kinds.length;
        kinds.forEach((id, k) => {
          const [x, y] = side === 'w' ? [vx + 4, 84 + (k * 2 - n + 1) * 5] : side === 'e' ? [vx + vw - 11, 84 + (k * 2 - n + 1) * 5] : [vx + (vw >> 1) - 3 + (k * 2 - n + 1) * 6, side === 'n' ? 4 : PH - 11];
          this.fill(x - 1, y + PIC_Y - 1, 9, 8, UI.black);
          SCENTS[id].forEach((row, dy) => [...row].forEach((c, dx) => c === '#' && this.fill(x + dx, y + PIC_Y + dy, 1, 1, UI.gold)));
        });
      }
    // In a fight that is waiting for the player, that it is.
    if (shell.yourMove && !shell.modal && !this.bare && sim.content.fight) {
      const said = sim.content.fight.words.yours;
      const w = said.length * 8 + 6;
      // (Beside the name of anything great enough to have that up there.)
      const x = boss ? this.view.x + this.view.w - w - 2 : this.view.x + ((this.view.w - w) >> 1);
      this.fill(x, PIC_Y + 3, w, 12, UI.gold);
      this.fill(x + 1, PIC_Y + 4, w - 2, 10, UI.black);
      drawText(fb, SW, x + 3, PIC_Y + 5, said, UI.gold, -1);
    }
    // The cold creeps in from the edges of the picture as it gets into the hero, and goes as it goes.
    if (!dark && !this.bare) this.frost(warmth(sim));
    // Struck, the edges of the picture go red for a moment: on a small screen, a blow taken must not be missed.
    if (jolt && shell.jolt.hurt && !this.bare) {
      const w = jolt > 2 ? 3 : 2;
      const { x: vx, w: vw } = this.view;
      this.fill(vx, PIC_Y, vw, w, UI.health);
      this.fill(vx, PIC_Y + PH - w, vw, w, UI.health);
      this.fill(vx, PIC_Y, w, PH, UI.health);
      this.fill(vx + vw - w, PIC_Y, w, PH, UI.health);
    }

    // Whatever falls over the picture falls over the rest of the page too: the same flakes, on into
    // the rows above and below, where they were or will be.
    const clear = this.bare && outdoors ? this.clear : null;
    clear?.set(fb.subarray(PIC_Y * SW, (PIC_Y + PH) * SW));
    // Out in the weather: the snow falls as the weather has it, and a wind drives it, and lifts
    // what lies on the ground and runs it along in streaks.
    if (outdoors && sky) this.weatherSnow(sc, sky, stilled);
    // Snow on the air, out of doors: near flakes fall faster and brighter than far ones. Far from
    // the valley it comes thicker, and sideways.
    else if (outdoors) {
      const t = this.snowT;
      const at = parseWild(st.room);
      const far = at ? Math.max(0, depthOf(sim.content, at[0], at[1]) - 1) : 0;
      // Once the weather has broken, the wind is gone, and at home there is hardly a flake.
      const y = yearNow(sim)?.season;
      const mild = thawAt(sim) > 2;
      const broke = !!sim.content.calm && all(sim, sim.content.calm);
      const still = broke && y !== 'winter';
      // Where all of it hung, all of it comes down when the word that held it ends.
      const loosed = still && !!sim.room.hung;
      const wind = loosed ? 0.9 : still ? 0 : Math.min(2.4, far * 0.4);
      // In some places the snow does not fall at all: it hangs where it was, until the weather breaks.
      const hung = !broke ? sim.room.hung : undefined;
      // Out in the country, once it has broken, the weather comes as rain; where the snow hung, the last of it falls.
      // That holds for the places made by hand out there too (the gate, the Hanging Tree), not only the generated country.
      const cell = at ?? sim.content.frontier?.grid[st.room] ?? null;
      if (mild) {
        // No snow in the air, nor any rain here: the weather has its own way of saying so.
      } else if (still && cell && depthOf(sim.content, cell[0], cell[1]) > 0 && !sim.room.hung) {
        this.rain(70 + Math.min(80, far * 10), -0.6, stilled);
      } else
      for (let i = 0, n = hung ?? (loosed ? 320 : still ? (at ? 40 + Math.min(60, far * 8) : 7) : 54 + Math.min(120, far * 20)); i < n; i++) {
        const near = i % 3 === 0;
        const speed = hung ? 0 : ((near ? 1.5 : 0.8) + hash2(i, 3, 7) * 0.5) * (loosed ? 1.8 : 1);
        const x = hung ? Math.floor(hash2(i, 1, 7) * PW) : Math.floor(hash2(i, 1, 7) * PW + Math.sin((t + i * 37) * 0.04) * 5 + t * ((hash2(i, 4, 7) - 0.5) * 0.4 - wind * (near ? 1 : 0.6)));
        const y = Math.floor(hash2(i, 2, 7) * PH + t * speed);
        // Hanging flakes are a little blue, so that they show against the snow behind them; the
        // nearest are small crystals, standing in the air at the height of your face. Snow held
        // by ISKA looks the same.
        const held = hung || stilled;
        const [fx, fy] = [((x % PW) + PW) % PW, ((y % PH) + PH) % PH];
        fb[(PIC_Y + fy) * SW + fx] = spriteColour((held || loosed) && i % 2 ? R.ice : R.snow, near ? 3 : 2);
        // Coming down all at once, it comes in streaks.
        if (loosed && i % 2) for (let k = 1; k < (near ? 5 : 3) && fy - k >= 0; k++) fb[(PIC_Y + fy - k) * SW + ((fx + (k >> 1)) % PW)] = spriteColour(R.ice, near ? 1 : 2);
        if (held && near && i % 2 === 0)
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const [cx, cy] = [fx + dx, fy + dy];
            if (cx >= 0 && cx < PW && cy >= 0 && cy < PH) fb[(PIC_Y + cy) * SW + cx] = spriteColour(R.ice, 1);
          }
      }
    }

    if (clear) {
      const { extra: { up, down } } = this;
      const [x0, x1] = [this.view.x, this.view.x + this.view.w];
      const [now, was] = [new Int32Array(fb.buffer, PIC_Y * SW, clear.length >> 2), new Int32Array(clear.buffer)];
      for (let y = 0; y < PH; y++)
        for (let b = (y * PW + (x0 & ~3)) >> 2, end = (y * PW + x1 + 3) >> 2; b < end; b++) {
          // (Four points at a time: hardly any of them has a flake in it.)
          if (now[b] === was[b]) continue;
          for (let i = b * 4, stop = i + 4; i < stop; i++) {
            const c = fb[PIC_Y * SW + i];
            if (c === clear[i]) continue;
            const x = i - y * PW;
            if (y - PH + up >= 0) this.top[(y - PH + up) * PW + x] = c;
            if (y < down) this.foot[i] = c;
          }
        }
    }

    this.band = -1;
    this.overlay = null;
    if (this.bare) return fb;
    this.statusLine(shell);

    // Typing line
    this.fill(0, PIC_Y + PH, SW, SH - PIC_Y - PH, UI.black);
    const cursor = !shell.modal && (shell.uiTick >> 3) & 1 ? '_' : ' ';
    // A line longer than the screen is wide shows its end, where the typing is, behind a '<'.
    const shown = shell.input.length > 37 ? '<' + shell.input.slice(-36) : '>' + shell.input;
    drawText(fb, SW, 0, PIC_Y + PH + 8, shown + cursor, UI.grey);
    if (shell.noteText !== this.noteSeen || shell.noteUntil !== this.noteTill) [this.noteSeen, this.noteTill, this.noteFrom] = [shell.noteText, shell.noteUntil, shell.uiTick];
    if (shell.uiTick < shell.noteUntil) {
      // A long hint takes more lines, borrowed from the foot of the picture; one longer than
      // those is shown a part at a time, each for its share of the time the whole is shown.
      const pages = notePages(shell.noteText, 40);
      const size = pages.map((pg) => pg.join('').length);
      let at = ((shell.uiTick - this.noteFrom) / Math.max(1, shell.noteUntil - this.noteFrom)) * size.reduce((n, l) => n + l, 0);
      const note = pages.find((_, i) => (at -= size[i]) < 0) ?? pages[pages.length - 1];
      const over = (note.length - 1) * 8 + 1;
      if (note.length > 1) this.fill(0, PIC_Y + PH - over, SW, over, UI.black), (this.band = PIC_Y + PH - over);
      note.forEach((l, i) => drawText(fb, SW, 0, PIC_Y + PH - (note.length - 1 - i) * 8, l, UI.gold));
    }
    // Runewords the player knows, and how long until each can be spoken again.
    const words = p.words.map((id) => {
      const left = p.cd[id] ?? 0;
      return `${id.replace('word:', '').toUpperCase()}${left > 0 ? ' ' + Math.ceil(left / 20) : ''}`;
    });
    // With a bow out, the arrows that are readied are said with it, and how many are left.
    const tips = p.nock && sim.content.items[p.weapon ?? '']?.kind === 'bow' ? p.nock : null;
    const held = [...[p.weapon, p.shield].filter(Boolean).map((id) => sim.content.items[id!]?.name ?? id), ...(tips ? [`${p.inv[tips]} ${sim.content.items[tips].name}${p.inv[tips] === 1 ? '' : 's'}`] : [])];
    const hands = held.length ? `[${held.join(' + ')}]` : '';
    // Whatever is lending its help just now, at the right-hand end. Under each, how much of it is left.
    const boons = this.boons(sim);
    const width = boons.reduce((n, [t]) => n + t.length + 1, -1);
    let bx = SW - width * 8;
    for (const [t, of] of boons) {
      const w = t.length * 8;
      drawText(fb, SW, bx, PIC_Y + PH + 16, t, UI.gold);
      if (of < 1) this.fill(bx, SH - 1, Math.max(1, Math.round((w - 1) * of)), 1, UI.gold);
      bx += w + 8;
    }
    // The words are what can be typed, so they are never crowded off the line: what is in the
    // hands is shortened to the weapon alone, or left out, before a word is.
    const room = 40 - (boons.length ? width + 1 : 0);
    const weapon = p.weapon ? `[${sim.content.items[p.weapon]?.name ?? p.weapon}]` : '';
    // Crowded, each thing in hand by its last word ("[sword+shield]"), so that a shield is never left out for want of room.
    const short = held.length > 1 ? `[${held.map((n) => n.split(' ').pop()).join('+')}]` : '';
    const line = [hands, short, weapon, ''].map((h) => [h, ...words].filter(Boolean).join('  ')).find((l) => l.length <= room) ?? words.join(' ');
    drawText(fb, SW, 0, PIC_Y + PH + 16, line.slice(0, room), UI.dim);

    // Something that takes a whole fight to bring down gets its name and its health across the top.
    if (boss) {
      const name = sim.content.enemies[boss.ref].name;
      const w = Math.min(152, this.view.w - 16);
      const x0 = this.view.x + ((this.view.w - w) >> 1);
      const full = boss.ai.max ?? sim.content.enemies[boss.ref].hp;
      this.fill(x0 - 1, PIC_Y + 3, w + 2, 7, UI.black);
      this.fill(x0, PIC_Y + 4, w, 5, UI.dim);
      this.fill(x0, PIC_Y + 4, Math.max(1, Math.round((w * Math.max(0, boss.hp)) / full)), 5, UI.health);
      const label = name[0].toUpperCase() + name.slice(1);
      const lx = this.view.x + ((this.view.w - label.length * 8) >> 1);
      this.fill(lx - 2, PIC_Y + 11, label.length * 8 + 4, 9, UI.black);
      drawText(fb, SW, lx, PIC_Y + 12, label, UI.white);
    }

    this.drawModal(shell);
    return fb;
  }
}

