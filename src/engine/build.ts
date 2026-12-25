// Turns a room's SceneDef (plain data) into picture buffers.

import { LAYERS } from './layers';
import { PROPS } from './props';
import './scenery';
import './still';
import './indoors';
import './under';
import './passes';
import './deep';
import './steads';
import './vista';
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

/** `extra` is whatever conditional props and lights are active right now. */
export function buildScene(def: SceneDef, extra: { props?: PropDef[]; lights?: LightDef[]; layers?: LayerDef[] }[] = []): Scene {
  const sc = new Scene();
  sc.walkTop = def.walkTop;
  sc.grounds = def.grounds ?? [];
  for (const l of [...def.layers, ...extra.flatMap((e) => e.layers ?? [])]) LAYERS[l.t]?.(sc, l, def);
  // Back to front, so nearer props overlap farther ones.
  const props = [...def.props, ...extra.flatMap((e) => e.props ?? [])].sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y));
  for (const p of props) PROPS[p.t]?.shadow?.(sc, p, def);
  for (const p of props) PROPS[p.t]?.draw(sc, p, def);
  const lights = [...(def.lights ?? []), ...extra.flatMap((e) => e.lights ?? [])];
  if (lights.length || def.ambient !== undefined) lightPass(sc, lights, def.ambient ?? 0.3);
  return sc;
}
