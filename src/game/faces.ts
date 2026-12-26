// The faces of people, seen as they speak. The page fetches them after the words (src/parts.ts), which do
// without them until they have come, and gives them to the game they are part of.

import { facesOf } from '../engine/faces';
import { setFaces } from '../engine/looks';
import { FOE, faces } from './data/faces';

export function show(): void {
  setFaces(facesOf(faces, FOE));
}
