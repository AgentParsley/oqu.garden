// What tapping the world does. The ocean ripples, as it does by itself. On marble the same
// ripple is blue and ends at the shore. A container also fills with water, and its ripple has
// its shape. No simulation: a container is always level.

import { contains, edges } from './geometry.js';
import { water as nature } from './style.js';

const smooth = t => t * t * (3 - 2 * t);

/** Distance from a point to the closest edge of a polygon. */
const distance = ([x, y], polygon) => Math.min(...edges(polygon).map(([a, b]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
  const near = Math.min(Math.max(t, 0), 1);
  return Math.hypot(a[0] + dx * near - x, a[1] + dy * near - y);
}));

export class Water {
  /** `scene`: its `containers`, `planters` and `islands`. `ripples`: their settings in world/day.js. */
  constructor({ containers, planters, islands }, ripples) {
    this.containers = containers;
    this.planters = planters;
    this.islands = islands;
    this.ripples = ripples;
    // { from: outline, island: undefined in the ocean, reach, end, top, opacity }
    this.rings = [];
  }

  /** `slack` is how far beside a container still counts, in world units. */
  tap(point, slack) {
    // Planters first: they can stand inside a container, or right beside one.
    if (this.planters.some(({ outer }) => contains(outer, point))) return this.#spread([point]);
    const far = ({ inner, outer }) =>
      contains(inner, point) ? -1 : contains(outer, point) ? 0 : distance(point, outer);
    const [closest] = this.containers.map(container => ({ container, away: far(container) }))
      .sort((a, b) => a.away - b.away);
    if (closest?.away <= slack) {
      closest.container.filling = true;
      this.#spread(closest.container.outer);
    } else {
      this.#spread([point]);
    }
  }

  /**
   * On land always the largest. In the ocean like the ripples the renderer makes: small ones
   * are more common, big ones brighter.
   */
  #spread(from) {
    const { smallest, largest } = this.ripples;
    const island = this.islands.find(({ outline }) => contains(outline, from[0]));
    const size = island ? largest : smallest + (largest - smallest) * Math.random() ** 2;
    const top = 0.9 * Math.sqrt(size / largest);
    this.rings.push({ from, island, end: size / 2, top, reach: 0, opacity: top });
  }

  /** Returns whether anything is still moving. */
  update(seconds) {
    for (const ring of this.rings) {
      ring.reach += this.ripples.speed * seconds;
      ring.opacity = ring.top * (1 - ring.reach / ring.end);
    }
    this.rings = this.rings.filter(({ opacity }) => opacity > 0);

    const busy = this.containers.filter(({ filling, time }) => filling && time < 1);
    for (const container of busy) {
      container.time = Math.min(container.time + seconds / nature.fill, 1);
      const level = smooth(container.time);
      container.rise = level * container.depth;
      container.opacity = smooth(Math.min(level / nature.clear, 1));
    }
    return busy.length > 0 || this.rings.length > 0;
  }
}
