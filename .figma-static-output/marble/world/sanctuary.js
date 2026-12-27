// Sanctuary, the first island. This file says WHAT exists; engine/ decides how
// it looks. Feature types are documented in engine/features.js.
//
// World units: x runs down-right on screen, y runs down-left, z towards you.
// Architecture sits on whole units, with details on 1/8. The origin is near the
// middle of the island. Clouds and `view` use screen units instead: right, down.

const pool = (id, at, more) => ({ type: 'basin', id: `fountain-${id}`, at, size: 2.5, ...more });

export default {
  name: 'Sanctuary',

  view: {
    center: [-2, 6],              // preferred centre on a wide screen
    fit: [94, 120],               // always visible at the initial zoom, w × h
    focus: [-44, -46, 50, 47],    // never cropped by the initial framing
    bounds: 220,                  // how far one can wander
  },

  features: [
    // ── Ocean ────────────────────────────────────────────────────────────────
    // Reflections: they pass under the islands. Clouds are new on every visit.
    { type: 'stars', seed: 3 },
    { type: 'clouds' },
    { type: 'ripples', seed: 5 },

    // ── The island ───────────────────────────────────────────────────────────
    {
      type: 'island', id: 'sanctuary',
      outline: [
        [-24, -19, 'knot'], [-24, -12], [-28, -12], [-28, -8], [-26, -8], [-26, 2, 'knot'],
        [-22, 2], [-22, 18, 'knot'], [-16, 18], [-16, 24, 'knot'], [-10, 24], [-10, 26],
        [5, 26], [5, 30, 'eye'], [13, 30, 'eye'], [13, 22], [16, 22, 'knot'], [16, 18],
        [26, 18, 'knot'], [26, 1], [28, 1, 'eye'], [28, -7, 'eye'], [23, -7],
        [23, -19, 'knot'], [17, -19], [17, -23, 'knot'], [7, -23], [7, -27], [2, -27],
        [2, -25], [0, -25], [0, -24], [-12, -24, 'knot'], [-12, -20], [-17, -20], [-17, -19],
      ],
      features: [
        // Quiet marks in the marble near the southern corner.
        {
          type: 'engraving', id: 'flower-mark', at: [9, 26],
          loops: [[
            [-1, -1], [-0.375, -1], [0, -0.625], [0.375, -1], [1, -1], [1, -0.375],
            [0.625, 0], [1, 0.375], [1, 1], [0.375, 1], [0, 0.625], [-0.375, 1], [-1, 1],
            [-1, 0.375], [-0.625, 0], [-1, -0.375],
          ]],
          dots: [[0, 0]],
        },
        { type: 'engraving', id: 'seeds', dots: [[7, 20], [7, 22], [9, 22], [9, 24]] },

        // ── Upper court: a great pool, two crosses, six fountains ───────────
        pool('north', [-17, -11]),
        pool('north-west', [-17, -5]),
        pool('north-east', [-11, -11]),
        pool('west', [-11, 1]),
        pool('east', [-5, -5]),
        pool('south', [-5, 1]),
        ...[[-14, -8], [-8, -2]].map((at, i) => ({
          type: 'basin', id: `fountain-planter-${i + 1}`, at, size: 2, height: 0.75, fill: 'grass',
          tabs: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * 1.0625, y * 1.0625, 0.875]),
        })),
        {
          type: 'basin', id: 'fountain-great', at: [-11, -5], size: 4, height: 0.75,
          tabs: [[-2.0625, 2.0625, 0.875], [2.0625, -2.0625, 0.875]], pads: [[0, 0]],
        },

        // ── Pebble path ─────────────────────────────────────────────────────
        { type: 'pebbles', id: 'path', line: [[-4, 2], [-4, 14]], seed: 283103 },
        // Flowers are away for now and will come back:
        // { type: 'flowers', id: 'path-flowers', line: [[-4, 2], [-4, 14]], seed: 1054209 },

        // ── Lower court ─────────────────────────────────────────────────────
        pool('lower-north', [-3, 15]),
        pool('lower-south', [1, 19]),
        {
          type: 'basin', id: 'fountain-lower', at: [-1, 17], size: 3, height: 0.75,
          tabs: [[-1.5625, 1.5625, 0.875], [1.5625, -1.5625, 0.875]], pads: [[0, 0]],
        },

        // ── The cross ───────────────────────────────────────────────────────
        pool('cross-north', [7, 1]),
        pool('cross-south', [15, 9]),
        pool('cross-west', [7, 9]),
        pool('cross-east', [15, 1]),
        {
          type: 'basin', id: 'fountain-cross', at: [11, 5], height: 0.75,
          outline: [
            [-3.5, -3.5], [-0.5, -3.5], [-0.5, -2.5], [0.5, -2.5], [0.5, -3.5], [3.5, -3.5],
            [3.5, -0.5], [2.5, -0.5], [2.5, 0.5], [3.5, 0.5], [3.5, 3.5], [0.5, 3.5],
            [0.5, 2.5], [-0.5, 2.5], [-0.5, 3.5], [-3.5, 3.5], [-3.5, 0.5], [-2.5, 0.5],
            [-2.5, -0.5], [-3.5, -0.5],
          ],
          pads: [[-2, -2], [2, -2], [2, 2], [-2, 2]],
        },
        {
          type: 'basin', id: 'fountain-cross-heart', at: [11, 5], size: 2.5, height: 0.75,
          fill: 'grass',
        },

        // ── Corner well ─────────────────────────────────────────────────────
        {
          type: 'basin', id: 'fountain-corner', at: [24, -3], size: 2, height: 0.75,
          tabs: [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([x, y]) => [x * 1.0625, y * 1.0625, 0.875]),
        },

        // ── Grass: one meadow for each fountain, grown when all of it is full ─
        // New shapes on every visit.
        {
          type: 'grass', id: 'upper-meadow',
          around: [
            'fountain-great', 'fountain-planter-1', 'fountain-planter-2', 'fountain-north',
            'fountain-north-west', 'fountain-north-east', 'fountain-west', 'fountain-east',
            'fountain-south',
          ],
        },
        {
          type: 'grass', id: 'lower-meadow',
          around: ['fountain-lower', 'fountain-lower-north', 'fountain-lower-south'],
        },
        {
          type: 'grass', id: 'cross-meadow',
          around: [
            'fountain-cross', 'fountain-cross-heart', 'fountain-cross-north',
            'fountain-cross-south', 'fountain-cross-west', 'fountain-cross-east',
          ],
        },
        { type: 'grass', id: 'corner-meadow', reach: [1.5, 3.3], around: ['fountain-corner'] },
      ],
    },

    // ── Satellite: a single engraved tile ────────────────────────────────────
    {
      type: 'island', id: 'satellite', at: [33, -3], border: false,
      outline: [[-4, -4], [4, -4], [4, 4], [-4, 4]],
      features: [
        {
          type: 'engraving', id: 'satellite-glyph',
          loops: [
            // Eight-pointed star.
            [
              [-3, 0], [-2, -1], [-2, -2], [-1, -2], [0, -3], [1, -2], [2, -2], [2, -1],
              [3, 0], [2, 1], [2, 2], [1, 2], [0, 3], [-1, 2], [-2, 2], [-2, 1],
            ],
            // Eyes on its points.
            [[-3, -3], [-2, -3], [-2, -2], [-3, -2]], [[2, -3], [3, -3], [3, -2], [2, -2]],
            [[2, 2], [3, 2], [3, 3], [2, 3]], [[-3, 2], [-2, 2], [-2, 3], [-3, 3]],
            // Squares within squares.
            [[-1.625, 0], [0, -1.625], [1.625, 0], [0, 1.625]],
            [[-1, 0], [0, -1], [1, 0], [0, 1]],
            [[-2.375, 0], [-2, -0.375], [-1.625, 0], [-2, 0.375]],
            [[1.625, 0], [2, -0.375], [2.375, 0], [2, 0.375]],
            [[-0.375, -2], [0, -2.375], [0.375, -2], [0, -1.625]],
            [[-0.375, 2], [0, 1.625], [0.375, 2], [0, 2.375]],
          ],
          dots: [
            [-2.5, -2.5, 0.375], [2.5, -2.5, 0.375], [2.5, 2.5, 0.375], [-2.5, 2.5, 0.375],
          ],
          fills: [[[-0.375, 0], [0, -0.375], [0.375, 0], [0, 0.375]]],
        },
      ],
    },

    // ── Shards of marble around the coast: x, y, width. Clockwise from the west.
    {
      type: 'fragments', id: 'shards',
      items: [
        [-19.4375, 18.5625, 0.375], [-20.375, 18.75, 0.75], [-22.5625, 6.8125, 0.375],
        [-22.75, 5.75, 0.75], [-23.8125, 5.5625, 0.375], [-22.875, 4.5, 1], [-23, 3, 1.25],
        [-24.3125, 2.6875, 0.625], [-26.6875, -7.3125, 0.625], [-29, -10, 1.25],
        [-26.75, -12.75, 0.75], [-25.1875, -13.1875, 1.625], [-26.0625, -14.5625, 0.375],
        [-24.875, -14.875, 1], [-17.6875, -19.6875, 0.625], [-14.1875, -20.5625, 0.375],
        [-13, -21, 1.25], [-12.75, -22.375, 0.75], [-9.8125, -24.5625, 0.375],
        [-8.75, -24.875, 1], [-7.375, -27.625, 0.75], [-6.5625, -25.5625, 2.375],
        [-7.1875, -28.5625, 0.375], [-6.3125, -27.4375, 0.625], [-4.375, -25, 1.25],
        [-4.25, -26.5, 1], [-3.0625, -24.6875, 0.625], [-2.0625, -27.0625, 0.625],
        [-1.375, -25.375, 2], [1.3125, -25.6875, 0.625], [3.4375, -27.5625, 0.375],
        [4.375, -27.75, 0.75], [5.4375, -27.5625, 0.375], [7.5625, -25.0625, 0.375],
        [7.875, -23.875, 1], [9.25, -23.75, 0.75], [10.9375, -26.0625, 0.625],
        [11, -24.375, 2], [12.6875, -23.6875, 0.625], [13.5625, -23.5625, 0.375],
        [17.5625, -22.4375, 0.375], [17.75, -21.375, 0.75], [18, -20, 1.25],
        [19.5, -19.875, 1], [20.5625, -19.5625, 0.375], [23.5625, -11.8125, 0.375],
        [24, -10.625, 1.25], [25.3125, -10.3125, 0.625], [24.375, -8.375, 2],
        [26.25, -7.75, 0.75], [27.1875, -7.5625, 0.375], [28.1875, 1.5625, 0.375],
        [27, 2, 1.25], [26.6875, 3.3125, 0.625], [27.8125, 4.4375, 0.375],
        [26.75, 4.375, 0.75], [26.5625, 5.4375, 0.375], [20.5625, 18.5625, 0.375],
        [19.625, 18.75, 0.75], [17.5625, 19.5625, 2.375], [17.8125, 21.4375, 0.375],
        [16.75, 21.625, 0.75], [16.375, 23, 1.25], [16.4375, 24.1875, 0.375],
        [14.375, 23.375, 2], [14.8125, 26.5625, 0.375], [13.875, 25.25, 1],
        [13.75, 26.625, 0.75], [13.5625, 27.5625, 0.375], [4.4375, 28.1875, 0.375],
        [4, 27, 1.25], [2, 27.375, 2], [1.1875, 28.9375, 0.375], [0.3125, 27.9375, 0.375],
        [0.125, 26.875, 0.75], [-0.9375, 26.8125, 0.625], [-10.875, 24.875, 1],
        [-16.5625, 22.4375, 0.375], [-16.6875, 21.5625, 0.625], [-17.5625, 21.4375, 0.375],
        [-17.5625, 19.5625, 2.375],
      ],
    },
  ],
};
