// Turns the time of day into everything the renderer needs to colour the world.
//
// Colour has two layers: `base` is the one true colour of each thing, as seen in plain
// daylight; each moment of the day then has one `light` that treats every colour alike.
// Moments are finished separately and then blended. The data, and what each value means,
// is in world/day.js.

import { fromPolar, lerp, mix, parse, toLab } from './color.js';

/** Colours that geometry can refer to. */
export const TONES = [
  'water', 'marble', 'basin', 'engraving', 'grass', 'grassMark', 'petal', 'pollen',
  'cloudTop', 'cloudBottom', 'cloudShade', 'star', 'ripple',
];

const wrap = hour => ((hour % 24) + 24) % 24;

const BLEND = 1;        // Hours it takes to turn into the next moment.
const FADE = 0.5;       // Hours a shadow takes to appear after rising.
const STARS = 2;        // Hours of night until all stars are out, and to lose them again.

/**
 * The sun rises in the east, on the right, when dawn begins, passes straight overhead and
 * sets in the west when dusk ends. The moon crosses the same way during the night. So
 * shadows start long towards the left, vanish halfway, and end long towards the right.
 * They fade at the horizon, which hides the change from one light to the other.
 */
function shadowAt({ moments: { dawn, night } }, hour) {
  const daytime = wrap(night.from - BLEND - dawn.from);
  const sinceSunrise = wrap(hour - dawn.from);
  const sunny = sinceSunrise < daytime;
  const risen = sunny ? sinceSunrise : sinceSunrise - daytime;
  const total = sunny ? daytime : 24 - daytime;
  const height = risen / total * Math.PI;
  const near = Math.min(risen, total - risen, FADE) / FADE;
  // Per unit of height: 6 at the horizon and about 3 through the morning. Longer than
  // real ones, which would hardly show for most of the day.
  const length = 3.2 + 0.7 / (Math.sin(height) + 0.25);
  return {
    reach: [-Math.cos(height) * length, 0],
    strength: near * near * (3 - 2 * near),
  };
}

/** Share of stars that are out: none until dusk, none again when night ends. */
function starsAt({ moments: { dawn, dusk, night } }, hour) {
  const since = wrap(hour - dusk.from), left = wrap(dawn.from - BLEND - hour);
  if (since > wrap(dawn.from - BLEND - dusk.from)) return 0;
  return Math.min(since / (wrap(night.from - dusk.from) + STARS), left / STARS, 1);
}

/** Share of ripples that are out: more and more through dawn, fewer through golden hour. */
function ripplesAt({ moments: { dawn, day, golden, dusk } }, hour) {
  const since = wrap(hour - dawn.from), left = wrap(dusk.from - hour);
  if (since > wrap(dusk.from - dawn.from)) return 0;
  return Math.min(since / wrap(day.from - dawn.from), left / wrap(dusk.from - golden.from), 1);
}

const DAYLIGHT = { hue: 0, strength: 0, brightness: 1, depth: 1, vividness: 1 };
/** The finished colours of one moment, by tone, plus `shadow`. */
export function colorsOf(base, { light = DAYLIGHT, cloudTops, cloudBottoms }) {
  // The tint lands mostly on what is bright and pale. Dark things keep some of the sky
  // and strong colours their own, so grass stays green and water blue. That is what
  // separates a sunset from a photo filter.
  const angle = light.hue * Math.PI / 180;
  const illuminate = color => {
    const [l, a, b] = toLab(parse(color));
    const tint = light.strength * l * l * Math.exp(-8 * Math.hypot(a, b));
    const x = a * light.vividness + Math.cos(angle) * tint;
    const y = b * light.vividness + Math.sin(angle) * tint;
    return { l: light.brightness * l ** light.depth, c: Math.hypot(x, y), h: Math.atan2(y, x) * 180 / Math.PI };
  };
  const paint = name => fromPolar(illuminate(base[name]));
  const under = (rgb, veil, opacity) => rgb.map((v, i) => lerp(v, veil[i], opacity));

  const water = paint('water'), marble = paint('marble'), grass = paint('grass');
  const white = fromPolar(illuminate('#ffffff'));
  // Shadows are lit by the sky alone: a deep version of the water.
  const sky = illuminate(base.water);
  const shadow = fromPolar({ l: sky.l * 0.35, c: sky.c * 1.1, h: sky.h });
  const black = [0, 0, 0];
  // Clouds are reflections: white, seen through the water's own colour.
  return {
    water,
    marble,
    basin: under(marble, black, base.marks / 2), // Floors, so that empty ones show at any hour.
    engraving: under(marble, black, base.marks),
    grass,
    grassMark: under(grass, black, base.marks),
    petal: paint('petal'),
    pollen: paint('pollen'),
    cloudTop: under(water, white, cloudTops),
    cloudBottom: under(water, white, cloudBottoms),
    cloudShade: shadow,
    star: parse(base.star),
    ripple: white,
    shadow,
  };
}

/** The two moments around an hour, and how far it is from the first to the second. */
export function momentsAt(day, hour) {
  const names = Object.keys(day.moments);
  for (const [i, name] of names.entries()) {
    const next = names[(i + 1) % names.length];
    const a = day.moments[name], b = day.moments[next];
    const left = wrap(b.from - hour), span = wrap(b.from - a.from);
    if (wrap(hour - a.from) < span) return [name, next, Math.max(0, 1 - left / BLEND)];
  }
}

/**
 * { tones: name -> [r, g, b, opacity], shadow: { color, opacity, reach }, stars, ripples }, the last two with
 * their settings and the `share` that is out.
 */
export function lighting(day, hour) {
  const [from, to, share] = momentsAt(day, hour);
  const a = day.moments[from], b = day.moments[to];
  const t = share * share * (3 - 2 * share);
  const between = key => lerp(a[key], b[key], t);
  const before = colorsOf(day.base, a);
  const after = t > 0 ? colorsOf(day.base, b) : before;
  const color = name => mix(before[name], after[name], t);

  const tones = Object.fromEntries(TONES.map(name => [name, [...color(name), 1]]));
  tones.cloudShade[3] = between('cloudShade');
  const { reach, strength } = shadowAt(day, hour);
  return {
    tones,
    shadow: { color: color('shadow'), opacity: between('shadowOpacity') * strength, reach },
    stars: { ...day.stars, share: starsAt(day, hour) },
    ripples: { ...day.ripples, share: ripplesAt(day, hour) },
  };
}
