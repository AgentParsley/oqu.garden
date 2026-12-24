// The vocabulary of the world: each entry turns one kind of map data into
// geometry. `at` and `z` place a feature relative to its parent.
//
//   build(scene, feature, origin)   origin: { at: [x, y], z, id }

import {
  area, contains, frame, inset, square, stroke, translate, triangulate, wound,
} from './geometry.js';
import { heights, palette, sizes } from './style.js';
import { puff, scatter } from '../generators/clouds.js';
import { flowers, pebbles } from '../generators/paths.js';

const list = value => value ?? [];

/** A flat-topped block. */
function block(scene, points, z, color = 'marble') {
  scene.surface('solid', triangulate(points), z, color);
  scene.outline(points, z);
}

/** Mixes a cloud colour towards the ocean, so overlapping puffs stay flat. */
function fade(color, opacity) {
  const parts = c => [1, 3, 5].map(i => parseInt(palette[c].slice(i, i + 2), 16));
  const ocean = parts('ocean');
  return '#' + parts(color).map((v, i) =>
    Math.round(ocean[i] + (v - ocean[i]) * opacity).toString(16).padStart(2, '0')).join('');
}

/**
 * The engraved line inside an island's edge. Corners marked 'knot' get a little
 * diamond held by a stepped line; 'eye' adds a dot in the diamond.
 */
function border(scene, corners, z) {
  const outline = corners.map(([x, y]) => [x, y]);
  const forward = area(outline) > 0;
  const path = [];
  const engrave = points =>
    scene.surface('ground', stroke(points, sizes.engraving), z, 'engraving');
  const line = forward ? inset(outline, sizes.borderInset) : inset(outline, sizes.borderInset).reverse();

  corners.forEach(([x, y, mark], i) => {
    if (!mark) { path.push(line[i]); return; }
    const toward = p => [Math.sign(p[0] - x), Math.sign(p[1] - y)];
    const a = toward(corners[(i - 1 + corners.length) % corners.length]);
    const b = toward(corners[(i + 1) % corners.length]);
    const local = (u, v) => [x + a[0] * u + b[0] * v, y + a[1] * u + b[1] * v];
    path.push(local(3, 1), local(3, 2), local(2, 2), local(2, 3), local(1, 3));
    engrave([local(1, 1), local(2, 1), local(2, 2), local(1, 2)]);
    if (mark === 'eye') scene.surface('ground', triangulate(square(local(1.5, 1.5), 0.375)), z, 'engraving');
  });
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  engrave(path.filter((p, i) => !same(p, path.at(i - 1))));
}

