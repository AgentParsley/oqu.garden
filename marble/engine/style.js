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
