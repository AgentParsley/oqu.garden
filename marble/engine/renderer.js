// Draws a Scene with WebGL2.
//
// The camera looks straight down, so depth is simply height: the higher surface
// wins. Shadows are real shadow volumes. Each wall sweeps a ramp from its top
// edge down to the ocean along the light. Where a ramp passes above a surface,
// the light is blocked there; those pixels are marked in the stencil buffer and
// darkened once at the end, so overlapping shadows never add up. All of it runs
// on the GPU per frame: move the light or lift a node and shadows follow, sharp
// at any zoom.

import { LISTS, VERTEX } from './scene.js';
import { TONES } from './day.js';
import { edges, toWorld } from './geometry.js';
import { sizes } from './style.js';
import { TILE } from '../generators/clouds.js';

const STRIDE = VERTEX * 4;
const SHADOWED = 1;   // In the stencil buffer.

const COMMON = `#version 300 es
  precision highp float;
  uniform vec4 uView;   // centre (screen units), scale to clip space
  uniform vec3 uMove;   // node shift x, y and lift
  vec4 project(vec2 screen, float z) {
    return vec4((screen - uView.xy) * uView.zw, z / 16.0, 1.0);
  }
  vec2 toScreen(vec2 p) { p += uMove.xy; return vec2(p.x - p.y, p.x + p.y); }
`;

const SURFACE_VERTEX = `${COMMON}
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec2 aTone;   // index, unused
  uniform vec4 uTones[${TONES.length}];
  uniform float uOpacity;
  out vec4 vColor;
  void main() {
    vColor = uTones[int(aTone.x)];
    vColor.a *= uOpacity;
    gl_Position = project(toScreen(aPosition.xy), aPosition.z + uMove.z);
  }`;

// Rings of water, see water.js: all that is a certain distance away from an outline, measured
// along x and y so that corners stay square. Notches close as it spreads.
const RING_EDGES = 32;
const RING_VERTEX = `${COMMON}
  uniform vec4 uArea;                     // smallest and largest x and y
  out vec2 vPoint;
  void main() {
    vPoint = vec2(gl_VertexID % 2 == 0 ? uArea.x : uArea.z, gl_VertexID < 2 ? uArea.y : uArea.w);
    gl_Position = project(toScreen(vPoint), uMove.z);
  }`;

const RING_FRAGMENT = `#version 300 es
  precision highp float;
  uniform vec4 uEdges[${RING_EDGES}];     // smallest and largest x and y of each
  uniform int uCount;
  uniform float uReach;
  uniform vec4 uColor;
  in vec2 vPoint;
  out vec4 color;
  const float STROKE = 0.25;
  void main() {
    float away = 1e6;
    bool inside = false;
    for (int i = 0; i < uCount; i++) {
      vec4 edge = uEdges[i];
      vec2 d = max(edge.xy - vPoint, vPoint - edge.zw);
      away = min(away, max(max(d.x, d.y), 0.0));
      if (vPoint.y >= edge.y && vPoint.y < edge.w && vPoint.x < edge.x) inside = !inside;
    }
    if (inside) away = -away;
    float pixel = length(vec2(dFdx(vPoint.x), dFdy(vPoint.x)));
    // At rest the basin stroke sits entirely inside the water outline.
    float outer = uCount > 1 ? uReach : max(uReach, STROKE / 2.0);
    float inner = uReach - STROKE;
    float opacity = clamp((outer - away) / pixel + 0.5, 0.0, 1.0) * uColor.a;
    if (uCount > 1 || inner > 0.0) opacity *= clamp((away - inner) / pixel + 0.5, 0.0, 1.0);
    color = vec4(uColor.rgb * opacity, opacity);
  }`;

// Stars and ripples. Everything that differs between them is made from their rank.
const SPOT = `${COMMON}
  layout(location = 0) in vec3 aPosition; // x, y, chance
  layout(location = 1) in vec2 aRank;     // rank, unused
  uniform vec4 uColor;
  uniform vec3 uOut;                      // share that is out at this hour, amount, time
  uniform vec3 uLook;
  out vec4 vColor;
  float vary(float seed) { return fract(aRank.x * seed); }
  float visible() {
    return step(aPosition.z, uOut.y) * clamp((uOut.x * 1.1 - aRank.x) * 10.0, 0.0, 1.0);
  }
`;

