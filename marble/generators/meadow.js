// Grass that grows out of a fountain, one triangle at a time.
//
// It lives on the integer lattice of screen space. Every cell of it consists of two triangles
// with angles of 45, 90 and 45 degrees, split along either diagonal. Any line on the edge of
// the grass can push a point outwards, which makes one such triangle: a horizontal or vertical
// line moves one of its ends and fills half of the next cell, a diagonal one moves its middle
// and fills the rest of its own.
//
// When a lattice point is reached follows from the same uneven distance that decides where the
// grass ends. So at every moment it looks like a smaller finished meadow, without spikes or holes.

import { contains, distance, toScreen, toWorld } from '../engine/geometry.js';
import { hash } from './random.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // The cell beyond corners i and i + 1.
const AROUND = [...SIDES, [-1, -1], [1, -1], [1, 1], [-1, 1]];
const corners = ([x, y]) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
/** Half `k` of a cell has its right angle in corner k. The other half is k + 2. */
const half = (cell, k) => [3, 0, 1].map(i => corners(cell)[(k + i) % 4]);
const same = (p, q) => p[0] === q[0] && p[1] === q[1];

/** Smooth noise from 0 to 1, with bumps about `size` wide. */
function noise(seed, x, y, size) {
  const [i, j] = [Math.floor(x / size), Math.floor(y / size)];
  const [u, v] = [x / size - i, y / size - j].map(t => t * t * (3 - 2 * t));
  const at = (di, dj) => hash(seed, i + di, j + dj);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/**
 * shapes   outlines to grow out of; what they cover is not part of the result
 * reach    [least, most] distance it gets, in screen units, `bumps`, the width of its unevenness,
 *          and `melt`, how much parts of a fountain help each other
 * allowed  whether it may touch a world point
 * time     { triangle, pace }: seconds one takes, and screen units per second that the edge moves
 *
 * Returns world coordinates and seconds:
 *   triangles  { points: [p, q, tip], from, start }: `tip` moves there from `from`, a point of the line p q
 *   surrounded { at, start }[]: lattice points with grass all around, and since when
 */
export function meadow({ shapes, seed, reach: [least, most], bumps, melt, allowed, time }) {
  // How far it will get, and when: decided beforehand, so that it always looks well.
  const known = new Map();
  const plan = point => {
    const key = `${point}`;
    if (!known.has(key)) {
      const p = toWorld(point), bump = (most - least) * noise(seed, ...point, bumps);
      // Distances to all shapes, melted together: between two basins the grass gets further.
      const each = shapes.map(shape => (contains(shape, p) ? 0 : distance(p, shape)));
      const away = -melt * Math.log(each.reduce((sum, d) => sum + Math.exp(-d * Math.SQRT2 / melt), 0));
      const covered = Math.min(...each) < 1e-6, far = away - bump;
      // Some sides are a little earlier than others, and neighbours are never quite in line.
      const early = noise(seed + 1, ...point, bumps * 3) + hash(seed + 2, ...point) * 0.5;
      const due = covered ? -Infinity : (far - early) / time.pace;
      known.set(key, { point, inside: far <= least && allowed(p), covered, due });
    }
    return known.get(key);
  };
  const beside = ({ point: [x, y] }, steps) => steps.map(([dx, dy]) => plan([x + dx, y + dy]));

  // Every point that it could get to.
  const extent = shapes.flat().map(toScreen);
  const margin = most + melt * Math.log(shapes.length) + 1;
  const [[x0, x1], [y0, y1]] = [0, 1].map(axis => {
    const values = extent.map(p => p[axis]);
    return [Math.floor(Math.min(...values) - margin), Math.ceil(Math.max(...values) + margin)];
  });
  const all = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) all.push(plan([x, y]));

  // No needles: a point that would be the tip of a single triangle.
  const needle = spot => spot.inside && !spot.covered && beside(spot, AROUND).filter(({ inside }) => inside).length < 3;
  for (let found = all.filter(needle); found.length; found = all.filter(needle)) {
    found.forEach(spot => { spot.inside = false; });
  }

  // No holes in the end: what cannot be reached from outside is grass too.
  const outside = new Set([all[0]]);
  for (const spot of outside) {
    for (const next of beside(spot, SIDES)) {
      const [x, y] = next.point;
      if (!next.inside && x >= x0 && x <= x1 && y >= y0 && y <= y1) outside.add(next);
    }
  }
  all.forEach(spot => { spot.inside = !outside.has(spot); });

  // Nor on the way: working inwards from the edge, whatever lies behind a point is due before it.
  const open = all.filter(spot => spot.inside && beside(spot, SIDES).some(({ inside }) => !inside));
  open.forEach(spot => { spot.seen = true; });
  while (open.length) {
    const last = open.reduce((best, { due }, i) => (due > open[best].due ? i : best), 0);
    const [spot] = open.splice(last, 1);
    for (const next of beside(spot, SIDES)) {
      if (!next.inside || next.seen) continue;
      next.seen = true;
      next.due = Math.min(next.due, spot.due - 1e-4);
      open.push(next);
    }
  }

  // Neighbours take turns: a point waits until those before it have settled. Otherwise
  // the edge would be full of half-grown triangles, which looks jagged.
  const ready = spot => {
    spot.ready ??= Math.max(spot.due, ...beside(spot, AROUND)
      .filter(next => next.inside && next.due < spot.due)
      .map(next => ready(next) + time.triangle));
    return spot.ready;
  };

  const grown = new Map();   // Halves of each cell.
  const around = new Map();  // Degrees of grass around each lattice point, and since when.
  const reached = new Map(); // Where the tip came from that reached each lattice point.
  const edge = [];           // Lines that will grow: { start, cell, line, since }.
  const triangles = [];

  const add = (cell, k, done) => {
    grown.set(`${cell}`, [...grown.get(`${cell}`) ?? [], k]);
    half(cell, k).forEach((point, i) => {
      const spot = around.get(`${point}`) ?? { point, angle: 0, start: -Infinity };
      spot.angle += i === 1 ? 90 : 45;
      spot.start = Math.max(spot.start, done);
      around.set(`${point}`, spot);
    });
    const [before, corner, after] = half(cell, k);
    const beyond = side => cell.map((n, axis) => n + SIDES[side][axis]);
    for (const [next, line] of [
      [beyond((k + 3) % 4), [before, corner]], [beyond(k), [corner, after]], [cell, [before, after]],
    ]) {
      edge.push({ start: done, cell: next, line, since: done });
    }
  };

  // Seed growth under the fountain. Also draw these halves when growth starts:
  // a lattice triangle can bridge a gap between rims even when its sample points are covered.
  for (let x = x0; x < x1; x++) {
    for (let y = y0; y < y1; y++) {
      const hidden = [0, 1, 2, 3].filter(k => {
        const middle = toWorld([0, 1].map(axis => half([x, y], k).reduce((sum, p) => sum + p[axis], 0) / 3));
        return half([x, y], k).every(p => plan(p).covered) && shapes.some(shape => contains(shape, middle));
      });
      const whole = hidden.find(k => hidden.includes((k + 2) % 4));
      for (const k of whole === undefined ? hidden.slice(0, 1) : [whole, (whole + 2) % 4]) {
        const [a, tip, b] = half([x, y], k);
        const from = a.map((n, axis) => (n + b[axis]) / 2);
        triangles.push({ points: [a, b, tip].map(toWorld), from: toWorld(from), start: -Infinity });
        add([x, y], k, -Infinity);
      }
    }
  }

  while (edge.length) {
    const next = edge.reduce((best, { start }, i) => (start < edge[best].start ? i : best), 0);
    const [{ start, cell, line, since }] = edge.splice(next, 1);
    const taken = grown.get(`${cell}`) ?? [];
    // The halves this line could fill, the one due first in front.
    const [first] = [0, 1, 2, 3].filter(k => {
      const points = half(cell, k);
      return (!taken.length || (taken.length === 1 && k === (taken[0] + 2) % 4)) &&
        points.every(p => plan(p).inside) && line.every(p => points.some(q => same(p, q)));
    }).map(k => {
      const points = half(cell, k), tip = points.find(p => !line.some(q => same(p, q)));
      const diagonal = same(tip, points[1]);
      // Diagonal lines a hair later: their tip then joins one that already moves to the same point.
      return { k, points, tip, diagonal, start: Math.max(since, ready(plan(tip))) + diagonal * 1e-6 };
    }).sort((a, b) => a.start - b.start);
    if (!first) continue;
    if (first.start > start) { // Not yet; by then things may have changed.
      edge.push({ start: first.start, cell, line, since });
      continue;
    }
    const { k, points, tip, diagonal } = first;
    const partner = reached.get(`${tip}`);
    const middle = [0, 1].map(axis => (line[0][axis] + line[1][axis]) / 2);
    const from = diagonal ? line.find(p => partner && same(p, partner)) ?? middle : points[1];
    if (!partner) reached.set(`${tip}`, from);
    triangles.push({ points: [...line, tip].map(toWorld), from: toWorld(from), start });
    add(cell, k, start + time.triangle);
  }

  // The first one starts at 0, together with those in notches of the fountain, which wait for nothing.
  const offset = triangles.reduce((least, { start }) => (Number.isFinite(start) ? Math.min(least, start) : least), Infinity);
  for (const triangle of triangles) triangle.start = Math.max(triangle.start - offset, 0);
  const surrounded = [...around.values()].filter(({ angle }) => angle === 360)
    .map(({ point, start }) => ({ at: toWorld(point), start: Math.max(start - offset, 0) }));
  return { triangles, surrounded };
}
