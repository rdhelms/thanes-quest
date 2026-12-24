// Draws one frame into a 320x200 indexed framebuffer from the simulation and interface state.
// Pure with respect to the game: it reads state and keeps only caches.

import { above, below, type Beyond } from './beyond';
import { coldOn, stage as coldStage, warmth } from './cold';
import { charSprite, type Facing, type Sprite } from './doll';
import { drawText, wrap } from './font';
import { chart, depthOf, edgeOf, parseWild } from './frontier';
import { chartRoads } from './settle';
import { ICONS } from './icons';
import { bayer4, clamp, hash2, mix, vnoise } from './noise';
import { PALE, EMBER_OF, R, UI, blendThreshold, sceneColour, spriteColour } from './palette';
import { hostile, threat } from './combat';
import { ravensNear } from './wildlife';
import { flyLow, sightDist, skyView, type SkyView } from './weather';
import { all } from './rules';
import { PH, PW, deep, flameAt, type Flame, type Scene } from './scene';
import type { Shell } from './shell';
import { DAY_LENGTH, type Sim } from './sim';
import type { Act, CharSpec, Dir, SceneDef, Shot } from './types';

export const SW = 320;
export const SH = 200;
const PIC_Y = 8;
/** Rows kept to draw on under the picture, for whoever is walking on the ground there. */
const ROOM = 32;

const facingOf = (d: Dir): Facing => (d === 'left' || d === 'right' ? 'side' : d);
const beast = (spec: CharSpec): boolean => !!spec.body && spec.body !== 'human';

