// Whose face goes with which words is worked out by a part of the game that comes after the words
// (src/game/faces.ts, faces.ts). The rest of the engine asks for it here, and does without until it has come.

import type { Faces } from './types';

let faces: Faces | undefined;

export const setFaces = (f: Faces | undefined): void => void (faces = f);
export const facesHere = (): Faces | undefined => faces;
