// Starting points offered by the studio. Fields are explained in world/day.js.

const light = (hue, strength, brightness, depth, vividness) => ({ hue, strength, brightness, depth, vividness });
const look = (name, values) => ({ name, values: { light: values } });

export const moments = {
  dawn: [
    look('Blush', light(5, 0.04, 0.96, 1, 0.95)),
    look('Peach', light(50, 0.05, 0.98, 1, 1)),
    look('Lilac', light(310, 0.04, 0.95, 0.9, 0.9)),
    look('First light', light(265, 0.04, 0.92, 1.25, 0.95)),
  ],
  golden: [
    look('Honey', light(82, 0.065, 0.96, 1.05, 1.1)),
    look('Butter', light(98, 0.045, 0.99, 1, 1.1)),
    look('Apricot', light(62, 0.07, 0.95, 1.1, 1.15)),
    look('Late summer', light(85, 0.1, 0.94, 1.2, 1.35)),
  ],
  dusk: [
    look('Rose', light(25, 0.075, 0.9, 1.25, 1.1)),
    look('Pink lemonade', light(55, 0.08, 0.93, 1.15, 1.15)),
    look('Candy', light(355, 0.08, 0.9, 1.1, 1.15)),
    look('Ember', light(48, 0.115, 0.86, 1.6, 1.3)),
    look('Violet hour', light(315, 0.07, 0.83, 1.4, 1)),
  ],
  night: [
    look('Moonlit', light(275, 0.09, 0.68, 1.75, 0.8)),
    look('Silver', light(268, 0.05, 0.79, 1.5, 0.75)),
    look('Ink', light(272, 0.09, 0.56, 2.3, 0.75)),
    look('Indigo', light(292, 0.095, 0.66, 1.8, 0.8)),
  ],
};

const palette = (name, water, marble, grass, petal, pollen) =>
  ({ name, values: { water, marble, grass, petal, pollen } });

export const bases = [
  palette('Original', '#8ca5d2', '#f7fafd', '#6ee6a6', '#8686ba', '#a9aacf'),
  palette('Clear', '#84abe3', '#fbfcff', '#6ee6a6', '#8d84cc', '#c9c4ee'),
  palette('Lagoon', '#7fbcd8', '#fbfaf5', '#74e3a0', '#e59ab5', '#fbe3c2'),
  palette('Meadow', '#8fb0dd', '#fbfaf5', '#8fe08a', '#a184c9', '#f3dd9a'),
  palette('Milk', '#a9bbe0', '#fbfbff', '#8be3b4', '#a5a0d0', '#d3cfee'),
  palette('Sage', '#9aafca', '#f8f6f1', '#96cfa4', '#9a8fc4', '#d9cfe8'),
  palette('Mint sea', '#92d4c6', '#fdfbf6', '#7fdc8c', '#e48fb0', '#ffe1b0'),
];
