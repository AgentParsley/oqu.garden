// What the studio's sliders change, by layer: base, then light. Ranges end a little past the plausible, where
// it gets interesting, and before it gets ugly.
//
// `shows` names the tone a slider is painted with, so every position shows the colour
// that would really be on screen. Numbers snap to 0.05, or to `step`.
// Hues are degrees: 0 pink, 60 orange, 150 green, 250 blue.

const number = (key, label, range) => ({ key, label, range });

/** Base colours. `channel` is part of the colour called `key`. */
const color = (key, [hue, vivid, bright], label = '') => [
  { key, channel: 'h', label: `${label}Hue`, range: hue },
  { key, channel: 'c', label: `${label}Vividness`, range: vivid },
  { key, channel: 'l', label: `${label}Brightness`, range: bright },
];

export const baseControls = {
  water: color('water', [[155, 330], [0.01, 0.15], [0.45, 0.92]]),
  marble: [
    ...color('marble', [[0, 360], [0, 0.05], [0.8, 1]]),
    number('marks', 'Engraving', [0, 0.3]),
  ],
  grass: color('grass', [[95, 200], [0.02, 0.2], [0.55, 0.95]]),
  flowers: [
    ...color('petal', [[240, 460], [0, 0.18], [0.4, 0.95]], 'Petals: '),
    ...color('pollen', [[240, 460], [0, 0.18], [0.4, 1]], 'Centre: '),
  ],
};

/** The light of a moment. */
export const lightControls = [
  { key: 'hue', label: 'Tint', range: [170, 470], step: 1, shows: 'marble' },
  { key: 'strength', label: 'Tint strength', range: [0, 0.13], step: 0.01, shows: 'marble' },
  { key: 'brightness', label: 'Brightness', range: [0.45, 1.05], shows: 'marble' },
  { key: 'depth', label: 'Depth', range: [0.6, 2.6], shows: 'water' },
  { key: 'vividness', label: 'Vividness', range: [0.2, 1.7], shows: 'grass' },
];

/** Plain amounts of a moment, shown with the thing they belong to. */
export const amountControls = {
  clouds: [
    number('cloudTops', 'Tops', [0, 1]),
    number('cloudBottoms', 'Bottoms', [0, 1]),
    number('cloudShade', 'Shade clouds', [0, 0.6]),
  ],
  shadow: [number('shadowOpacity', 'Opacity', [0, 0.6])],
};

/** Stars and ripples: the same all day, so each is shown at the moment it is out in full. */
export const skyControls = {
  stars: [
    number('amount', 'How many', [0, 1]),
    number('pulse', 'Pulses a minute', [0, 40]),
    number('dimmest', 'Dimmest star', [0, 1]),
    number('brightest', 'Brightest star', [0, 1]),
  ],
  ripples: [
    number('amount', 'How many', [0, 1]),
    number('smallest', 'Smallest', [0.5, 12]),
    number('largest', 'Largest', [0.5, 12]),
    number('speed', 'Speed', [0.2, 5]),
  ],
};
