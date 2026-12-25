// Stars sprinkled over the same repeating tile as the clouds.

import { hash, random } from './random.js';
import { TILE } from './clouds.js';

const CELL = 7;
const COUNT = Math.floor(TILE / CELL);

/**
 * { at, width, rank }[], in screen units. Stars come out in order of rank, 0 to 1,
 * the large ones first.
 */
export function stars({ seed, density = 0.9 }) {
  const found = [];
  for (let i = 0; i < COUNT; i++) {
    for (let j = 0; j < COUNT; j++) {
      const r = random(Math.floor(hash(seed, i, j) * 2 ** 32));
      if (r() > density) continue;
      const at = [(i + r()) * TILE / COUNT - TILE / 2, (j + r()) * TILE / COUNT - TILE / 2];
      const rank = r();
      found.push({ at, rank, width: rank < 0.06 ? 0.5 : rank < 0.3 ? 0.3125 : 0.1875 });
    }
  }
  return found;
}
