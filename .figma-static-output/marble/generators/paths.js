// Pebble paths and the flowers beside them: an authored line, seeded placement.
// These are deliberately looser than the architecture: they snap to 1/16.

import { random } from './random.js';

const snap = v => Math.round(v * 16) / 16;
const between = (r, lo, hi) => lo + (hi - lo) * r();
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** Position `along` the line and `aside` from it. */
function walker(line) {
  const legs = line.slice(1).map((b, i) => {
    const a = line[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { a, dx: (b[0] - a[0]) / length, dy: (b[1] - a[1]) / length, length };
  });
  return {
    length: legs.reduce((sum, leg) => sum + leg.length, 0),
    at(along, aside) {
      let leg = legs[0];
      for (leg of legs) { if (along <= leg.length) break; along -= leg.length; }
      return [snap(leg.a[0] + leg.dx * along - leg.dy * aside), snap(leg.a[1] + leg.dy * along + leg.dx * aside)];
    },
  };
}

const gapBetween = (a, b) =>
  Math.max(Math.abs(a.at[0] - b.at[0]), Math.abs(a.at[1] - b.at[1])) - (a.width + b.width) / 2;
const clears = (item, others, gap) => others.every(other => gapBetween(item, other) >= gap);

/** Big stones along the line, swaying from side to side, with pebbles beside them. */
export function pebbles({ line, seed, margin = 0.5 }) {
  const r = random(seed);
  const path = walker(line);
  const stones = [];
  let along = margin, side = r() < 0.5 ? 1 : -1, last = 0;
  while (true) {
    const width = pick(r, [0.625, 1, 1.25, 1.625].filter(w => w !== last));
    if (along + width > path.length - margin / 2) break;
    stones.push({ at: path.at(along + width / 2, side * between(r, 0, 0.55)), width });
    along += width + between(r, 0.15, 0.35);
    side = r() < 0.7 ? -side : side;
    last = width;
  }
  for (let tries = 0, wanted = stones.length * 1.4; tries < 200 && wanted > 0; tries++) {
    const width = pick(r, [0.375, 0.375, 0.625]);
    const aside = between(r, 0.8, 1.3) * (r() < 0.5 ? 1 : -1);
    const pebble = { at: path.at(between(r, margin, path.length - margin), aside), width };
    if (clears(pebble, stones, 0.125)) { stones.push(pebble); wanted--; }
  }
  return stones;
}

/** Flowers scattered in a band on both sides of the line, keeping their distance. */
export function flowers({ line, seed, count = 5, band = [1.9, 3], margin = 2 }) {
  const r = random(seed);
  const path = walker(line);
  const result = [];
  for (let tries = 0; tries < 300 && result.length < count; tries++) {
    const flower = {
      at: path.at(between(r, margin, path.length - margin), between(r, ...band) * (r() < 0.5 ? 1 : -1)),
      width: pick(r, [0.625, 0.75, 0.75, 1]),
    };
    if (clears(flower, result, 1.5)) result.push(flower);
  }
  return result;
}
