// Every artistic constant lives here. Lengths are world units (see geometry.js).

export const palette = {
  ocean: '#8ca5d2',
  marble: '#f7fafd',
  engraving: '#e4e6e9',
  water: '#8ca5d2',
  grass: '#6ee6a6',
  grassMark: '#65d499',   // studs in the grass
  petal: '#8686ba',
  pollen: '#a9aacf',
  cloudLight: '#c0cae5',
  cloudShade: '#b7c0da',
  deep: '#0000000e',      // dark cloud reflections: a veil over the ocean
};

// Mutable at runtime: change it, call marble.invalidate(), and shadows follow.
export const light = {
  angle: 0,          // direction shadows fall on screen, in degrees; 0 = right, 90 = down
  length: 1,         // shadow length per unit of height
  color: [0, 0, 0],
  opacity: 0.05,
};

// Carries the cloud reflections. Also mutable at runtime.
export const wind = {
  angle: 0,          // direction of travel on screen, in degrees; 0 = right, 90 = down
  speed: 0.5,        // screen units per second; Sanctuary is about 85 wide
};

export const heights = {
  island: 0.75,      // above the ocean, which is z = 0
  fragment: 0.375,
  low: 0.375,        // small rims, tabs, water held in raised basins
  high: 0.75,        // monumental rims
  stone: 0.125,
  flower: 0.375,
};

export const sizes = {
  rim: 0.375,        // width of a basin wall
  engraving: 0.125,
  tab: 1,            // little square buttresses around fountains
  stud: 0.25,
  studSpacing: 2,    // dots in the grass sit on even coordinates
  borderInset: 1,    // engraved line running around an island
};
