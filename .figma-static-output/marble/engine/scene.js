// Collects geometry from features into flat vertex lists the renderer can draw.
//
// Kinds of surface, in drawing order:
//   stars   reflections in the ocean, under the clouds
//   clouds  the same, carried by the wind
//   ripples square outlines growing on the ocean, each stored as 24 copies of its centre
//   ground  island tops and things painted on them
//   floor   bottom of a basin; cuts through everything that comes earlier in the data
//   solid   everything else
//   water   what a basin can be filled with, lying on its floor
// plus `shadow`: walls that cast shadows.

import { TONES } from './day.js';
import { edges, overlap } from './geometry.js';

// Coplanar surfaces: whatever is added later lies on top.
const LAYER = 2e-5;

/** Numbers per vertex: position and tone, or see `spot` and `walls`. */
export const VERTEX = 5;

export const LISTS = ['stars', 'clouds', 'ripples', 'ground', 'floor', 'solid', 'water', 'shadow'];

export class Scene {
  constructor() {
    this.lists = Object.fromEntries(LISTS.map(name => [name, []]));
    this.nodes = [];       // One per feature, in data order.
    this.islands = [];     // { id, outline, inner }: ground that rings can spread on; grass stays within `inner`. Loose fragments share an id.
    this.planters = [];    // { node, outer, inner, shoots }: basins of grass, which is ground too.
    this.containers = [];  // Basins that can be filled, see features.js.
    this.meadows = [];     // { containers, shoots, time }: grass that waits for its containers, see grass.js.
    this.changed = {};     // Numbers of each list that the renderer has to send again: [from, to].
    this.order = 0;
  }

  /** Runs `build` and records what it adds as one independently movable node. */
  node(id, build) {
    const start = this.#counts();
    const node = { id, shift: [0, 0], lift: 0, ranges: {} };
    this.nodes.push(node);
    build();
    const end = this.#counts();
    for (const name of LISTS) node.ranges[name] = [start[name], end[name]];
    return node;
  }

  /** Flat surface. `tone` is a name from TONES; the light decides its colour. */
  surface(list, triangles, z, tone) {
    const index = TONES.indexOf(tone);
    if (index < 0) throw new Error(`Unknown tone "${tone}"`);
    const height = z + this.order++ * LAYER;
    for (const [x, y] of triangles) this.lists[list].push(x, y, height, index, 0);
  }

  /**
   * A surface that starts folded up and unfolds in parts. parts: { from, to, start }[], where
   * `from` and `to` are the points of the same triangles. Returns them, ready for `unfold`.
   */
  folded(list, parts, z, tone) {
    let index = this.lists[list].length;
    this.surface(list, parts.flatMap(({ from }) => from), z, tone);
    return parts.map(part => {
      const shoot = { ...part, list, index };
      index += part.from.length * VERTEX;
      return shoot;
    });
  }

  /** Moves a part to somewhere between folded (0) and unfolded (1). */
  unfold({ list, index, from, to }, amount) {
    from.forEach((p, i) => {
      for (const axis of [0, 1]) {
        this.lists[list][index + i * VERTEX + axis] = p[axis] + (to[i][axis] - p[axis]) * amount;
      }
    });
    const [first, last] = this.changed[list] ?? [Infinity, 0];
    this.changed[list] = [Math.min(first, index), Math.max(last, index + from.length * VERTEX)];
  }

  /** A star or ripple, all on the ocean. See `sprinkle` for `chance` and `rank`. */
  spot(list, triangles, chance, rank) {
    for (const [x, y] of triangles) this.lists[list].push(x, y, chance, rank, 0);
  }

  /** Walls whose top is at z; each casts a shadow on anything lower. */
  walls(segments, z) {
    for (const [a, b] of segments) {
      const v = (p, end) => this.lists.shadow.push(p[0], p[1], z, end, 0);
      v(a, 0); v(b, 0); v(b, 1);
      v(a, 0); v(b, 1); v(a, 1);
    }
  }

  /** Walls all around a closed polygon. */
  outline(points, z) { this.walls(edges(points), z); }

  /** Whether any structure built so far stands on part of this convex shape. */
  covers(shape) {
    return ['floor', 'solid'].some(name => {
      const list = this.lists[name];
      for (let i = 0; i < list.length; i += 3 * VERTEX) {
        if (overlap(shape, [0, 1, 2].map(n => n * VERTEX).map(v => [list[i + v], list[i + v + 1]]))) return true;
      }
      return false;
    });
  }

  #counts() {
    return Object.fromEntries(LISTS.map(n => [n, this.lists[n].length / VERTEX]));
  }
}