/** Map symbols, seven cells square. */
const MARKS: Record<string, { rows: string[]; ramp: number; tone: number }> = {
  wood: { rows: ['...X...', '..XXX..', '..XXX..', '.XXXXX.', '.XXXXX.', 'XXXXXXX', '...X...'], ramp: R.pine, tone: 2 },
  open: { rows: ['.......', '.......', '.X.....', '.....X.', '.......', '..X....', '.......'], ramp: R.rock, tone: 2 },
  mere: { rows: ['.......', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '..XXX..', '.......'], ramp: R.water, tone: 3 },
  water: { rows: ['.......', '.X...X.', 'X.X.X.X', '...X...', '.X...X.', 'X.X.X.X', '...X...'], ramp: R.water, tone: 3 },
  village: { rows: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '.XX.XX.', '.XX.XX.'], ramp: R.red, tone: 2 },
  farm: { rows: ['.......', '..XXX..', '.XXXXX.', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', '.......'], ramp: R.thatch, tone: 1 },
  camp: { rows: ['...X...', '...X...', '..XXX..', '..X.X..', '.XX.XX.', '.X...X.', 'XX...XX'], ramp: R.leather, tone: 2 },
  tower: { rows: ['.X.X.X.', '.XXXXX.', '..XXX..', '..XXX..', '..XXX..', '..X.X..', '.XX.XX.'], ramp: R.rock, tone: 1 },
  stone: { rows: ['..XX...', '.XXXX..', '.XXXX..', '.XXXX..', '.XXXX..', '.XXXX..', 'XXXXXX.'], ramp: R.rock, tone: 1 },
  crag: { rows: ['.......', '..X....', '.XXX.X.', '.XXXXXX', 'XXXXXXX', 'XXXXXXX', '.......'], ramp: R.rock, tone: 1 },
  dead: { rows: ['X..X..X', '.X.X.X.', '..XXX..', '...X...', '.X.X...', '..XX...', '...X...'], ramp: R.wood, tone: 1 },
  shrine: { rows: ['.......', '.X.X.X.', '.X.X.X.', '.......', 'X.....X', 'X.XXX.X', '.......'], ramp: R.glow, tone: 1 },
  steading: { rows: ['.....X.', '..XX.X.', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '.XX.XX.', '.......'], ramp: R.wood, tone: 2 },
  gate: { rows: ['XXXXXXX', 'XXXXXXX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX', 'XX...XX'], ramp: R.ice, tone: 0 },
  home: { rows: ['.X.....', '.X.X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '.X...X.', '.XXXXX.'], ramp: R.fire, tone: 2 },
  lived: { rows: ['....X..', '.....X.', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XX.XX.', '.XX.XX.'], ramp: R.fire, tone: 2 },
  barrow: { rows: ['.......', '..XXX..', '.XXXXX.', 'XXXXXXX', 'XXX.XXX', 'XXX.XXX', '.......'], ramp: R.glow, tone: 1 },
};

/** The map's tiles: their size, and how many are in view. */
const MAP = { cw: 26, ch: 16, cols: 11, rows: 7 };

/** The ground each kind of place is coloured on the map, as a material and a brightness. */
const GROUND: Record<string, [number, number]> = {
  open: [R.snow, 0.82],
  village: [R.snow, 0.82],
  farm: [R.snow, 0.82],
  camp: [R.snow, 0.78],
  steading: [R.snow, 0.82],
  lived: [R.snow, 0.86],
  tower: [R.snow, 0.74],
  barrow: [R.snow, 0.74],
  shrine: [R.snow, 0.86],
  gate: [R.ice, 0.85],
  wood: [R.pine, 0.86],
  dead: [R.earth, 0.86],
  mere: [R.ice, 0.62],
  water: [R.water, 0.82],
  crag: [R.rock, 0.74],
  stone: [R.rock, 0.8],
};

/** Marks whose own colour would vanish into their ground are inked darker on the map. */
const INK: Record<string, [number, number]> = {
  wood: [R.pine, 0],
  mere: [R.water, 1],
  water: [R.ice, 3],
  crag: [R.rock, 0],
  stone: [R.rock, 0],
  dead: [R.wood, 0],
  gate: [R.water, 1],
};


/** The most that fog or driven snow hides of anything standing within reach: a ghost of it always shows. */
const THING_VEIL = 0.8;
/** And something coming for the hero through it: enough of a shape to be seen before it arrives. */
const FOE_VEIL = 0.62;
export class Renderer {
  fb = new Uint8Array(SW * (PIC_Y + PH + ROOM));
  private pics = new Map<string, Uint8Array>();
  private sprites = new Map<string, Sprite>();
  /** How dark the picture should be shown, 0 (day) to 1 (night). Indoors it is always 0. */
  night = 0;
  /** The message box on screen, if any: it is not dimmed by night. */
  overlay: { x: number; y: number; w: number; h: number } | null = null;
  /** The first of nine rows at the foot of the picture borrowed for words, or -1: not dimmed by night either. */
  band = -1;
  /**
   * How many columns of the picture to show, at most. A phone held upright is narrow: there the
   * picture is shown larger, a part of it at a time, and the part shown follows the hero (and
   * whatever is coming for him). The map is always shown whole.
   */
  zoomW = SW;
  /** The columns of the framebuffer being shown just now: the line across the top is drawn inside them. */
  view = { x: 0, w: SW };
  /** Where the view is, unrounded, and the room it was in: it glides, except into a new room. */
  private cam = { x: 0, room: '' };
  /** The game's words are shown beside the picture (a phone held upright): no box is drawn over it. */
  panel = false;
  /**
   * Rows of the place to draw beyond the picture, over it (more sky, or a high roof) and under it
   * (the ground running on toward the eye). A phone held upright is taller than the picture is, and
   * fills the rest of its screen with them. Nothing happens there: nobody can walk on them. With any,
   * the page also shows for itself what is otherwise written over the picture (see `bare`).
   */
  extra = { up: 0, down: 0 };
  /** How many of the rows under the picture anybody may be drawn on: those that can be walked on, and a little over. */
  private get low(): number {
    return this.bare ? Math.min(deep + 3, this.extra.down, ROOM) : 0;
  }
  /** What is drawn on those rows just now, `extra.up` rows and `extra.down` rows of indexed colour. */
  top = new Uint8Array(0);
  foot = new Uint8Array(0);
  /** Which row of the framebuffer the first row on the page is: above it (negative), where rows are drawn over the picture. */
  get row0(): number {
    return this.bare && !this.mapped ? PIC_Y - this.extra.up : 0;
  }
  /** The map is open, and shown on a sheet of its own: `chart`, drawn over the picture's columns from 0. */
  private mapped = false;
  /** On a tall screen the map is as many places high as there is room for, and fewer across, so that each is as big as a fingertip. */
  tall = { cols: 7, rows: 13 };
  readonly chart = new Uint8Array(SW * 400);
  get chartSize(): { w: number; h: number } {
    return { w: this.tall.cols * MAP.cw + 2, h: this.tall.rows * MAP.ch + 2 };
  }
  /** What is under the map's cursor, in words. */
  charted = '';
  /** The page shows the bars, the names and the frost and blood at the edges: none of it is drawn over the picture. */
  private get bare(): boolean {
    return this.extra.up + this.extra.down > 0;
  }
  /** Looking about: how far the view has been dragged from where it would be. It goes back as the hero moves. */
  peek = 0;
  /** The falling snow's own clock: it stands still while ISKA holds it. */
  private snowT = 0;
  private snowAt = 0;
  /** Where whatever follows at the hero's heel stands: it is only drawn, and the simulation knows nothing of it. */
  private trail: { room: string; tick: number; x: number; y: number; dir: Dir; act: Act; frame: number; t: number } | null = null;

  /** Move what follows at the hero's heel on toward a stride behind him, once for each tick gone by. */
  private heel(room: string, tick: number, p: { x: number; y: number; dir: Dir }): { x: number; y: number; dir: Dir; act: Act; frame: number } {
    const back = p.dir === 'left' ? 16 : p.dir === 'right' ? -16 : p.x > 160 ? -14 : 14;
    const [tx, ty] = [Math.max(8, Math.min(PW - 9, p.x + back)), p.y + (p.dir === 'up' ? 6 : p.dir === 'down' ? -6 : 1)];
    let f = this.trail;
    if (!f || f.room !== room || tick < f.tick || tick - f.tick > 40) f = this.trail = { room, tick, x: tx, y: ty, dir: p.dir === 'left' ? 'left' : 'right', act: 'idle', frame: 0, t: 0 };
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

  /** Where the map's grid is on screen, so a tap can pick a cell. */
  private mapAt: { x: number; y: number; cw: number; ch: number; cols: number; rows: number; x0: number; y0: number } | null = null;
  /** The arrows at the map's edge, pointing to where you have been sent: where each is drawn, and the cell it points to. */
  private mapArrows: { x: number; y: number; dx: number; dy: number }[] = [];

  /** Which cell of the open map a framebuffer point is in, as an offset from the middle; or null. */
  /** The size of one place on the open map, in framebuffer pixels: for dragging it about. */
  get mapCell(): { cw: number; ch: number } | null {
    return this.mapAt ? { cw: this.mapAt.cw, ch: this.mapAt.ch } : null;
  }

  hitMap(x: number, y: number): [number, number] | null {
    // An arrow at the edge, pointing to somewhere you have been sent that is out of view, goes there.
    for (const a of this.mapArrows) if (Math.abs(x - a.x) <= 9 && Math.abs(y - a.y) <= 9) return [a.dx, a.dy];
    const m = this.mapAt;
    if (!m || x < m.x || y < m.y || x >= m.x + m.cols * m.cw || y >= m.y + m.rows * m.ch) return null;
    return [Math.floor((x - m.x) / m.cw) + m.x0, Math.floor((y - m.y) / m.ch) + m.y0];
  }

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

  /** The weather here as it was last drawn (or null for none), and a horizontal noise for gusts. */
  private sky: SkyView | null = null;
  private skyHz = 60;
  private hero = { x: 0, y: 0 };
  private static gustNoise = (() => {
    const n = new Float32Array(64 * 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) n[y * 64 + x] = vnoise(x * 0.18, y * 0.3, 77);
    return n;
  })();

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
      const n = Renderer.gustNoise[((y >> 2) & 31) * 64 + ((((x - Math.round(tick * v.wind * 0.7 * v.way)) >> 2) % 64) + 64) % 64];
      a += (n - 0.5) * 0.5;
    }
    return clamp(a) * Math.min(most, v.sight <= 100 ? 0.97 : v.sight <= 160 ? 0.85 : 0.5);
  }

  /** The colour of the fog or the falling snow at a point: pale, and a little greyer in a storm. */
  private veilColour(x: number, y: number): number {
    return sceneColour(R.snow, this.sky?.kind === 'fog' ? 0.86 : 0.74 + 0.08 * (y / PH), x, y);
  }

  /** Lay the fog or the falling snow over the picture as it stands, by how far off each point of the ground is. */
  private veil(sc: Scene, tick: number): void {
    const v = this.sky;
    if (!v || !v.sight) return;
    for (let y = 0; y < PH; y++)
      for (let x = 0; x < PW; x++) {
        const i = y * PW + x;
        // Where on the ground this point stands: what is drawn there stands at its own foot; the sky is beyond the skyline.
        const edge = this.skyHz + 6;
        const gy = sc.pri[i] > 0 ? sc.pri[i] : y >= edge ? y : y - (edge - y) * 3;
        // Whatever stands on the ground that can be walked to keeps a ghost of its shape, to be found by.
        const a = this.veilAt(x, gy, x, y, tick, sc.pri[i] > 0 && gy >= sc.walkTop ? THING_VEIL : 0.97);
        if (a > bayer4(x, y) * 0.94 + 0.03) this.fb[(y + PIC_Y) * SW + x] = this.veilColour(x, y);
      }
    const { up, down } = this.extra;
    for (let y = 0; y < up; y++)
      for (let x = 0; x < PW; x++) if (this.veilAt(x, -400, x, y, tick) > bayer4(x, y - up & 3) * 0.94 + 0.03) this.top[y * PW + x] = this.veilColour(x, y - up & 3);
    for (let y = 0; y < down; y++)
      for (let x = 0; x < PW; x++) if (this.veilAt(x, PH + y, x, PH + y, tick) > bayer4(x, y) * 0.94 + 0.03) this.foot[y * PW + x] = this.veilColour(x, y);
  }

  private around = new Map<string, Beyond>();
  /** Lay out what lies over and under the picture, as the place itself goes on there. */
  private beyond(id: string, def: SceneDef, sc: Scene, dark: boolean, grey: boolean): void {
    const { up, down } = this.extra;
    if (this.top.length !== up * PW) this.top = new Uint8Array(up * PW);
    if (this.foot.length !== down * PW) this.foot = new Uint8Array(down * PW);
    if (dark) return void (this.top.fill(UI.black), this.foot.fill(UI.black));
    const key = `${id}|${grey}|${up}|${down}`;
    let b = this.around.get(key);
    if (!b) {
      // A few places' worth, and no more: a long walk goes through hundreds of them.
      if (this.around.size > 12) this.around.clear();
      this.around.set(key, (b = { top: above(sc, def, up, grey), foot: below(sc, def, down) }));
    }
    this.top.set(b.top);
    this.foot.set(b.foot);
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
    if (!worn.length) return ['hero', sim.content.hero];
    const key = `hero:${worn.join('+')}`;
    return [key, Object.assign({}, sim.content.hero, ...worn.map((id) => sim.content.items[id].wear))];
  }

  private sprite(key: string, spec: CharSpec, dir: Dir, act: Act, frame: number): Sprite {
    const facing = facingOf(dir);
    const f = act === 'walk' || act === 'swing' ? frame : act === 'block' ? 1 : 0;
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
  private drawSprite(sc: Scene, sp: Sprite, ax: number, ay: number, flip: boolean, dark: number, glowOnly: boolean, solid = -1, lift = 0, veil = 0, night = 0): void {
    const fx = Math.round(ax);
    const fy = Math.round(ay);
    const bx = fx - (flip ? sp.w - 1 - sp.ox : sp.ox);
    // Up in the air (a bird), it is drawn above its foot, and hidden only by what stands in front of where it is over.
    const by = fy - sp.oy - Math.round(lift);
    for (let j = 0; j < sp.h; j++) {
      const y = by + j;
      if (y < 0 || y >= PH + this.low) continue;
      for (let i = 0; i < sp.w; i++) {
        const c = sp.cells[j * sp.w + (flip ? sp.w - 1 - i : i)];
        if (!c) continue;
        const x = bx + i;
        if (x < 0 || x >= PW) continue;
        // Far off in a fog or a storm, a figure is only a shape in it, or nothing.
        if (veil > 0 && veil > bayer4(x, y) * 0.94 + 0.03) {
          if (!(sc.pri[y * PW + x] > fy)) this.fb[(y + PIC_Y) * SW + x] = this.veilColour(x, y);
          continue;
        }
        if (sc.pri[y * PW + x] > fy) continue;
        const ramp = (c - 1) >> 2;
        if (glowOnly && ramp !== R.glow) continue;
        // A pale coat goes grey against the snow as the light goes, and then the moon takes it.
        const moon = night > 0.1 ? PALE.get(ramp) ?? 9 : 9;
        const tone = ((c - 1) & 3) - (ramp === R.glow ? 0 : dark) - (moon < 9 && night <= moon ? 1 : 0);
        this.fb[(y + PIC_Y) * SW + x] = solid >= 0 ? solid : spriteColour(night > moon ? R.moon : ramp, tone < 0 ? 0 : tone);
      }
    }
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

  /**
   * Out of doors at night, a fire lights the snow round it: a pool of warm light, brightest at its
   * foot and breaking up at the edge, that breathes a little as the flames do.
   */
  private firelight(sc: Scene, tick: number): void {
    const strength = Math.min(1, (this.night - 0.3) / 0.4);
    for (const [k, f] of sc.flames.entries()) {
      const r = 60 * f.size ** 1.3 * (1 + 0.04 * Math.sin(tick * 0.31 + k * 2.1));
      const ry = r * 0.5;
      const cy = f.y - f.up * 0.5;
      for (let y = Math.max(0, Math.floor(cy - ry - f.up)); y < Math.min(PH, Math.ceil(cy + ry)); y++)
        for (let x = Math.max(0, Math.floor(f.x - r)); x < Math.min(PW, Math.ceil(f.x + r)); x++) {
          // Above the foot of the fire the pool reaches up the walls and trunks behind it, less far.
          const dy = y < cy ? (cy - y) / (ry + f.up) : (y - cy) / ry;
          const d = Math.hypot((x - f.x) / r, dy);
          // Not the sky, and not the face of anything standing between the fire and the eye.
          if (d >= 1 || sc.ramp[y * PW + x] === R.sky || sc.pri[y * PW + x] > f.y + 6) continue;
          const lit = (1 - d) ** 1.8 * 2 * strength;
          if (lit <= bayer4(x, y)) continue;
          const i = (y + PIC_Y) * SW + x;
          this.fb[i] = EMBER_OF[d < 0.45 && lit - 0.8 > bayer4(x + 2, y + 1) * 0.6 ? 1 : 0][this.fb[i]] ?? this.fb[i];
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
          if (px < 0 || px >= PW || py < 0 || py >= PH || Math.hypot(px - cx, py - cy) >= rad) continue;
          if (hash2(px + (tick >> 3), py, 52 + seed) < 0.35 + k * 0.024 || sc.pri[py * PW + px] > f.y) continue;
          this.fb[(py + PIC_Y) * SW + px] = sceneColour(R.rock, 0.62 + 0.25 * hash2(px, py, 53), px, py);
        }
    }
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
   * The line across the top. From the left: a sun or a moon for the hour, the score, the silver
   * in the purse (a silver coin, the amount and the word), then health, mana and stamina. Each has
   * a place of its own, wide enough for four figures, so nothing runs into anything else. Over a
   * narrower view (a phone held upright) the bars are shorter and the silver goes without its word.
   */
  private statusLine(shell: Shell): void {
    const { fb } = this;
    const sim = shell.view;
    const p = sim.p;
    const { x: vx, w: vw } = this.view;
    const narrow = vw < 300;
    this.fill(vx, 0, vw, 8, UI.white);
    // A small sun or moon, so the hour can be told at a glance: night matters out in the wild.
    const moon = sim.daylight() < 0.5;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = dx * dx + dy * dy;
        if (d > 10 || (moon && (dx + 2) * (dx + 2) + (dy + 1) * (dy + 1) < 8)) continue;
        fb[(4 + dy) * SW + vx + 5 + dx] = moon ? spriteColour(R.blue, 1) : d > 5 ? UI.gold : spriteColour(R.fire, 3);
      }
    // No ceiling is shown: the world is meant to keep growing, and the score with it.
    drawText(fb, SW, vx + 14, 0, `Score: ${sim.state.score}`, UI.black);
    // Silver in the purse: a silver coin with a dark rim, then how many.
    const cx = vx + (narrow ? 108 : 109);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = dx * dx + dy * dy;
        if (d > 10) continue;
        fb[(4 + dy) * SW + cx + dx] = d > 5 ? spriteColour(R.metal, 1) : (dx + dy < -1 ? spriteColour(R.metal, 3) : spriteColour(R.metal, 2));
      }
    drawText(fb, SW, cx + 6, 0, narrow ? `${p.gold}` : `${p.gold} silver`, UI.black);
    // Badly hurt, the health bar flashes: it is easy to miss in the middle of a fight.
    const bw = narrow ? 16 : 24;
    const step = bw + 14;
    const bx = vx + vw - 3 * step;
    this.bar(bx, 'H', p.hp, p.maxHp, p.hp < p.maxHp * 0.3 && !p.dead && (shell.uiTick >> 2) & 1 ? UI.white : UI.health, bw);
    this.bar(bx + step, 'M', p.mp, p.maxMp, UI.mana, bw);
    this.bar(bx + 2 * step, 'S', p.sp, p.maxSp, UI.stamina, bw);
  }

  /**
   * Choose the columns to show: all of them, or, over a narrower view, the part round the hero,
   * drawn toward whatever is coming for him so that both are in sight. It glides after him, and
   * only once he is a little way off the middle, so that a step or two does not swing the picture.
   */
  private aim(shell: Shell): void {
    this.mapped = shell.modal?.k === 'map';
    const w = shell.modal?.k === 'map' ? SW : Math.max(160, Math.min(SW, Math.round(this.zoomW)));
    if (this.mapped && this.bare) {
      this.view = { x: 0, w: this.chartSize.w };
      this.cam.room = '';
      return;
    }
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
    if (fresh) this.cam = { x: Math.max(lo, Math.min(hi, focus - w / 2)), room: sim.state.room };
    else this.cam.x += (target - this.cam.x) * 0.12;
    if (fresh || foes.length || p.act === 'walk') this.peek = Math.abs(this.peek) < 1 ? 0 : this.peek * 0.85;
    this.peek = Math.max(lo - this.cam.x, Math.min(hi - this.cam.x, this.peek));
    this.view = { x: Math.max(lo, Math.min(hi, Math.round(this.cam.x + this.peek))), w };
  }

  private box(cols: number, rows: number): { x: number; y: number } {
    const w = cols * 8 + 20;
    const h = rows * 9 + 17;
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
    return { x: x + 10, y: y + 9 };
  }

  private drawModal(shell: Shell): void {
    const m = shell.modal;
    this.listRows = null;
    this.mapAt = null;
    this.mapArrows = [];
    this.overlay = null;
    // The feedback box is the browser's own, over the picture.
    if (!m || m.k === 'feedback') return;
    const { fb } = this;
    // With the words beside the picture, nothing is drawn over it but the game's name on the title page.
    if (this.panel && m.k !== 'map') {
      if (m.k === 'list' && m.banner && !this.bare) {
        const bx = this.view.x + ((this.view.w - m.banner.length * 16) >> 1);
        drawText(fb, SW, bx + 2, 26, m.banner, UI.black, -1, 2);
        drawText(fb, SW, bx, 24, m.banner, UI.gold, -1, 2);
      }
      return;
    }
    if (m.k === 'msg') {
      // Speech carries the speaker's name above it.
      const head = m.who ? [m.who, ''] : [];
      const lines = [...head, ...wrap(m.text, 32)];
      const cols = Math.max(...lines.map((l) => l.length), m.more ? 32 : 0);
      const o = this.box(cols, lines.length + (m.more ? 1 : 0));
      lines.forEach((l, i) => drawText(fb, SW, o.x, o.y + i * 9, l, m.who && i === 0 ? UI.red : UI.black));
      if (m.who) this.fill(o.x, o.y + 10, m.who.length * 8, 1, UI.red);
      // A long message continues in the next box.
      if (m.more) drawText(fb, SW, o.x + (cols - 6) * 8, o.y + lines.length * 9, '(more)', UI.red);
    } else if (m.k === 'map') {
      if (!this.bare) return this.drawMap(shell, m);
      const { fb } = this;
      this.fb = this.chart;
      this.drawMap(shell, m);
      this.fb = fb;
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
      const pitch = shell.roomy ? Math.max(9, Math.min(14, Math.floor((150 - (title.length + 1) * 9) / Math.min(m.items.length, room)))) : 9;
      const n = Math.min(m.items.length, Math.max(1, Math.floor((room * 9) / pitch)));
      let first = Math.max(0, Math.min(m.items.length - n, m.top ?? 0));
      if (m.sel < first) first = m.sel;
      if (m.sel >= first + n) first = m.sel - n + 1;
      if (n < m.items.length || m.top !== undefined) m.top = first;
      const o = this.box(cols, title.length + 1 + Math.ceil((n * pitch) / 9));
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
        drawText(fb, SW, o.x, y, (on ? '> ' : '  ') + it.slice(0, 35), on ? UI.white : m.quiet?.includes(i) ? UI.dim : UI.black);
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

  /** Whatever is lending the hero its help just now (a ward, borrowed strength, a carried light, something drunk), and what the cold has done. */
  boons(sim: Sim): string[] {
    const st = sim.state;
    const until = (k: string): boolean => Number(st.flags[k] ?? 0) > st.tick;
    const chill = ['', 'Chilled', 'Cold', 'Numb'][coldStage(sim)];
    return [until('ward') ? 'Ward' : '', until('might') ? 'Might' : '', until('light') && sim.room.dark ? 'Light' : '', until('warm.until') && coldOn(sim) ? 'Warmed' : '', until('hush') ? 'Hush' : '', until('keen') ? 'Keen' : '', until('still') ? 'Still' : '', until('wind') ? 'Wind' : '', until('rested') ? 'Rested' : '', chill].filter(Boolean);
  }

  /** How to leave what is open, in a word or two: back to the menu, or out to the game. */
  private leave(shell: Shell): string {
    if (shell.roomy) return shell.backToMenu ? 'Tap: back' : 'Tap: close';
    return shell.backToMenu ? 'Esc: back' : 'Esc: close';
  }

  /** A quiet note, right-aligned to end at x. */
  private hint(x: number, y: number, text: string): void {
    drawText(this.fb, SW, x - text.length * 8, y, text, UI.dim);
  }

  /** A rectangle's outline, `t` pixels thick. */
  private frame(x: number, y: number, w: number, h: number, c: number, t = 1): void {
    this.fill(x, y, w, t, c);
    this.fill(x, y + h - t, w, t, c);
    this.fill(x, y, t, h, c);
    this.fill(x + w - t, y, t, h, c);
  }

  /** The country under the map's marks, kept between frames: it only changes with what is known, or with scrolling. */
  private mapSheet: { key: string; px: Uint8Array } | null = null;

  /**
   * The map: one sheet of country, a tile for every place walked so far, each tile coloured for
   * its ground and carrying its mark. Neighbouring ground runs together with a ragged edge, and
   * what is known of but not yet walked shows as a haze at the edge of the known. The view follows
   * the cursor when there is more country than fits.
   */
  private drawMap(shell: Shell, m: Extract<NonNullable<Shell['modal']>, { k: 'map' }>): void {
    const { fb } = this;
    const sim = shell.view;
    const cells = chart(sim.content, sim.state.flags, sim.state.room);
    const here = cells.find((c) => c.here);
    const { cw: CW, ch: CH, cols: COLS, rows: ROWS } = this.bare ? { ...MAP, ...this.tall } : MAP;
    const hx = COLS >> 1;
    const hy = ROWS >> 1;
    const cx = here?.x ?? 0;
    const cy = here?.y ?? 0;
    // Where the view is: the whole of the known country when it fits, else following the cursor.
    const xs = cells.map((c) => c.x - cx);
    const ys = cells.map((c) => c.y - cy);
    const follow = (v: number | undefined, cur: number, lo: number, hi: number, half: number): number => {
      if (v === undefined) v = hi - lo <= 2 * half ? Math.round((lo + hi) / 2) : Math.max(lo + half, Math.min(hi - half, 0));
      if (cur < v - half + 1) v = cur + half - 1;
      if (cur > v + half - 1) v = cur - half + 1;
      return v;
    };
    m.vx = follow(m.vx, m.dx, Math.min(0, ...xs), Math.max(0, ...xs), hx);
    m.vy = follow(m.vy, m.dy, Math.min(0, ...ys), Math.max(0, ...ys), hy);
    // The first cell in view, on the map's own grid.
    const x0 = cx + m.vx - hx;
    const y0 = cy + m.vy - hy;

    const o = this.bare ? { x: 0, y: -10 } : this.box(36, 16);
    if (!this.bare) {
      drawText(fb, SW, o.x, o.y, 'The country so far', UI.red);
      drawText(fb, SW, o.x + 36 * 8 - 8, o.y, 'N', UI.black);
    }
    const left = o.x + 1;
    const top = o.y + 11;
    const W = COLS * CW;
    const H = ROWS * CH;
    if (!this.bare) this.frame(left - 1, top - 1, W + 2, H + 2, UI.black);
    const at = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));

    // The ground, drawn once for what is known and where the view is.
    const key = `${x0},${y0}|${cells.map((c) => `${c.x},${c.y},${c.mark}`).join(';')}`;
    if (this.mapSheet?.key !== key || this.mapSheet.px.length !== W * H) {
      const px = new Uint8Array(W * H);
      const dark = spriteColour(R.stone, 1);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          // A point on the map's own grid, so the texture and the edges stay put as the view moves.
          const gx = x0 * CW + x;
          const gy = y0 * CH + y;
          // Borders between one kind of ground and the next wander a little, as country does.
          const wx = (gx + (vnoise(gx * 0.11, gy * 0.11, 31) - 0.5) * CW * 0.55) / CW;
          const wy = (gy + (vnoise(gx * 0.11, gy * 0.11, 37) - 0.5) * CH * 0.7) / CH;
          const c = at.get(`${Math.floor(wx)},${Math.floor(wy)}`);
          let colour = dark;
          if (c && !c.mark) {
            // Known of, not walked: a haze, thinning away from the known.
            if (vnoise(gx * 0.3, gy * 0.3, 41) * 0.4 + 0.08 > bayer4(gx, gy)) colour = spriteColour(R.stone, 2);
          } else if (c) {
            const [ramp, shade] = GROUND[c.mark] ?? GROUND.open;
            colour = sceneColour(ramp, shade + (vnoise(gx * 0.2, gy * 0.2, 43) - 0.5) * 0.18, gx, gy);
          }
          px[y * W + x] = colour;
        }
      this.mapSheet = { key, px };
    }
    const sheet = this.mapSheet.px;
    for (let y = 0; y < H; y++) fb.set(sheet.subarray(y * W, (y + 1) * W), (top + y) * SW + left);

    // The walls of the marches, along any side of a place walked, with the gap where a pass goes through.
    for (const c of cells) {
      const col = c.x - x0;
      const row = c.y - y0;
      if (!c.mark || col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
      const x = left + col * CW;
      const y = top + row * CH;
      for (const side of ['n', 's', 'e', 'w'] as const) {
        const e = edgeOf(sim.content, c.x, c.y, side);
        if (e === 'open') continue;
        const across = side === 'n' || side === 's';
        const len = across ? CW : CH;
        for (let i = -1; i <= len; i++) {
          // A pass leaves a gap at the middle; the rest of the wall is a rough line of pale rock,
          // edged dark, so it shows against known country and unknown alike.
          if (e === 'pass' && Math.abs(i - len / 2) < len * 0.22) continue;
          const t = 3 + (hash2(c.x * 31 + i, c.y * 17 + side.charCodeAt(0)) > 0.6 ? 1 : 0);
          const [px, py] = across ? [x + i, side === 'n' ? y - 2 : y + CH - t + 2] : [side === 'w' ? x - 2 : x + CW - t + 2, y + i];
          this.fill(px, py, across ? 1 : t, across ? t : 1, spriteColour(R.ink, 0));
          if (across) this.fill(px, py + 1, 1, t - 2, spriteColour(R.rock, 4));
          else this.fill(px + 1, py, t - 2, 1, spriteColour(R.rock, 4));
        }
      }
    }

    // The roads people have trodden since the thaw, from the middle of each place on one to its sides.
    for (const r of chartRoads(sim.content, sim.state.flags)) {
      const col = r.x - x0;
      const row = r.y - y0;
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
      const mx = left + col * CW + (CW >> 1);
      const my = top + row * CH + (CH >> 1);
      for (const [edge, c, w] of [[1, spriteColour(R.ink, 0), 4], [0, spriteColour(R.leather, 3), 2]] as const)
        for (const side of r.sides) {
          if (side === 'n') this.fill(mx - 1 - edge, my - (CH >> 1), w, CH >> 1, c);
          else if (side === 's') this.fill(mx - 1 - edge, my, w, CH >> 1, c);
          else if (side === 'w') this.fill(mx - (CW >> 1), my - 1 - edge, CW >> 1, w, c);
          else this.fill(mx, my - 1 - edge, CW >> 1, w, c);
        }
    }

    // The marks, and what stands out: places with names, where you have been sent, where you are.
    for (const c of cells) {
      const col = c.x - x0;
      const row = c.y - y0;
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
      const x = left + col * CW;
      const y = top + row * CH;
      if (c.mark) {
        const g = MARKS[c.mark] ?? MARKS.open;
        const [ramp, tone] = INK[c.mark] ?? [g.ramp, g.tone];
        // A place with a name of its own is drawn twice the size, with a dark edge, so it stands out from the country round it.
        const s = c.named ? 2 : 1;
        const mx = x + ((CW - 7 * s) >> 1);
        const my = y + ((CH - 7 * s) >> 1);
        const on = (i: number, j: number): boolean => i >= 0 && i < 7 && j >= 0 && j < 7 && g.rows[j][i] === 'X';
        if (c.named)
          for (let j = -1; j <= 7; j++)
            for (let i = -1; i <= 7; i++)
              if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) this.fill(mx + i * s, my + j * s, s, s, spriteColour(R.ink, 0));
        for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (on(i, j)) this.fill(mx + i * s, my + j * s, s, s, spriteColour(ramp, tone));
      }
      if (c.goal) {
        // Somewhere you have been sent: a gold pennant on a pole, at the tile's corner, and a
        // frame round the tile that blinks gold, so that it is found at a glance on a small screen.
        if (!c.here) this.frame(x - 1, y - 1, CW + 2, CH + 2, (shell.uiTick >> 3) & 1 ? UI.gold : UI.black, 2);
        const fx = x + CW - 8;
        this.fill(fx - 1, y + 1, 3, 13, UI.black);
        this.fill(fx, y + 2, 1, 11, spriteColour(R.wood, 3));
        for (let r = 0; r < 5; r++) {
          const len = 6 - Math.abs(r - 2) * 2;
          this.fill(fx + 1, y + 2 + r, len + 1, 1, UI.black);
          this.fill(fx + 1, y + 2 + r, len, 1, UI.gold);
        }
      }
      // Where you are: a red frame, its inside lit and dark by turns.
      if (c.here) {
        this.frame(x - 2, y - 2, CW + 4, CH + 4, (shell.uiTick >> 3) & 1 ? UI.white : UI.red);
        this.frame(x - 1, y - 1, CW + 2, CH + 2, UI.red, 2);
      }
    }
    // Somewhere you have been sent that lies out of view: a gold arrow at the edge, pointing to it;
    // and once the view has gone far from where you stand, a red one pointing back.
    const pointTo = (gx: number, gy: number, colour: number): void => {
      const ux = (gx - x0 + 0.5) * CW - W / 2;
      const uy = (gy - y0 + 0.5) * CH - H / 2;
      const t = Math.min(ux ? (W / 2 - 8) / Math.abs(ux) : Infinity, uy ? (H / 2 - 8) / Math.abs(uy) : Infinity);
      const ax = Math.round(left + W / 2 + ux * t);
      const ay = Math.round(top + H / 2 + uy * t);
      this.arrow(ax, ay, ux, uy, colour);
      this.mapArrows.push({ x: ax, y: ay, dx: gx - cx, dy: gy - cy });
    };
    const outOfView = (c: { x: number; y: number }): boolean => c.x < x0 || c.x >= x0 + COLS || c.y < y0 || c.y >= y0 + ROWS;
    for (const c of cells) if (c.goal && !c.here && outOfView(c)) pointTo(c.x, c.y, (shell.uiTick >> 3) & 1 ? UI.gold : spriteColour(R.wood, 4));
    if (here && outOfView(here)) pointTo(here.x, here.y, UI.red);
    // The cursor: white outside and black inside, so it shows against any ground.
    if (m.dx || m.dy) {
      const kx = left + (m.dx + cx - x0) * CW;
      const ky = top + (m.dy + cy - y0) * CH;
      this.frame(kx - 1, ky - 1, CW + 2, CH + 2, UI.white);
      this.frame(kx, ky, CW, CH, UI.black);
    }
    // The frame is drawn again over anything that strayed onto it.
    this.frame(left - 1, top - 1, W + 2, H + 2, this.bare ? spriteColour(R.stone, 1) : UI.black);
    this.mapAt = { x: left, y: top, cw: CW, ch: CH, cols: COLS, rows: ROWS, x0: x0 - cx, y0: y0 - cy };

    const under = at.get(`${cx + m.dx},${cy + m.dy}`);
    const away = [m.dy < 0 ? `${-m.dy} north` : m.dy > 0 ? `${m.dy} south` : '', m.dx < 0 ? `${-m.dx} west` : m.dx > 0 ? `${m.dx} east` : ''].filter(Boolean).join(', ');
    const cell = !(m.dx || m.dy) ? here : under;
    // Who lives there, with their trade if there is room for it, or by name alone, or not at all.
    const room = 36 - (cell?.name.length ?? 0) - (away ? away.length + 3 : 0);
    const folk = cell?.folk ? ([`, ${cell.folk}`, `, ${cell.folk.replace(/ the .*$/, '')}`].find((f) => f.length <= room) ?? '') : '';
    const name = !(m.dx || m.dy) ? (here ? here.name + folk : sim.room.name) : under?.mark || under?.goal ? under.name + folk || 'Where you have been sent' : under ? 'Not yet walked' : 'Unknown country';
    this.charted = away ? `${name}, ${away}` : name;
    if (this.bare) return;
    // Too long to say in full, the way there is shortened to compass letters.
    const brief = [m.dy ? `${Math.abs(m.dy)}${m.dy < 0 ? 'N' : 'S'}` : '', m.dx ? `${Math.abs(m.dx)}${m.dx < 0 ? 'W' : 'E'}` : ''].filter(Boolean).join(' ');
    const said = !away ? name : `${name} (${away})`.length <= 36 ? `${name} (${away})` : `${name.slice(0, 36 - brief.length - 3)} (${brief})`;
    drawText(fb, SW, o.x, top + H + 4, said.slice(0, 36), UI.black);
    const how = shell.mapTarget() ? (shell.roomy ? `Tap again to walk there. ${this.leave(shell)}` : `Enter walks there. ${this.leave(shell)}`) : shell.roomy ? 'Drag it. Tap a place to name it.' : `Arrows look about. ${this.leave(shell)}`;
    this.hint(o.x + 36 * 8, top + H + 13, how);
  }

  /** A small arrowhead centred on x, y and pointing along ux, uy: edged in black, so it shows on any ground. */
  private arrow(x: number, y: number, ux: number, uy: number, c: number): void {
    // Turned to the nearest of the eight winds: at any other angle so few pixels make no clear arrow.
    const turn = (Math.round(Math.atan2(uy, ux) / (Math.PI / 4)) * Math.PI) / 4;
    const [fx, fy] = [Math.cos(turn), Math.sin(turn)];
    const inside = (px: number, py: number, grow: number): boolean => {
      // Along the arrow from its base (-3) to its tip (+6); across it, narrowing to the tip.
      const a = px * fx + py * fy;
      const b = Math.abs(-px * fy + py * fx);
      return a >= -3 - grow && a <= 6 + grow && b <= ((6 - a) / 9) * 5 + grow;
    };
    for (let j = -9; j <= 9; j++)
      for (let i = -9; i <= 9; i++) {
        if (inside(i, j, 0)) this.fill(x + i, y + j, 1, 1, c);
        else if (inside(i, j, 1.2)) this.fill(x + i, y + j, 1, 1, UI.black);
      }
  }

  /** On some nights the sky itself is lit: slow green curtains, high up. */
  private aurora(sc: Scene, day: number, tick: number, depth: number): void {
    if (mix(day, 77) / 4294967296 > 0.45) return;
    const t = tick * 0.02;
    for (let x = 0; x < PW; x++) {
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
        const s = strength * ray * (1 - k / len) ** 0.8;
        if (s < 0.04 + 0.62 * bayer4(x, y & 3)) continue;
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

  draw(shell: Shell): Uint8Array {
    const { fb } = this;
    const sim = shell.view;
    const st = sim.state;
    const p = st.player;
    const sc = sim.scene();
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
    else fb.set(this.pic(sim.sceneKey(), sc, !!sky?.cloud).subarray(0, (PH - jy) * PW), (PIC_Y + jy) * SW + jx);
    if (this.bare) this.beyond(sim.sceneKey(), sim.room.scene, sc, dark, !!sky?.cloud);

    const outdoors = sim.room.scene.kind === 'outdoor';
    // The sun's word makes a noon of any hour, for a moment, and lets it go again.
    const noon = Math.min(1, Math.max(0, Number(sim.state.flags['sol.noon'] ?? 0) - sim.state.tick) / 15);
    this.night = outdoors ? (1 - sim.daylight()) * (1 - noon) : 0;
    // Under cloud there are no stars, no moon and no lights in the sky.
    if (outdoors && !dark && !sky?.cloud) this.nightSky(sc, shell.uiTick, Math.floor((st.tick + DAY_LENGTH * 0.12) / DAY_LENGTH), !!sky?.ring);
    if (outdoors && !dark && this.night > 0.3) this.firelight(sc, shell.uiTick);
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
          const small = spec.body === 'hare' || spec.body === 'bird' || spec.body === 'fox';
          if (!dark && lift < 10) this.groundShadow(sc, a.x, a.y, Math.round((small ? 5 : beast(spec) ? 12 : 7) * (spec.size ?? 1)));
          // A struck figure flashes a tone brighter.
          const tone = flash ? -1 : lightAt(a.x, a.y);
          // Far off in a fog or a storm, only a shape in it, or nothing; never the hero, or what is at his heel.
          const veil = key.startsWith('hero') || key === 'heel' ? 0 : this.veilAt(a.x, a.y, Math.round(a.x), Math.round(a.y), shell.uiTick, foe ? FOE_VEIL : THING_VEIL);
          // The very moment a blow lands, the one struck shows white all over.
          this.drawSprite(sc, this.sprite(key, spec, a.dir, a.act, a.frame), a.x, a.y, a.dir === 'left', tone, dark, white && !dark ? UI.white : -1, lift, veil, wild ? this.night : 0);
        },
      });
    };
    for (const a of sim.rs.actors) {
      const char = a.kind === 'npc' ? sim.content.chars[a.ref] : undefined;
      // Somebody who looks different for what has happened (no muffler, now) has a drawing for each way they look.
      const who = char ?? sim.content.enemies[a.ref];
      const now = who?.specWhen?.findIndex((w) => all(sim, w.if)) ?? -1;
      const spec = now >= 0 ? { ...who!.spec, ...who!.specWhen![now].spec } : who?.spec;
      // Whatever is still on its way in after the player has not come into view yet.
      if (!spec || (a.ai.lag ?? 0) > 0) continue;
      person(now >= 0 ? `${a.ref}+${now}` : a.ref, spec, a, a.ai.flash > 0, hostile(sim, a), a.ai.flash >= 4, a.kind === 'enemy');
      // Somebody with something to ask that has not been heard yet: a gold mark over them, that rises and falls.
      if (char && this.bare && !dark && !shell.modal && shell.askers.has(a.ref)) {
        const mx = Math.round(a.x);
        const my = Math.round(a.y) - Math.round(38 * (spec.size ?? 1)) - 7 + ((shell.uiTick >> 3) & 1) + PIC_Y;
        items.push({
          y: 996,
          draw: () => {
            for (let j = -4; j <= 4; j++) this.fill(mx - 4 + Math.abs(j), my + j, 9 - 2 * Math.abs(j), 1, UI.black);
            for (let j = -3; j <= 3; j++) this.fill(mx - 3 + Math.abs(j), my + j, 7 - 2 * Math.abs(j), 1, UI.gold);
          },
        });
      }
      // A wounded enemy shows how much fight it has left.
      const full = a.kind === 'enemy' ? a.ai.max ?? sim.content.enemies[a.ref].hp : 0;
      // A foe about to strike says so: this is the moment to guard or step aside.
      // Large and boxed, so that it reads on a phone: it shows exactly while a guard would parry.
      if (!dark && a.ai.wind > 0 && a.act !== 'dead') {
        const wx = Math.round(a.x) - 6;
        const wy = Math.max(PIC_Y + 1, Math.round(a.y) - Math.round((beast(spec) ? 22 : 38) * (spec.size ?? 1)) - 18 + PIC_Y);
        items.push({ y: 998, draw: () => (this.fill(wx - 2, wy - 2, 15, 18, UI.gold), this.fill(wx - 1, wy - 1, 13, 16, UI.black), drawText(fb, SW, wx, wy, '!', UI.gold, -1, 2)) });
      }
      if (!dark && a.act !== 'dead' && a.hp < full) {
        const top = Math.round(a.y) - Math.round((beast(spec) ? 22 : 38) * (spec.size ?? 1)) - 2;
        const left = Math.round(a.x) - 11;
        items.push({
          y: 999,
          draw: () => {
            // Big enough to read on a phone: what a blow took off it shows at once.
            this.fill(left, top + PIC_Y, 22, 5, UI.black);
            this.fill(left + 1, top + PIC_Y + 1, 20, 3, UI.grey);
            this.fill(left + 1, top + PIC_Y + 1, Math.max(1, Math.round((20 * Math.max(0, a.hp)) / full)), 3, UI.health);
          },
        });
      }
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
    // In the dark you can still just make out yourself.
    if (dark) items.push({ y: p.y, draw: () => this.drawSprite(sc, this.sprite(...this.heroLook(sim), p.dir, p.act, p.frame), p.x, p.y, p.dir === 'left', 3, false) });
    if (!dark) {
      // Ravens going round over a kill in the next place over, small against the sky that way.
      if (outdoors)
        for (const side of ravensNear(sim)) {
          if (side === 's') continue;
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
      // Whatever follows the hero rather than being carried keeps at his heel, a few steps behind.
      const heel = Object.keys(p.inv).map((id) => (p.inv[id] > 0 ? sim.content.items[id]?.follows : undefined)).find(Boolean);
      if (heel) person('heel', heel, this.heel(st.room, st.tick, p), false);
      else this.trail = null;
      // While ISKA holds, every fire in sight lies down flat on its sticks, and does not flicker.
      // In a wind they lean with it, and so does their smoke.
      const lean = sky && !stilled ? sky.wind * sky.way : 0;
      sc.flames.forEach((f, k) => items.push({ y: f.y, draw: () => this.drawFlame(sc, stilled ? { ...f, flat: 1 } : f, stilled ? this.snowT : shell.uiTick, k, lean) }));
      if (sky) sc.flames.forEach((f, k) => items.push({ y: f.y - 0.5, draw: () => this.smoke(sc, f, stilled ? this.snowT : shell.uiTick, k, lean) }));
      for (const s of sim.rs.shots) items.push({ y: s.y, draw: () => this.drawShot(sc, s, shell.uiTick, !!(s.tip && sim.content.items[s.tip]?.arrow?.burns)) });
    }
    // Whoever walks on the ground under the picture is drawn on it there with everything else, and it is then put back where it belongs.
    const under = fb.subarray((PIC_Y + PH) * SW, (PIC_Y + PH + this.low) * SW);
    under.set(this.foot.subarray(0, under.length));
    items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
    this.foot.set(under);
    // Come to a place with a name of its own: the name, large, across the top of the picture.
    const ban = shell.banner;
    if (ban && shell.uiTick < ban.until && !shell.modal) {
      const { x: vx, w: vw } = this.view;
      const scale = ban.text.length * 16 <= vw - 16 ? 2 : 1;
      const bx = vx + ((vw - ban.text.length * 8 * scale) >> 1);
      const by = PIC_Y + 8;
      if (!this.bare) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [scale, scale]]) drawText(fb, SW, bx + ox, by + oy, ban.text, UI.black, -1, scale);
      if (!this.bare) drawText(fb, SW, bx, by, ban.text, UI.gold, -1, scale);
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
    const clear = this.bare && outdoors ? fb.slice(PIC_Y * SW, (PIC_Y + PH) * SW) : null;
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
      const still = !!sim.content.calm && all(sim, sim.content.calm);
      // Where all of it hung, all of it comes down when the word that held it ends.
      const loosed = still && !!sim.room.hung;
      const wind = loosed ? 0.9 : still ? 0 : Math.min(2.4, far * 0.4);
      // In some places the snow does not fall at all: it hangs where it was, until the weather breaks.
      const hung = !still ? sim.room.hung : undefined;
      // Out in the country, once it has broken, the weather comes as rain; where the snow hung, the last of it falls.
      // That holds for the places made by hand out there too (the gate, the Hanging Tree), not only the generated country.
      const cell = at ?? sim.content.frontier?.grid[st.room] ?? null;
      if (still && cell && depthOf(sim.content, cell[0], cell[1]) > 0 && !sim.room.hung) {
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
      const { up, down } = this.extra;
      for (let y = 0; y < PH; y++)
        for (let x = 0, i = y * PW; x < PW; x++, i++) {
          const c = fb[PIC_Y * SW + i];
          if (c === clear[i]) continue;
          if (y - PH + up >= 0) this.top[(y - PH + up) * PW + x] = c;
          if (y < down) this.foot[y * PW + x] = c;
        }
    }

    this.statusLine(shell);

    // Typing line
    this.fill(0, PIC_Y + PH, SW, SH - PIC_Y - PH, UI.black);
    const cursor = !shell.modal && (shell.uiTick >> 3) & 1 ? '_' : ' ';
    // A line longer than the screen is wide shows its end, where the typing is, behind a '<'.
    const shown = shell.input.length > 37 ? '<' + shell.input.slice(-36) : '>' + shell.input;
    drawText(fb, SW, 0, PIC_Y + PH + 8, shown + cursor, UI.grey);
    this.band = -1;
    if (shell.noteText !== this.noteSeen || shell.noteUntil !== this.noteTill) [this.noteSeen, this.noteTill, this.noteFrom] = [shell.noteText, shell.noteUntil, shell.uiTick];
    // (Held upright, the page shows the note beside the picture instead, whole.)
    if (shell.uiTick < shell.noteUntil && !this.panel) {
      // A long hint takes a second line, borrowed from the foot of the picture; a longer one
      // still is shown two lines at a time, each for its share of the time the whole is shown.
      const lines = wrap(shell.noteText, 40);
      const pages: string[][] = [];
      for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2));
      const share = (shell.uiTick - this.noteFrom) / Math.max(1, shell.noteUntil - this.noteFrom);
      const total = lines.join('').length;
      let at = share * total;
      const note = pages.find((pg) => (at -= pg.join('').length) < 0) ?? pages[pages.length - 1] ?? [];
      if (note.length > 1) this.fill(0, PIC_Y + PH - 9, SW, 9, UI.black), (this.band = PIC_Y + PH - 9);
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
    // Whatever is lending its help just now, and whatever the cold has done, at the right-hand end.
    const boons = this.boons(sim).join(' ');
    if (boons) drawText(fb, SW, SW - boons.length * 8, PIC_Y + PH + 16, boons, UI.gold);
    // The words are what can be typed, so they are never crowded off the line: what is in the
    // hands is shortened to the weapon alone, or left out, before a word is.
    const room = 40 - (boons ? boons.length + 1 : 0);
    const weapon = p.weapon ? `[${sim.content.items[p.weapon]?.name ?? p.weapon}]` : '';
    // Crowded, each thing in hand by its last word ("[sword+shield]"), so that a shield is never left out for want of room.
    const short = held.length > 1 ? `[${held.map((n) => n.split(' ').pop()).join('+')}]` : '';
    const line = [hands, short, weapon, ''].map((h) => [h, ...words].filter(Boolean).join('  ')).find((l) => l.length <= room) ?? words.join(' ');
    drawText(fb, SW, 0, PIC_Y + PH + 16, line.slice(0, room), UI.dim);

    // Something that takes a whole fight to bring down gets its name and its health across the top.
    const boss = dark ? undefined : sim.rs.actors.find((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.ai === 'boss');
    if (boss && !this.bare) {
      const name = sim.content.enemies[boss.ref].name;
      const w = Math.min(160, this.view.w - 16);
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

