import world from './world/sanctuary.js';
import day from './world/day.js';
import { Scene } from './engine/scene.js';
import { buildWorld } from './engine/features.js';
import { Renderer } from './engine/renderer.js';
import { Camera } from './engine/camera.js';
import { wind } from './engine/style.js';
import { lighting } from './engine/day.js';
import { format } from './engine/color.js';
import { TILE } from './generators/clouds.js';

const canvas = document.getElementById('view');
const scene = new Scene();
buildWorld(scene, world.features);

const renderer = new Renderer(canvas, scene);

// The wind and the light keep the picture moving, but so slowly that 30 frames a second are
// plenty; touching anything brings back the full rate.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const drift = [0, 0];
const clock = { hour: 10, running: !calm.matches, seconds: 0, pulses: 0 }; // The last two go on while the hour is stopped.
const themeColor = document.querySelector('meta[name=theme-color]');
let queued = false, changed = true, last = 0;

function invalidate() {
  changed = true;
  queue();
}

function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

function frame(now) {
  queued = false;
  const windy = wind.speed !== 0 && !calm.matches;
  if (!changed && now - last < 30) return queue();

  changed = false;
  const seconds = Math.min((now - last) / 1000, 0.05);
  last = now;
  camera.update(seconds);  // Invalidates while gliding.
  if (windy) {
    const angle = wind.angle * Math.PI / 180;
    drift[0] = (drift[0] + Math.cos(angle) * wind.speed * seconds) % TILE;
    drift[1] = (drift[1] + Math.sin(angle) * wind.speed * seconds) % TILE;
  }
  if (!calm.matches) {
    clock.seconds += seconds;
    clock.pulses += seconds * day.stars.pulse / 60; // Counted, so a new pace never makes stars jump.
  }
  if (clock.running) clock.hour = (clock.hour + seconds * 24 / day.length) % 24;

  const light = lighting(day, clock.hour);
  // The browser's own bars take the colour of the ocean.
  const water = format(light.tones.water.slice(0, 3));
  if (themeColor.content !== water) themeColor.content = document.body.style.background = water;
  if (!renderer.gl.isContextLost()) renderer.render(camera, light, drift, clock);
  if (windy || clock.running) queue();
}

const camera = new Camera(canvas, world.view, () => invalidate());

canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => { renderer.upload(); invalidate(); });

// For the console and for scripted inspection (tools/marble-shot.cjs).
window.marble = {
  world, day, clock, scene, camera, wind, drift, invalidate,
  node: id => scene.nodes.find(node => node.id === id),
};
