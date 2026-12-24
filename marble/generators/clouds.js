// Stepped cloud silhouettes on the integer screen lattice.

import { fillLattice } from '../engine/geometry.js';
import { hash, random } from './random.js';

const smooth = t => t * t * (3 - 2 * t);

function noise(seed, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(
    mix(hash(seed, x0, y0), hash(seed, x0 + 1, y0), fx),
    mix(hash(seed, x0, y0 + 1), hash(seed, x0 + 1, y0 + 1), fx), fy);
}

/** Triangles for one puff: a lumpy ellipse. `at` and `size` are in screen units. */
export function puff({ at: [cx, cy], size: [w, h], seed }) {
  const grain = Math.max(2.5, Math.min(w, h) / 3);
  const inside = (x, y) => {
    const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2);
    const lump = noise(seed, x / grain + 40, y / grain + 40) - 0.5;
    return Math.hypot(dx, dy) + lump * 0.75 < 0.95;
  };
  const box = [cx - w * 0.75, cy - h * 0.75, cx + w * 0.75, cy + h * 0.75];
  return fillLattice(inside, [...box.slice(0, 2).map(Math.floor), ...box.slice(2).map(Math.ceil)]);
}

/** Side of the square of sky that repeats forever, in screen units. */
export const TILE = 600;
const CELL = 60;

/** Clouds sprinkled over one tile, at most one per cell, avoiding the `clear` box. */
export function scatter({ seed, clear: [x0, y0, x1, y1], density = 0.55 }) {
  const clouds = [];
  const half = TILE / CELL / 2;
  for (let i = -half; i < half; i++) {
    for (let j = -half; j < half; j++) {
      const r = random(Math.floor(hash(seed, i, j) * 2 ** 32));
      const at = [Math.round((i + r()) * CELL), Math.round((j + r()) * CELL)];
      const pale = r() < 0.5;
      const w = pale ? 18 + r() * 14 : 8 + r() * 6;
      const size = [w, w * (0.55 + r() * 0.3)];
      const [mx, my] = [size[0] * 0.8, size[1] * 0.8];
      const blocked = at[0] > x0 - mx && at[0] < x1 + mx && at[1] > y0 - my && at[1] < y1 + my;
      const cloud = { at, size, dark: !pale, opacity: 0.6 + r() * 0.4, seed: Math.floor(r() * 1e6) };
      if (r() < density && !blocked) clouds.push(cloud);
    }
  }
  return clouds;
}
