// Turns a room's SceneDef (plain data) into picture buffers.

import { LAYERS } from './layers';
import { PROPS } from './props';
import './scenery';
import './still';
import './indoors';
import './ways';
import './passes';
import './steads';
import './vista';
import './farland';
import './greatart';
import { Scene, lightPass } from './scene';
import type { LayerDef, LightDef, PropDef, SceneDef } from './types';

/** Layers that only paint: they have no say in where can be walked. */
const PAINT = new Set(['sky', 'whiteout', 'mountains', 'treeline', 'snow', 'path', 'tufts', 'prints', 'ice', 'land', 'ground', 'stream']);

/**
 * Just the ground of a scene, to find out where can be walked: the same `ctl` and `walkTop` as
 * `buildScene` gives, with nothing painted, which takes a small part of the time.
 */
export function buildGround(def: SceneDef): Scene {
  const sc = new Scene(true);
  sc.walkTop = def.walkTop;
  sc.grounds = def.grounds ?? [];
  for (const l of def.layers) if (!PAINT.has(l.t)) LAYERS[l.t]?.(sc, l, def);
  for (const p of [...def.props].sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y))) PROPS[p.t]?.draw(sc, p, def);
  return sc;
}

/** Whatever conditional props and lights are active right now. */
type Extra = { props?: PropDef[]; lights?: LightDef[]; layers?: LayerDef[] }[];
/** The whole of a picture at once. */
export function buildScene(def: SceneDef, extra: Extra = []): Scene {
  const work = building(def, extra);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
/** The same, a layer or a prop at a time, for whoever has something else to do in between. */
export function* building(def: SceneDef, extra: Extra = []): Generator<void, Scene> {
  const sc = new Scene();
  sc.walkTop = def.walkTop;
  sc.grounds = def.grounds ?? [];
  for (const l of [...def.layers, ...extra.flatMap((e) => e.layers ?? [])]) {
    const more = LAYERS[l.t]?.(sc, l, def);
    if (more) yield* more;
    yield;
  }
  // Back to front, so nearer props overlap farther ones.
  const props = [...def.props, ...extra.flatMap((e) => e.props ?? [])].sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y));
  for (const p of props) PROPS[p.t]?.shadow?.(sc, p, def);
  yield;
  for (const p of props) PROPS[p.t]?.draw(sc, p, def), yield;
  const lights = [...(def.lights ?? []), ...extra.flatMap((e) => e.lights ?? [])];
  if (lights.length || def.ambient !== undefined) lightPass(sc, lights, def.ambient ?? 0.3);
  return sc;
}
