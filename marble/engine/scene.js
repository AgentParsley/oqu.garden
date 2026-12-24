// Collects geometry from features into flat vertex lists the renderer can draw.
//
// Kinds of surface, in drawing order:
//   ocean   things under the water, may be translucent
//   clouds  reflections, carried by the wind
//   dig     not visible; cuts holes into `ground` and `pool`
//   ground  island tops and things painted on them
//   pool    what fills a basin
//   solid   everything else
// plus `shadow`: walls that cast shadows.

import { palette } from './style.js';
import { edges } from './geometry.js';

// Coplanar surfaces: whatever is added later lies on top.
const LAYER = 2e-5;

export const LISTS = ['ocean', 'clouds', 'dig', 'ground', 'pool', 'solid', 'shadow'];

const parseColor = hex => {
  const n = [1, 3, 5, 7].map(i => parseInt(hex.slice(i, i + 2) || 'ff', 16) / 255);
  return n;
};

export class Scene {
  constructor() {
    this.lists = Object.fromEntries(LISTS.map(name => [name, []]));
    this.nodes = [];       // One per feature, in data order.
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

  /** Flat surface. `color` is a palette name or a hex string. */
  surface(list, triangles, z, color) {
    const rgba = parseColor(palette[color] ?? color);
    const height = z + this.order++ * LAYER;
    for (const [x, y] of triangles) this.lists[list].push(x, y, height, ...rgba);
  }

  /** Walls whose top is at z; each casts a shadow on anything lower. */
  walls(segments, z) {
    for (const [a, b] of segments) {
      const v = (p, end) => this.lists.shadow.push(p[0], p[1], z, end, 0, 0, 0);
      v(a, 0); v(b, 0); v(b, 1);
      v(a, 0); v(b, 1); v(a, 1);
    }
  }

  /** Walls all around a closed polygon. */
  outline(points, z) { this.walls(edges(points), z); }

  #counts() {
    return Object.fromEntries(LISTS.map(n => [n, this.lists[n].length / 7]));
  }
}
