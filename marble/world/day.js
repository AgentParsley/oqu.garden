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
    marks: 0.103,    // how dark engraved lines and dots in the grass are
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
  // Stars need no settings: they come out from dusk until two hours into the night.
  moments: {
    dawn: {
      from: 6,
      light: { hue: 269, strength: 0.043, brightness: 0.876, depth: 1.067, vividness: 0.513 },
      shadowOpacity: 0.1, cloudTops: 0.25, cloudBottoms: 0.147, cloudShade: 0.061,
    },
    day: {
      from: 8,
      shadowOpacity: 0.102, cloudTops: 0.502, cloudBottoms: 0.302, cloudShade: 0.1,
    },
    golden: {
      from: 17,
      light: { hue: 84, strength: 0.047, brightness: 0.94, depth: 1.187, vividness: 1.155 },
      shadowOpacity: 0.12, cloudTops: 0.448, cloudBottoms: 0.3, cloudShade: 0.151,
    },
    dusk: {
      from: 18.5,
      light: { hue: 1, strength: 0.058, brightness: 0.886, depth: 1.326, vividness: 0.731 },
      shadowOpacity: 0.18, cloudTops: 0.5, cloudBottoms: 0.3, cloudShade: 0.2,
    },
    night: {
      from: 20.5,
      light: { hue: 264, strength: 0.088, brightness: 0.712, depth: 1.852, vividness: 0.645 },
      shadowOpacity: 0.3, cloudTops: 0.248, cloudBottoms: 0.15, cloudShade: 0.35,
    },
  },
};
