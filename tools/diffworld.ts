import '../tests/whole';
import { content } from '../src/game/content';
import { kindAt, nameAt, wildId, isPass, bandOf, lair, homes, sights, placeAt } from '../src/engine/frontier';
import { greatsNear } from '../src/engine/greats';
import { siteAt } from '../src/engine/outposts';
import { huntAt, shelterAt } from '../src/engine/jobs';
const o: any = { kind: {}, band: {}, pass: [], great: {}, post: [], hunt: {}, shelter: [] };
for (let y = -10; y <= 28; y++) for (let x = -28; x <= 28; x++) { const k = `${x},${y}`; o.kind[k] = kindAt(content, x, y); o.band[k] = bandOf(content, x, y); const h = huntAt(content, x, y); if (h) o.hunt[h.hunt.id] = h.hunt.kind; if (shelterAt(content, x, y)) o.shelter.push(k); if (isPass(content, x, y)) o.pass.push(k); if (siteAt(content, x, y)) o.post.push(k); }
for (const g of greatsNear(content, 0, 0, 28)) o.great[`${g.X},${g.Y}`] = g.id;
o.homes = homes(content); o.sights = [...sights(content)].map(([id, s]) => id + s.name); o.lairs = (content.frontier!.haunts ?? []).map((h) => lair(content, h.kind));
console.log(JSON.stringify(o));
