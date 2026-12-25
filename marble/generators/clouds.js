// Stepped cloud silhouettes on the integer screen lattice.

import { fillLattice } from '../engine/geometry.js';
import { hash } from './random.js';

const smooth = t => t * t * (3 - 2 * t);

function noise(seed, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = smooth(x - x0), fy = smooth(y - y0);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(
    mix(hash(seed, x0, y0), hash(seed, x0 + 1, y0), fx),
    mix(hash(seed, x0, y0 + 1), hash(seed, x0 + 1, y0 + 1), fx), fy);
}

/** Triangles for one puff: a lumpy ellipse, never the same twice. In screen units. */
export function puff([cx, cy], [w, h]) {
  const seed = Math.random() * 2 ** 32;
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
const CELL = 50;
const DENSITY = 0.75;

/** A new sky over one tile, at most one cloud per cell: { at, size, shade }[]. */
export function scatter() {
  const clouds = [];
  const between = (low, high) => low + Math.random() * (high - low);
  for (let x = -TILE / 2; x < TILE / 2; x += CELL) {
    for (let y = -TILE / 2; y < TILE / 2; y += CELL) {
      if (Math.random() > DENSITY) continue;
      const shade = Math.random() < 0.5;
      const width = shade ? between(8, 14) : between(18, 32);
      clouds.push({
        at: [Math.round(x + between(0, CELL)), Math.round(y + between(0, CELL))],
        size: [width, width * between(0.55, 0.85)],
        shade,
      });
    }
  }
  return clouds;
}
