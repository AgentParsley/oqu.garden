// The vocabulary of the world: each entry turns one kind of map data into
// geometry. `at` and `z` place a feature relative to its parent.
//
//   build(scene, feature, origin)   origin: { at: [x, y], z, id }

import {
  area, contains, distance, frame, inset, square, stroke, toWorld, translate, triangulate, wound,
} from './geometry.js';
import { grass as nature, heights, sizes, wind } from './style.js';
import { puff, scatter } from '../generators/clouds.js';
import { meadow } from '../generators/meadow.js';
import { flowers, pebbles } from '../generators/paths.js';
import { sprinkle } from '../generators/sprinkle.js';

const list = value => value ?? [];

/** A flat-topped block. */
function block(scene, points, z, tone = 'marble', list = 'solid') {
  scene.surface(list, triangulate(points), z, tone);
  scene.outline(points, z);
}

/**
 * The engraved line inside an island's edge. Corners marked 'knot' get a little
 * diamond held by a stepped line; 'eye' adds a dot in the diamond. Returns the line.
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
  const inner = path.filter((p, i) => !same(p, path.at(i - 1)));
  engrave(inner);
  return inner;
}

const builders = {
  /** Slab of marble. outline: [x, y, mark?][]; border: false to leave it plain. */
  island(scene, f, { at, z, id }) {
    const corners = f.outline.map(([x, y, mark]) => [x + at[0], y + at[1], mark]);
    const top = z + (f.height ?? heights.island);
    scene.surface('ground', triangulate(corners.map(([x, y]) => [x, y])), top, 'marble');
    scene.outline(corners, top);
    const outline = corners.map(([x, y]) => [x, y]);
    const inner = f.border === false ? outline : border(scene, corners, top);
    scene.islands.push({ id, outline, inner });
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

  /**
   * A walled pool. Shape: `size` (square) or `outline`.
   *   height  top of the wall
   *   fill    'grass' for a planter, which is bare until its fountain is full; otherwise it is empty and can be filled with water
   *   tabs    low buttresses outside, [x, y, width?][]
   *   pads    dry squares inside, [x, y][], level with the wall
   * Its floor is two steps below the wall, so that of a low one is dug into the ground.
   */
  basin(scene, f, { at, z }) {
    const outer = wound(translate(f.outline ?? square([0, 0], f.size), at));
    const inner = inset(outer, sizes.rim);
    const top = z + (f.height ?? heights.low);
    const floor = triangulate(inner);

    list(f.tabs).forEach(([x, y, width = sizes.tab]) =>
      block(scene, translate(square([x, y], width), at), z + heights.low));
    const bottom = top - 2 * heights.step;
    scene.surface('floor', floor, bottom, 'basin');
    if (f.fill) {
      // Unfolds like all grass: each triangle by moving one end of a line that is there.
      const [first, second] = [floor.slice(0, 3), floor.slice(3, 6)];
      const shared = second.filter(p => first.includes(p));
      const tip = second.find(p => !first.includes(p));
      const shoots = scene.folded('floor', [
        { from: [first[0], first[1], first[1]], to: first, start: 0 },
        { from: [...shared, shared[0]], to: [...shared, tip], start: nature.triangle },
      ], bottom, 'grass');
      scene.planters.push({ node: scene.nodes.at(-1), outer, inner, shoots });
    } else {
      scene.surface('water', floor, bottom, 'water');
      scene.containers.push({
        node: scene.nodes.at(-1), outer, inner, depth: heights.step,
        filling: false, time: 0, rise: 0, opacity: 0, // See water.js.
      });
    }
    scene.surface('solid', frame(outer, sizes.rim), top, 'marble');
    scene.outline(outer, top);
    scene.outline(inner, top);
    list(f.pads).forEach(p => block(scene, translate(square(p, f.padSize ?? 1), at), top));
  },

  /** Loose marble squares in the ocean: [x, y, width][]. Wide ones are engraved. */
  fragments(scene, f, { at, z, id }) {
    const top = z + (f.height ?? heights.fragment);
    for (const [x, y, width] of f.items) {
      const shape = translate(square([x, y], width), at);
      block(scene, shape, top, 'marble', 'ground');
      scene.islands.push({ id, outline: shape });
      if (width >= 1.9) scene.surface('ground', stroke(inset(shape, 0.5), sizes.engraving), top, 'engraving');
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

  /** Reflections of the stars, all over the ocean. How many show depends on the hour. */
  stars(scene, f) {
    for (const { at, chance, rank } of sprinkle(f)) {
      const width = rank < 0.06 ? 0.5 : rank < 0.3 ? 0.3125 : 0.1875; // Large ones come out first.
      scene.spot('stars', triangulate(square(toWorld(at), width)), chance, rank);
    }
  },

  /** Now and then something touches the ocean by day. The renderer grows a square outline from each point. */
  ripples(scene, f) {
    for (const { at, chance, rank } of sprinkle(f)) {
      scene.spot('ripples', Array(24).fill(toWorld(at)), chance, rank);
    }
  },

  /** Reflections of clouds: big white ones with a top and a bottom, and small shades. */
  clouds(scene) {
    const angle = wind.angle * Math.PI / 180; // Tops lean the way the wind blows.
    for (const { at: [x, y], size: [w, h], shade } of scatter()) {
      const cover = (tone, at, size) => scene.surface('clouds', puff(at, size), 0, tone);
      cover(shade ? 'cloudShade' : 'cloudBottom', [x, y], [w, h]);
      if (!shade) cover('cloudTop', [x + w * 0.13 * Math.cos(angle), y + h * 0.13 * Math.sin(angle)], [w * 0.75, h * 0.65]);
    }
  },
};

/**
 * Grass around a fountain, which grows once the fountain is full:
 *   around  ids of its basins, on the same island. Every container among them has to be full, and
 *           grass appears in its planters first
 *   reach   see `grass` in style.js
 * Its shape is random, new on every visit.
 */
function grass(scene, f, { z, id, island }) {
  const beds = f.around.map(name => {
    const path = `${island.id}/${name}`;
    const bed = [...scene.containers, ...scene.planters].find(({ node }) => node.id === path);
    if (!bed) throw new Error(`No basin "${path}" for "${id}"`);
    return bed;
  });
  const { triangles, surrounded } = meadow({
    shapes: beds.map(({ outer }) => outer),
    seed: Math.floor(Math.random() * 2 ** 32),
    reach: f.reach ?? nature.reach,
    bumps: nature.bumps,
    melt: nature.melt,
    allowed: p => contains(island.inner, p) || distance(p, island.inner) < 1e-6, // It may touch the border.
    time: nature,
  });
  const shoots = beds.flatMap(bed => bed.shoots ?? []);
  scene.meadows.push({ containers: beds.filter(bed => scene.containers.includes(bed)), shoots, time: 0 });

  scene.node(id, () => shoots.push(...scene.folded('ground', triangles.map(({ points: [p, q, tip], from, start }) =>
    ({ from: [p, q, from], to: [p, q, tip], start })), z, 'grass')));

  // Dots on every crossing of a coarse grid, wherever a whole one fits: with grass all around
  // and clear of every structure. Added after all grass, so that they lie on top of it.
  return () => scene.node(`${id}/studs`, () => {
    const dots = surrounded.filter(({ at }) => at.every(n => n % sizes.studSpacing === 0) &&
      !scene.covers(square(at, sizes.stud * 2))); // Touching looks like covering.
    shoots.push(...scene.folded('ground', dots.map(({ at, start }) => {
      const to = triangulate(square(at, sizes.stud));
      return { from: to.map(() => at), to, start };
    }), z, 'grassMark'));
  });
}

/** Builds the whole world. Grass comes last, once every structure is known. */
export function buildWorld(scene, features) {
  const meadows = [];
  features.forEach(feature => build(scene, feature, { at: [0, 0], z: 0, id: '' }, meadows));
  meadows.map(({ feature, here }) => grass(scene, feature, here)).forEach(addDots => addDots());
}

/** Builds a feature and its children. Children stand on top of an island. */
function build(scene, feature, origin, meadows) {
  const [x, y] = feature.at ?? [0, 0];
  const here = {
    at: [origin.at[0] + x, origin.at[1] + y],
    z: origin.z + (feature.z ?? 0),
    id: [origin.id, feature.id ?? feature.type].filter(Boolean).join('/'),
  };
  if (feature.type === 'grass') {
    meadows.push({ feature, here: { ...here, island: scene.islands.find(({ id }) => id === origin.id) } });
    return;
  }
  const builder = builders[feature.type];
  if (!builder) throw new Error(`Unknown feature type "${feature.type}"`);
  let top;
  scene.node(here.id, () => { top = builder(scene, feature, here); });
  for (const child of list(feature.features)) build(scene, child, { ...here, z: top ?? here.z }, meadows);
}