const builders = {
  /** Slab of marble. outline: [x, y, mark?][]; border: false to leave it plain. */
  island(scene, f, { at, z }) {
    const corners = f.outline.map(([x, y, mark]) => [x + at[0], y + at[1], mark]);
    const top = z + (f.height ?? heights.island);
    scene.surface('ground', triangulate(corners.map(([x, y]) => [x, y])), top, 'marble');
    scene.outline(corners, top);
    if (f.border !== false) border(scene, corners, top);
    return top;
  },

  /** Marks on the ground: closed `loops` of thin line, filled shapes, `dots` [x, y, size?]. */
  engraving(scene, f, { at, z }) {
    const mark = triangles => scene.surface('ground', triangles, z, 'engraving');
    list(f.loops).forEach(points => mark(stroke(translate(points, at), sizes.engraving)));
    list(f.fills).forEach(points => mark(triangulate(translate(points, at))));
    list(f.dots).forEach(([x, y, size = sizes.stud]) =>
      mark(triangulate(translate(square([x, y], size), at))));
  },

  /** Flat meadow. outline follows the screen lattice, so edges run in 8 directions. */
  grass(scene, f, { at, z }) {
    scene.surface('ground', triangulate(translate(f.outline, at)), z, 'grass');
  },

  /**
   * A walled pool. Shape: `size` (square) or `outline`.
   *   height  top of the wall          level  surface inside
   *   fill    'water' | 'grass'        tabs   low buttresses, [x, y, width?][]
   *   pads    dry squares inside, [x, y][], level with the wall
   *   sunk    opens a dry hole in the pool this basin stands in
   */
  basin(scene, f, { at, z }) {
    const outer = wound(translate(f.outline ?? square([0, 0], f.size), at));
    const inner = inset(outer, sizes.rim);
    const top = z + (f.height ?? heights.low);
    const level = f.level ?? 0;
    const floor = triangulate(inner);

    list(f.tabs).forEach(([x, y, width = sizes.tab]) =>
      block(scene, translate(square([x, y], width), at), z + heights.low));
    if (f.sunk) scene.surface('dig', floor, z, 'water');
    scene.surface(f.sunk ? 'solid' : 'pool', floor, z + level, f.fill ?? 'water');
    scene.surface('solid', frame(outer, sizes.rim), top, 'marble');
    scene.outline(outer, top);
    scene.outline(inner, top);
    list(f.pads).forEach(p => block(scene, translate(square(p, f.padSize ?? 1), at), top));
  },

  /** Loose marble squares in the ocean: [x, y, width][]. Wide ones are engraved. */
  fragments(scene, f, { at, z }) {
    const top = z + (f.height ?? heights.fragment);
    for (const [x, y, width] of f.items) {
      const shape = translate(square([x, y], width), at);
      block(scene, shape, top);
      if (width >= 1.9) scene.surface('solid', stroke(inset(shape, 0.5), sizes.engraving), top, 'engraving');
    }
  },

  /** Stepping stones along a line. */
  pebbles(scene, f, { at, z }) {
    for (const stone of pebbles(f)) block(scene, translate(square(stone.at, stone.width), at), z + heights.stone);
  },

  flowers(scene, f, { at, z }) {
    const top = z + heights.flower;
    for (const { at: p, width } of flowers(f)) {
      block(scene, translate(square(p, width), at), top, 'petal');
      scene.surface('solid', triangulate(translate(square(p, 0.3), at)), top, 'pollen');
    }
  },

  /** Reflection of a cloud. Position and size are in screen units. */
  cloud(scene, f) {
    if (f.dark) {
      scene.surface('clouds', puff(f), 0, 'deep');
      return;
    }
    const { at: [x, y], size: [w, h], seed, opacity = 1 } = f;
    scene.surface('clouds', puff(f), 0, fade('cloudShade', opacity));
    // The lit part sits towards the light, on the left.
    const lit = f.lit ?? { at: [x - w * 0.13, y - h * 0.03], size: [w * 0.75, h * 0.65], seed: seed + 1 };
    scene.surface('clouds', puff(lit), 0, fade('cloudLight', opacity));
  },

  clouds(scene, f) {
    scatter(f).forEach(cloud => builders.cloud(scene, cloud));
  },
};

/**
 * Dots on every crossing of a coarse grid, wherever a whole one fits: entirely on
 * the grass and clear of every structure.
 */
function studs(scene, outline, z) {
  const step = sizes.studSpacing;
  const range = axis => {
    const values = outline.map(p => p[axis]);
    const first = Math.ceil(Math.min(...values) / step), last = Math.floor(Math.max(...values) / step);
    return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
  };
  for (const x of range(0)) {
    for (const y of range(1)) {
      const dot = square([x, y], sizes.stud);
      const margin = square([x, y], sizes.stud * 2); // Touching looks like covering.
      if (dot.every(corner => contains(outline, corner)) && !scene.covers(margin)) {
        scene.surface('ground', triangulate(dot), z, 'grassMark');
      }
    }
  }
}

/** Builds the whole world. Grass gets its dots last, once every structure is known. */
export function buildWorld(scene, features) {
  const meadows = [];
  features.forEach(feature => build(scene, feature, { at: [0, 0], z: 0, id: '' }, meadows));
  for (const { id, outline, z } of meadows) scene.node(`${id}/studs`, () => studs(scene, outline, z));
}

/** Builds a feature and its children. Children stand on top of an island. */
function build(scene, feature, origin, meadows) {
  const builder = builders[feature.type];
  if (!builder) throw new Error(`Unknown feature type "${feature.type}"`);
  const [x, y] = feature.at ?? [0, 0];
  const here = {
    // Clouds place themselves in screen units.
    at: feature.type === 'cloud' ? [0, 0] : [origin.at[0] + x, origin.at[1] + y],
    z: origin.z + (feature.z ?? 0),
    id: [origin.id, feature.id ?? feature.type].filter(Boolean).join('/'),
  };
  let top;
  scene.node(here.id, () => { top = builder(scene, feature, here); });
  if (feature.type === 'grass') meadows.push({ id: here.id, outline: translate(feature.outline, here.at), z: here.z });
  for (const child of list(feature.features)) build(scene, child, { ...here, z: top ?? here.z }, meadows);
}
