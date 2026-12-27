// Points sprinkled over the same repeating tile as the clouds.

import { hash, random } from './random.js';
import { TILE } from './clouds.js';

const CELL = 7;
const COUNT = Math.floor(TILE / CELL);

/**
 * { at, chance, rank }[], in screen units: one in every cell. Those with a `chance` below
 * the wanted amount exist. `rank`, 0 to 1, is the order they come out in as the hour changes.
 */
export function sprinkle({ seed }) {
  const found = [];
  for (let i = 0; i < COUNT; i++) {
    for (let j = 0; j < COUNT; j++) {
      const r = random(Math.floor(hash(seed, i, j) * 2 ** 32));
      const chance = r();
      const at = [(i + r()) * TILE / COUNT - TILE / 2, (j + r()) * TILE / COUNT - TILE / 2];
      found.push({ at, chance, rank: r() });
    }
  }
  return found;
}
