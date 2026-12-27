// What tapping the world does. The ocean ripples, as it does by itself. On marble the same
// ripple is blue and ends at the shore. A container also fills with water, and its ripple has
// its shape. No simulation: a container is always level.

import { area, contains, containsOutline, distance } from './geometry.js';
import { water as nature } from './style.js';

const smooth = t => t * t * (3 - 2 * t);

export class Water {
  /** `scene`: its `containers` and `islands`. `ripples`: their settings in world/day.js. */
  constructor({ containers, islands }, ripples) {
    this.containers = containers;
    this.islands = islands;
    this.ripples = ripples;
    this.rings = [];
  }

  /** `slack` is how far beside a container still counts, in world units. */
  tap(point, slack) {
    // A basin built inside another is drawn later and gets the tap, even on its rim.
    let basin = this.containers.findLast(({ outer }) => contains(outer, point));
    if (!basin) {
      let nearest = Infinity;
      for (const container of this.containers) {
        const away = distance(point, container.outer);
        if (away <= slack && away < nearest) {
          basin = container;
          nearest = away;
        }
      }
    }
    if (basin) {
      basin.filling = true;
      this.#spread(basin.inner, basin);
    } else {
      this.#spread([point]);
    }
  }

  /**
   * On land always the largest. In the ocean like the ripples the renderer makes: small ones
   * are more common, big ones brighter.
   */
  #spread(from, basin) {
    const { smallest, largest } = this.ripples;
    const island = this.islands.find(({ outline }) => contains(outline, from[0]));
    const size = island ? largest : smallest + (largest - smallest) * Math.random() ** 2;
    const top = 0.9 * Math.sqrt(size / largest);
    // Use the nearest enclosing water footprint, even for independently generated basins.
    let surrounding, smallestArea = Infinity;
    if (basin) for (const candidate of this.containers) {
      if (candidate === basin || !containsOutline(candidate.inner, basin.outer)) continue;
      const size = area(candidate.inner);
      if (size < smallestArea) {
        surrounding = candidate;
        smallestArea = size;
      }
    }
    this.rings.push({ from, island, basin, surrounding, wait: basin ? 0.06 : 0, end: size / 2, top, reach: 0, opacity: top });
  }

  /** Returns whether anything is still moving. */
  update(seconds) {
    for (const ring of this.rings) {
      ring.reach += this.ripples.speed * Math.max(0, seconds - ring.wait);
      ring.wait = Math.max(0, ring.wait - seconds);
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
