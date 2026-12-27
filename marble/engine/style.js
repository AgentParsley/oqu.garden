// Artistic constants, except colour and light: those are in world/day.js.
// Lengths are world units (see geometry.js).

// Carries the cloud reflections. Mutable at runtime.
export const wind = {
  angle: 0,          // direction of travel on screen, in degrees; 0 = right, 90 = down
  speed: 0.5,        // screen units per second; Sanctuary is about 85 wide
};

export const heights = {
  island: 0.75,      // above the ocean, which is z = 0
  fragment: 0.375,
  step: 0.375,       // walls grow by this; maximum gap between full water and the rim
  low: 0.375,        // small rims, tabs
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

// What tapping does. Mutable at runtime.
export const water = {
  fill: 3,           // seconds until a container is full, whatever its size
  clear: 0.4,        // share of the full depth below which water is see-through
};

// How grass grows, see generators/meadow.js. The shape and the order are made once, at the start.
export const grass = {
  triangle: 0.1,     // seconds a triangle takes to unfold
  pace: 3.5,         // screen units per second that the edge of the grass moves outwards
  reach: [0.7, 3.3], // least and most distance from the fountain, in screen units
  bumps: 2.5,        // width of the unevenness of its edge, in screen units
  melt: 2,           // how much nearby parts of a fountain fill the gaps between them
};
