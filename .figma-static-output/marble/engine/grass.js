// Grass grows once every container of its fountain is full. All its geometry is there from the
// beginning, folded up to nothing, and unfolds in place.

import { grass as nature } from './style.js';

const ease = t => 1 - (1 - t) ** 2;

export class Grass {
  constructor(scene) {
    this.scene = scene;
  }

  /** Returns whether anything is still growing. */
  update(seconds) {
    let busy = false;
    for (const meadow of this.scene.meadows) {
      if (!meadow.shoots.length || meadow.containers.some(({ time }) => time < 1)) continue;
      busy = true;
      meadow.time += seconds;
      meadow.shoots = meadow.shoots.filter(shoot => {
        const progress = (meadow.time - shoot.start) / nature.triangle;
        if (progress > 0) this.scene.unfold(shoot, ease(Math.min(progress, 1)));
        return progress < 1;
      });
    }
    return busy;
  }
}