const STAR_VERTEX = `${SPOT}
  // uOut.z: pulses so far. uLook: dimmest, brightest.
  void main() {
    // Each one slowly comes and goes, all the way.
    float pulse = 0.5 + 0.5 * sin(6.2832 * (uOut.z * (0.5 + vary(77.0)) + vary(159.0)));
    float top = mix(uLook.x, uLook.y, vary(313.0));
    vColor = vec4(uColor.rgb, uColor.a * visible() * top * pulse);
    gl_Position = project(toScreen(aPosition.xy), 0.0);
  }`;

const RIPPLE_VERTEX = `${SPOT}
  // All 24 vertices are at the centre. uOut.z: seconds. uLook: smallest, largest, speed.
  const float STROKE = 0.25;
  const float EVERY = 50.0;               // seconds until the next one in the same place
  void main() {
    float size = mix(uLook.x, uLook.y, vary(313.0) * vary(313.0));
    // None at second 0, so the water is empty when motion is reduced.
    float since = uOut.z - vary(77.0) * EVERY;
    float radius = since < 0.0 ? size : mod(since, EVERY) * uLook.z;
    float left = max(1.0 - radius / (size / 2.0), 0.0);
    float top = 0.9 * sqrt(size / max(uLook.x, uLook.y));
    vColor = vec4(uColor.rgb, uColor.a * visible() * top * left);
    // Four sides of two triangles, each between two corners and an outer and inner edge.
    int i = gl_VertexID % 6, side = gl_VertexID / 6 % 4;
    int corner = (side + int(i == 1 || i == 2 || i == 4)) % 4;
    bool inner = i == 2 || i == 4 || i == 5;
    vec2 toward = vec2(corner == 1 || corner == 2, corner >= 2) * 2.0 - 1.0;
    float reach = clamp(radius, STROKE / 2.0, size / 2.0);
    if (inner) reach = max(reach - STROKE, 0.0);
    gl_Position = project(toScreen(aPosition.xy + toward * reach), 0.0);
  }`;

const SHADOW_VERTEX = `${COMMON}
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec2 aEnd;    // x: 0 at the wall, 1 at the end of its shadow
  uniform vec2 uLight;                  // shadow offset per unit of height
  out vec4 vColor;
  void main() {
    vColor = vec4(0.0);
    float top = max(aPosition.z + uMove.z, 0.0);
    // Slightly low, so walls never shade surfaces painted at their own height.
    float bias = 0.012;
    gl_Position = project(toScreen(aPosition.xy) + uLight * top * aEnd.x,
                          top * (1.0 - aEnd.x) - bias);
  }`;

const FRAGMENT = `#version 300 es
  precision highp float;
  in vec4 vColor;
  out vec4 color;
  void main() { color = vec4(vColor.rgb * vColor.a, vColor.a); }`;

const VEIL_VERTEX = `#version 300 es
  precision highp float;
  uniform vec4 uColor;
  out vec4 vColor;
  void main() {
    vColor = uColor;
    gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
  }`;

