// Pan and zoom. The camera works in unscaled screen units (see geometry.js);
// `scale` is CSS pixels per unit.

import { toWorld } from './geometry.js';

const SLACK = 8;            // Pixels a finger may move and still tap.

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export class Camera {
  /** `view` comes from world data: { center, fit: [w, h], focus: [x0, y0, x1, y1], bounds }.
   * `onTap` gets a world point. */
  constructor(canvas, view, onChange, onTap) {
    this.canvas = canvas;
    this.view = view;
    this.onChange = onChange;
    this.onTap = onTap;
    this.touched = false;       // Keep reframing on resize until the visitor moves.
    this.velocity = [0, 0];
    this.center = [0, 0];
    this.resize();
    this.#listen();
  }

  resize() {
    const { canvas, view } = this;
    this.width = canvas.clientWidth || 1;
    this.height = canvas.clientHeight || 1;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(this.width * ratio);
    canvas.height = Math.round(this.height * ratio);

    const fit = Math.min(this.width / view.fit[0], this.height / view.fit[1]);
    this.minScale = fit * 0.35;
    this.maxScale = Math.max(fit * 24, 160);
    if (this.touched) {
      this.scale = clamp(this.scale, this.minScale, this.maxScale);
    } else {
      // Preferred composition, nudged so the focus area stays in frame.
      this.scale = fit;
      const [x0, y0, x1, y1] = view.focus;
      const place = (c, half, lo, hi) =>
        half * 2 <= hi - lo ? (lo + hi) / 2 : clamp(c, hi - half, lo + half);
      this.center = [
        place(view.center[0], this.width / fit / 2, x0, x1),
        place(view.center[1], this.height / fit / 2, y0, y1),
      ];
    }
    this.onChange();
  }

  panBy(dx, dy) {
    const limit = this.view.bounds;
    this.center = [
      clamp(this.center[0] - dx / this.scale, -limit, limit),
      clamp(this.center[1] - dy / this.scale, -limit, limit),
    ];
    this.touched = true;
    this.onChange();
  }

  /** Zooms while keeping the world under the CSS pixel (px, py) in place. */
  zoomAt(px, py, factor) {
    const next = clamp(this.scale * factor, this.minScale, this.maxScale);
    const dx = px - this.width / 2, dy = py - this.height / 2;
    this.center = [
      this.center[0] + dx / this.scale - dx / next,
      this.center[1] + dy / this.scale - dy / next,
    ];
    this.scale = next;
    this.panBy(0, 0);
  }

  /** World point under a CSS pixel. */
  under([px, py]) {
    return toWorld([
      this.center[0] + (px - this.width / 2) / this.scale,
      this.center[1] + (py - this.height / 2) / this.scale,
    ]);
  }

  /** Advances the glide after a flick. */
  update(seconds) {
    if (this.pointers.size || Math.hypot(...this.velocity) < 8) {
      if (!this.pointers.size) this.velocity = [0, 0];
      return;
    }
    this.panBy(this.velocity[0] * seconds, this.velocity[1] * seconds);
    const decay = Math.exp(-4.5 * seconds);
    this.velocity = this.velocity.map(v => v * decay);
  }

  #listen() {
    const { canvas } = this;
    const pointers = this.pointers = new Map();
    let lastMove = 0;
    let press = null;           // Where a single finger went down, while it may be a tap.

    // One finger pans; two pan and zoom around their midpoint.
    const grip = () => {
      const all = [...pointers.values()].slice(0, 2);
      const [a, b = a] = all;
      return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, spread: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    };

    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.velocity = [0, 0];
      press = pointers.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null;
    });
    canvas.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > SLACK) press = null;
      const before = grip();
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      const after = grip();
      const dx = after.x - before.x, dy = after.y - before.y;
      this.panBy(dx, dy);
      if (before.spread > 0 && after.spread > 0) {
        this.zoomAt(after.x, after.y, after.spread / before.spread);
        this.velocity = [0, 0];
      } else {
        const seconds = Math.max((e.timeStamp - lastMove) / 1000, 0.004);
        const k = seconds > 0.1 ? 1 : 0.35;
        this.velocity = [
          this.velocity[0] * (1 - k) + dx / seconds * k,
          this.velocity[1] * (1 - k) + dy / seconds * k,
        ];
      }
      lastMove = e.timeStamp;
    });
    const release = e => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size || e.timeStamp - lastMove > 60) this.velocity = [0, 0];
      if (press && e.type === 'pointerup') {
        this.velocity = [0, 0];
        this.onTap(this.under([e.clientX, e.clientY]));
      }
      press = null;
      this.onChange();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    // Trackpad: two fingers pan, pinch zooms. Mouse wheel zooms.
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      this.velocity = [0, 0];
      const isWheel = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 100);
      if (e.ctrlKey || e.metaKey) this.zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -40, 40) * 0.01));
      else if (isWheel) this.zoomAt(e.clientX, e.clientY, Math.exp(-Math.sign(e.deltaY) * 0.18));
      else this.panBy(-e.deltaX, -e.deltaY);
    }, { passive: false });

    // Safari's own pinch events. On touch screens the pointers above do the work.
    let pinch = 1;
    addEventListener('gesturestart', e => { e.preventDefault(); pinch = 1; }, { passive: false });
    addEventListener('gesturechange', e => {
      e.preventDefault();
      if (!pointers.size) this.zoomAt(e.clientX, e.clientY, e.scale / pinch);
      pinch = e.scale;
    }, { passive: false });
    canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    new ResizeObserver(() => this.resize()).observe(canvas);
  }
}
