// The colours of the world and how they change through a day.
// Tuned with the studio (see MARBLE.md). Engine: engine/day.js.

export default {
  length: 180,       // seconds a whole day takes

  // What things look like in plain daylight.
  base: {
    water: '#76b5e1',
    marble: '#ffffff',
    grass: '#91e7a2',
    petal: '#e59ab5',
    pollen: '#fbe3c2',
    star: '#fff8e4',
    marks: 0.1,      // how dark engraved lines and dots in the grass are
  },

  // Reflections of stars, out from dusk until dawn.
  stars: {
    amount: 1,       // 1 is one in every 7 by 7 screen units
    pulse: 15.05,    // times a minute they come and go; each one a little faster or slower
    dimmest: 0.2,    // opacity at the height of a pulse: every star has its own,
    brightest: 0.4,  //   somewhere between these two
  },

  // Something touching the ocean, from dawn until dusk. They all spread at one speed. Bigger
  // ones start brighter and last longer, like real ones.
  ripples: {
    amount: 0.45,    // 1 is one every 50 seconds in every 7 by 7 screen units
    smallest: 1.5,   // width when it has faded, in world units; small ones are more common
    largest: 4.05,
    speed: 1.5,      // world units a second, from the centre outwards; also of rings on the ground
  },

  // A moment begins at hour `from`, after blending in during the hour before.
  // The sun rises when dawn begins and sets when dusk ends, an hour before night.
  //
  // `light` treats every colour the same way; without it, it is plain daylight.
  //   hue, strength   colour of the light, and how much of it lands on things
  //   brightness      1 leaves things as they are
  //   depth           above 1, dark things get darker than light ones
  //   vividness       1 leaves things as they are
  // The rest are opacities. Big clouds are white tops and bottoms, small ones only shade.
  moments: {
    dawn: {
      from: 6,
      light: { hue: 269, strength: 0.04, brightness: 0.9, depth: 1.05, vividness: 0.5 },
      shadowOpacity: 0.1, cloudTops: 0.25, cloudBottoms: 0.15, cloudShade: 0.05,
    },
    day: {
      from: 8,
      shadowOpacity: 0.1, cloudTops: 0.5, cloudBottoms: 0.3, cloudShade: 0.1,
    },
    golden: {
      from: 17,
      light: { hue: 84, strength: 0.05, brightness: 0.95, depth: 1.2, vividness: 1.15 },
      shadowOpacity: 0.1, cloudTops: 0.45, cloudBottoms: 0.3, cloudShade: 0.15,
    },
    dusk: {
      from: 18.5,
      light: { hue: 1, strength: 0.06, brightness: 0.9, depth: 1.35, vividness: 0.75 },
      shadowOpacity: 0.2, cloudTops: 0.5, cloudBottoms: 0.3, cloudShade: 0.2,
    },
    night: {
      from: 20.5,
      light: { hue: 264, strength: 0.09, brightness: 0.7, depth: 1.85, vividness: 0.65 },
      shadowOpacity: 0.3, cloudTops: 0.25, cloudBottoms: 0.15, cloudShade: 0.35,
    },
  },
};