export class Renderer {
  constructor(canvas, scene) {
    this.canvas = canvas;
    this.scene = scene;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: true });
    if (!this.gl) throw new Error('Marble needs WebGL2');
    this.upload();
  }

  /** (Re)creates all GPU state. Also called after a lost context comes back. */
  upload() {
    const { gl, scene } = this;
    this.surface = this.#program(SURFACE_VERTEX, FRAGMENT);
    this.star = this.#program(STAR_VERTEX, FRAGMENT);
    this.ripple = this.#program(RIPPLE_VERTEX, FRAGMENT);
    this.ring = this.#program(RING_VERTEX, RING_FRAGMENT);
    this.shadow = this.#program(SHADOW_VERTEX, FRAGMENT);
    this.veil = this.#program(VEIL_VERTEX, FRAGMENT);
    this.empty = gl.createVertexArray();
    this.vaos = {};
    this.buffers = {};
    scene.changed = {};
    for (const name of LISTS) {
      this.vaos[name] = gl.createVertexArray();
      gl.bindVertexArray(this.vaos[name]);
      this.buffers[name] = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[name]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(scene.lists[name]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE, 12);
    }
  }

  /** Sends what has moved since the last frame. */
  #refresh() {
    const { gl, scene } = this;
    for (const [name, [from, to]] of Object.entries(scene.changed)) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[name]);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, new Float32Array(scene.lists[name].slice(from, to)));
    }
    scene.changed = {};
  }

  /**
   * `lighting` comes from day.js. `drift` is how far the wind has carried the clouds,
   * in screen units; `seconds` makes the ripples grow, `pulses` the stars twinkle. `rings`
   * come from water.js.
   */
  render(camera, { tones, shadow, stars, ripples }, drift, { seconds, pulses }, rings) {
    this.#refresh();
    const { gl, canvas } = this;
    const [cx, cy] = camera.center;
    const view = [cx, cy, 2 * camera.scale / camera.width, -2 * camera.scale / camera.height];

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.stencilMask(0xff);
    gl.clearColor(...tones.water);
    gl.clearDepth(0.5);   // z = 0: the ocean surface
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.GREATER);

    // Reflections in the ocean.
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.BLEND);
    const spots = (name, program, color, { share, amount }, time, look) => {
      if (!share) return;
      this.#use(program, view);
      gl.uniform4f(program.uColor, ...color);
      gl.uniform3f(program.uOut, share, amount, time);
      gl.uniform3f(program.uLook, ...look);
      this.#drawSky(name, program, camera, [0, 0]);
    };
    spots('stars', this.star, tones.star, stars, pulses, [stars.dimmest, stars.brightest, 0]);
    this.#use(this.surface, view);
    gl.uniform4fv(this.surface.uTones, TONES.flatMap(name => tones[name]));
    gl.uniform1f(this.surface.uOpacity, 1);
    this.#drawSky('clouds', this.surface, camera, drift);
    spots('ripples', this.ripple, tones.ripple, ripples, seconds, [ripples.smallest, ripples.largest, ripples.speed]);
    this.#drawRings(rings.filter(({ island }) => !island), view, tones.ripple);

    // Islands, each marked by its number, so that rings on the ground stay on their own.
    this.#use(this.surface, view);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    const { islands, nodes } = this.scene;
    const ids = [...new Set(islands.map(({ id }) => id))];
    ids.forEach((id, i) => {
      gl.stencilFunc(gl.ALWAYS, i + 1, 0xff);
      this.#draw('ground', this.surface, nodes.filter(node => `${node.id}/`.startsWith(`${id}/`)));
    });
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    ids.forEach((id, i) => {
      gl.stencilFunc(gl.EQUAL, i + 1, 0xff);
      this.#drawRings(rings.filter(ring => !ring.basin && ring.island?.id === id), view, tones.water);
    });
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.DEPTH_TEST);

    // What stands on the ground also covers the rings.
    this.#use(this.surface, view);
    this.#drawStructures();

    // Basin ripples ride at rim height: above lower surfaces and behind taller ones.
    gl.enable(gl.STENCIL_TEST);
    gl.depthMask(false);
    gl.depthFunc(gl.GEQUAL);
    gl.enable(gl.BLEND);
    ids.forEach((id, i) => {
      gl.stencilFunc(gl.EQUAL, i + 1, 0xff);
      this.#drawRings(rings.filter(ring => ring.basin && ring.island?.id === id), view, tones.water, tones.ripple);
    });
    gl.depthFunc(gl.GREATER);
    gl.disable(gl.BLEND);
    gl.clear(gl.STENCIL_BUFFER_BIT);

    // Mark shadowed samples.
    this.#use(this.shadow, view);
    gl.uniform2f(this.shadow.uLight, ...shadow.reach);
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.ALWAYS, SHADOWED, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    this.#draw('shadow', this.shadow);

    // Darken them once.
    gl.colorMask(true, true, true, true);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.stencilFunc(gl.EQUAL, SHADOWED, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.useProgram(this.veil.program);
    gl.uniform4f(this.veil.uColor, ...shadow.color, shadow.opacity);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** The sky is one tile repeated forever: draws every copy in view. */
  #drawSky(name, program, camera, drift) {
    const { gl } = this;
    const overhang = 40; // Clouds may stick out of their tile.
    const copies = (center, size, offset) => {
      const reach = size / camera.scale / 2 + TILE / 2 + overhang;
      const first = Math.ceil((center - reach - offset) / TILE);
      const last = Math.floor((center + reach - offset) / TILE);
      return Array.from({ length: last - first + 1 }, (_, i) => offset + (first + i) * TILE);
    };
    gl.bindVertexArray(this.vaos[name]);
    for (const x of copies(camera.center[0], camera.width, drift[0])) {
      for (const y of copies(camera.center[1], camera.height, drift[1])) {
        gl.uniform3f(program.uMove, ...toWorld([x, y]), 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.scene.lists[name].length / VERTEX);
      }
    }
  }

  #use(program, view) {
    this.gl.useProgram(program.program);
    this.gl.uniform4f(program.uView, ...view);
  }

  #drawRings(rings, view, color, crest = color) {
    if (!rings.length) return;
    const { gl, ring } = this;
    this.#use(ring, view);
    gl.bindVertexArray(this.empty);
    const box = points => [0, 1].map(axis => Math.min(...points.map(p => p[axis])))
      .concat([0, 1].map(axis => Math.max(...points.map(p => p[axis]))));
    for (const { from, island, basin, surrounding, reach, opacity } of rings) {
      const margin = reach + 1, [x0, y0, x1, y1] = box(from);
      // Ends at the edge of its island, so that it stays on one fragment.
      const [left, top, right, bottom] = island ? box(island.outline) : [-1e6, -1e6, 1e6, 1e6];
      gl.uniform4f(ring.uArea, Math.max(x0 - margin, left), Math.max(y0 - margin, top),
        Math.min(x1 + margin, right), Math.min(y1 + margin, bottom));
      gl.uniform4fv(ring.uEdges, edges(from).flatMap(box));
      gl.uniform1i(ring.uCount, from.length);
      gl.uniform1f(ring.uReach, reach);
      const overWater = Math.min(1, Math.max(0, (reach - sizes.rim) / 0.25));
      const light = (surrounding?.opacity ?? 0) * 0.8 * overWater;
      const tint = color.slice(0, 3).map((c, i) => c + (crest[i] - c) * light);
      gl.uniform3f(ring.uMove, 0, 0, basin ? basin.rim + basin.node.lift : 0);
      gl.uniform4f(ring.uColor, ...tint, color[3] * opacity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  /** Everything that stands on the ground, in data order because each floor cuts through what is there. */
  #drawStructures() {
    const { gl, scene: { nodes, containers }, surface } = this;
    const hasFloor = ({ ranges: { floor: [from, to] } }) => to > from;
    let start = 0;
    while (start < nodes.length) {
      let end = start + 1;
      while (end < nodes.length && !hasFloor(nodes[end])) end++;
      const group = nodes.slice(start, end), [first] = group;
      gl.depthFunc(gl.ALWAYS);
      this.#draw('floor', surface, group);
      gl.depthFunc(gl.GREATER);
      this.#draw('solid', surface, group);
      const water = containers.find(({ node, rise }) => node === first && rise > 0);
      if (water) {
        const { ranges: { water: [from, to] }, shift, lift } = first;
        gl.enable(gl.BLEND);
        gl.bindVertexArray(this.vaos.water);
        gl.uniform3f(surface.uMove, ...shift, lift + water.rise);
        gl.uniform1f(surface.uOpacity, water.opacity);
        gl.drawArrays(gl.TRIANGLES, from, to - from);
        gl.uniform1f(surface.uOpacity, 1);
        gl.disable(gl.BLEND);
      }
      start = end;
    }
  }

  /** Draws one list, batching neighbouring nodes that have not been moved. */
  #draw(name, program, nodes = this.scene.nodes) {
    const { gl } = this;
    gl.bindVertexArray(this.vaos[name]);
    let first = 0, end = 0;
    const flush = (x, y, z) => {
      if (end > first) {
        gl.uniform3f(program.uMove, x, y, z);
        gl.drawArrays(gl.TRIANGLES, first, end - first);
      }
    };
    for (const { ranges, shift, lift } of nodes) {
      const [from, to] = ranges[name];
      if (from === to) continue;
      if (shift[0] || shift[1] || lift) {
        flush(0, 0, 0);
        [first, end] = [from, to];
        flush(...shift, lift);
        first = to;
      } else if (from !== end) { // Something in between is not in `nodes`.
        flush(0, 0, 0);
        first = from;
      }
      end = to;
    }
    flush(0, 0, 0);
  }

  #program(vertex, fragment) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const uniforms = {};
    for (const name of ['uView', 'uMove', 'uLight', 'uColor', 'uTones', 'uOpacity', 'uOut', 'uLook', 'uArea', 'uEdges', 'uCount', 'uReach']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, ...uniforms };
  }
}
