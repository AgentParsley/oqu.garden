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
import { toWorld } from './geometry.js';
import { TILE } from '../generators/clouds.js';

const STRIDE = VERTEX * 4;
// Stencil bits.
const SHADOWED = 1, DUG = 2;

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
  out vec4 vColor;
  void main() {
    vColor = uTones[int(aTone.x)];
    gl_Position = project(toScreen(aPosition.xy), aPosition.z + uMove.z);
  }`;

const STAR_VERTEX = `${COMMON}
  layout(location = 0) in vec3 aPosition;
  layout(location = 1) in vec2 aTone;   // index, rank
  uniform vec4 uColor;
  uniform vec2 uStars;                  // share of stars that are out, seconds
  out vec4 vColor;
  void main() {
    float rank = aTone.y;
    float out_ = clamp((uStars.x * 1.1 - rank) * 10.0, 0.0, 1.0);
    // Each one slowly comes and goes, all the way.
    float twinkle = 0.5 + 0.5 * sin(uStars.y * (0.35 + 0.65 * fract(rank * 77.0)) + rank * 999.0);
    vColor = vec4(uColor.rgb, uColor.a * out_ * twinkle);
    gl_Position = project(toScreen(aPosition.xy), 0.0);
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
    this.shadow = this.#program(SHADOW_VERTEX, FRAGMENT);
    this.veil = this.#program(VEIL_VERTEX, FRAGMENT);
    this.empty = gl.createVertexArray();
    this.vaos = {};
    for (const name of LISTS) {
      this.vaos[name] = gl.createVertexArray();
      gl.bindVertexArray(this.vaos[name]);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(scene.lists[name]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE, 12);
    }
  }

  /**
   * `lighting` comes from day.js. `drift` is how far the wind has carried the clouds,
   * in screen units; `seconds` makes the stars twinkle.
   */
  render(camera, { tones, shadow, stars }, drift, seconds) {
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
    if (stars > 0) {
      this.#use(this.star, view);
      gl.uniform4f(this.star.uColor, ...tones.star);
      gl.uniform2f(this.star.uStars, stars, seconds);
      this.#drawSky('stars', this.star, camera, [0, 0]);
    }
    this.#use(this.surface, view);
    gl.uniform4fv(this.surface.uTones, TONES.flatMap(name => tones[name]));
    this.#drawSky('clouds', this.surface, camera, drift);
    gl.disable(gl.BLEND);

    // Mark cut areas, then draw ground and pools around them.
    gl.enable(gl.STENCIL_TEST);
    gl.colorMask(false, false, false, false);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.stencilFunc(gl.ALWAYS, DUG, 0xff);
    this.#draw('dig', this.surface);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.DEPTH_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.stencilFunc(gl.EQUAL, 0, DUG);
    this.#draw('ground', this.surface);
    this.#draw('pool', this.surface);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    this.#draw('solid', this.surface);

    // Mark shadowed samples.
    this.#use(this.shadow, view);
    gl.uniform2f(this.shadow.uLight, ...shadow.reach);
    gl.colorMask(false, false, false, false);
    gl.depthMask(false);
    gl.stencilMask(SHADOWED);
    gl.stencilFunc(gl.ALWAYS, SHADOWED, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    this.#draw('shadow', this.shadow);

    // Darken them once.
    gl.colorMask(true, true, true, true);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.stencilFunc(gl.EQUAL, SHADOWED, SHADOWED);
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

  /** Draws one list, batching neighbouring nodes that have not been moved. */
  #draw(name, program) {
    const { gl } = this;
    gl.bindVertexArray(this.vaos[name]);
    let first = 0, end = 0;
    const flush = (x, y, z) => {
      if (end > first) {
        gl.uniform3f(program.uMove, x, y, z);
        gl.drawArrays(gl.TRIANGLES, first, end - first);
      }
    };
    for (const { ranges, shift, lift } of this.scene.nodes) {
      const [from, to] = ranges[name];
      if (from === to) continue;
      if (shift[0] || shift[1] || lift) {
        flush(0, 0, 0);
        [first, end] = [from, to];
        flush(...shift, lift);
        first = to;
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
    for (const name of ['uView', 'uMove', 'uLight', 'uColor', 'uTones', 'uStars']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, ...uniforms };
  }
}
