// Stepped cloud silhouettes on the integer screen lattice.

import { fillLattice } from '../engine/geometry.js';

const CRUMBS = 0.15; // How often a puff has a tiny one floating beside it.
const TRIES = 4;     // Redraws allowed to avoid a long straight edge; the best one stays.

const between = (low, high) => low + Math.random() * (high - low);
const smooth = t => t * t * (3 - 2 * t);

/** Smooth random hills between -0.5 and 0.5, about one unit wide. */
function noise() {
  const size = 16;
  const heights = Array.from({ length: size * size }, () => Math.random() - 0.5);
  const height = (x, y) => heights[(y & (size - 1)) * size + (x & (size - 1))];
  const mix = (a, b, t) => a + (b - a) * t;
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = smooth(x - x0), fy = smooth(y - y0);
    return mix(
      mix(height(x0, y0), height(x0 + 1, y0), fx),
      mix(height(x0, y0 + 1), height(x0 + 1, y0 + 1), fx), fy);
  };
}

// Lattice points are kept in sets, each as one number.
const ROW = 10000;
const key = (x, y) => y * ROW + x;
const NEAR = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => key(dx, dy)));
// A square 3 units wide without its corners.
const BRUSH = [0, 1, 2, 3].flatMap(y => [0, 1, 2, 3].map(x => [x, y]))
  .filter(([x, y]) => x % 3 || y % 3).map(p => key(...p));
const around = (x, y, dx, dy) =>
  [Math.floor(x - dx), Math.floor(y - dy), Math.ceil(x + dx), Math.ceil(y + dy)];

/**
 * The points of a shape painted with the round brush: whatever is too thin for it
 * disappears, and with it spikes, square corners and spots where two parts barely touch.
 */
function brushed(inside, [x0, y0, x1, y1]) {
  const raw = new Set(), painted = new Set();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) raw.add(key(x, y));
  for (const point of raw) {
    if (BRUSH.every(step => raw.has(point + step))) BRUSH.forEach(step => painted.add(point + step));
  }
  return painted;
}

// The eight kinds of edge: the step along it, and the neighbours that are missing beside it.
const EDGES = [[1, ROW], [ROW, 1], [ROW + 1, 1, -ROW], [ROW - 1, 1, ROW]]
  .flatMap(([along, ...missing]) => [[along, missing], [along, missing.map(step => -step)]]);

/** Length of the longest straight edge. */
function longestEdge(points) {
  let longest = 0;
  for (const [along, missing] of EDGES) {
    const edge = point => points.has(point) && !missing.some(step => points.has(point + step));
    for (const point of points) {
      if (!edge(point) || edge(point - along)) continue; // Measure from where it starts.
      let length = 1;
      while (edge(point + along * length)) length++;
      longest = Math.max(longest, length);
    }
  }
  return longest;
}

/** Triangles for one puff: a lumpy ellipse, never the same twice. In screen units. */
export function puff([cx, cy], [w, h]) {
  const grain = Math.max(2.5, Math.min(w, h) / 3);
  let body, shortest = Infinity;
  for (let tries = 0; tries < TRIES && shortest > Math.max(4, w / 5); tries++) {
    const lump = noise();
    const points = brushed((x, y) => {
      const distance = Math.hypot((x - cx) / (w / 2), (y - cy) / (h / 2));
      return distance < 1.4 && distance + lump(x / grain, y / grain) * 0.75 < 0.95;
    }, around(cx, cy, w * 0.7, h * 0.7));
    const edge = longestEdge(points);
    if (points.size && edge < shortest) [body, shortest] = [points, edge];
  }
  if (Math.random() < CRUMBS) crumb(body, cx, cy).forEach(point => body.add(point));
  return fillLattice((x, y) => body.has(key(x, y)), around(cx, cy, w * 0.7 + 12, h * 0.7 + 12));
}

/** A tiny puff, moved outwards in a random direction until it is clear of the body. */
function crumb(body, cx, cy) {
  const angle = between(0, 2 * Math.PI), w = between(4.7, 7), h = between(4.7, 5.5);
  for (let distance = 0; ; distance++) {
    const x0 = cx + Math.cos(angle) * distance, y0 = cy + Math.sin(angle) * distance;
    const points = brushed((x, y) => Math.hypot((x - x0) / w, (y - y0) / h) < 0.5, around(x0, y0, w, h));
    if (points.size && ![...points].some(point => NEAR.some(step => body.has(point + step)))) return points;
  }
}

/** Side of the square of sky that repeats forever, in screen units. */
export const TILE = 600;
const CELL = 50;
const DENSITY = 0.75;

/** A new sky over one tile, at most one cloud per cell: { at, size, shade }[]. */
export function scatter() {
  const clouds = [];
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
