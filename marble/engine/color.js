// Colour maths. Mixing happens in OKLab, where halfway between two colours looks
// halfway: blue fades to pink without passing through grey mud.
// Colours are '#rrggbb' in data and [r, g, b] from 0 to 1 here.

export const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
export const format = rgb => '#' + rgb.map(v =>
  Math.round(Math.min(Math.max(v, 0), 1) * 255).toString(16).padStart(2, '0')).join('');

const linear = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const gamma = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

export function toLab(rgb) {
  const [r, g, b] = rgb.map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

/** May leave the 0 to 1 range when the screen cannot show the colour. */
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ].map(gamma);
}

export const lerp = (a, b, t) => a + (b - a) * t;

export function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const to = toLab(b);
  return fromLab(toLab(a).map((v, i) => lerp(v, to[i], t))).map(v => Math.min(Math.max(v, 0), 1));
}

/** Lightness, chroma (vividness) and hue in degrees: 0 pink, 60 orange, 150 green, 250 blue. */
export function toPolar(rgb) {
  const [l, a, b] = toLab(rgb);
  return { l, c: Math.hypot(a, b), h: Math.atan2(b, a) * 180 / Math.PI };
}

/** Nearest colour a screen can show: gives up lightness first, then chroma. */
export function fromPolar({ l, c, h }) {
  const [x, y] = [Math.cos(h * Math.PI / 180), Math.sin(h * Math.PI / 180)];
  const wanted = Math.min(Math.max(l, 0), 1);
  for (let chroma = c; chroma > 0; chroma -= 0.005) {
    for (let step = 0; step < 0.3; step += 0.005) {
      for (const L of [wanted - step, wanted + step]) {
        const rgb = fromLab([L, chroma * x, chroma * y]);
        if (L >= 0 && L <= 1 && rgb.every(v => v > -0.002 && v < 1.002)) return rgb;
      }
    }
  }
  return fromLab([wanted, 0, 0]);
}
