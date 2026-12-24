# Marble

An ever-growing universe of white marble islands, water and geometric gardens, seen from
straight above. A personal, long-term work of art, built mostly through conversations with
coding agents. It lives in `marble/`, is served at `/marble/`, and depends on nothing else.

Read this before changing anything. Keep it current and short.

## Vision

Somewhere between Disneyland, Meow Wolf and a jewelry box: beautiful, mysterious, peaceful,
intricate, alive. Visitors wander, touch things and discover. No goals or scores. Eventually:
water that flows by the real geometry of the world, plants that grow where it goes,
architecture that unfolds, glyphs that mean something, many islands with their own ideas.

The agent is an artistic collaborator as well as an engineer. The owner wants to find things
in this world that they did not consciously design.

## Visual rules

The reference is a screenshot of the owner's old, unfinished game. The first island,
Sanctuary, is a reconstruction of it.

- Straight-down orthographic view. Never isometric, never visible side walls.
- Flat colours from the small palette in `engine/style.js`. No gradients, glow, textures,
  outlines or blur.
- Edges run along x and y (diagonal on screen). Organic things may add screen-horizontal and
  screen-vertical edges.
- Depth comes only from shadows: crisp, black at 5%, falling to the right, longer when taller.
- Dense little ornament against large areas of calm. When unsure, leave it empty.
- Precise, symmetrical architecture; slightly unruly pebbles, flowers, grass and clouds.
- Water is believable: it is held by something, stands at a height and flows downhill. No
  decorative water lines drawn on the ground.
- No interface or text on screen.

## Space

- **World units**: x runs down-right on screen, y runs down-left, z towards the viewer.
  Architecture is written with plain orthogonal coordinates and simply looks rotated by 45°.
- Compositions sit on whole units, details on 1/8. Pebbles and flowers may use 1/16.
- **Screen units**: `right = x - y`, `down = x + y`. Used by clouds and `view`, and in the
  original 1600×1200 screenshot one of them is exactly 10 pixels.
- **Height**: the ocean is z = 0, Sanctuary's surface 0.75. Named heights are in
  `engine/style.js`. One unit of height casts a shadow one screen unit long.

## How it works

| File | Role |
| --- | --- |
| `world/sanctuary.js` | What exists. Pure data, with a few `map`s for repetition |
| `engine/features.js` | The vocabulary: turns each feature type into geometry |
| `engine/geometry.js` | Pure 2D helpers: insets, strokes, triangulation, lattice fill |
| `engine/scene.js` | Collects triangles and shadow-casting walls, grouped into nodes |
| `engine/renderer.js` | WebGL2 drawing and shadows |
| `engine/style.js` | Every artistic constant: palette, light, wind, heights, sizes |
| `engine/camera.js` | Pan, pinch, wheel, glide, initial framing |
| `generators/` | Seeded clouds, pebble paths, flowers |

**Shadows are computed, never drawn by hand.** Depth is height. Each wall (`scene.walls`)
sweeps a ramp from its top edge down to the ocean along the light; where a ramp is above a
surface, that surface is in shade. Shaded pixels are marked in the stencil buffer and darkened
once, so shadows never add up. This happens on the GPU every frame, so moving the light or a
structure just works, and edges stay sharp at any zoom. Chosen over Canvas 2D because clipping
shadows to surfaces of different heights is awkward there and slow to animate, and over shadow
maps because those blur or shimmer.

Everything stands on the ground: walls have no underside, so nothing floats and no light passes
under a bridge. A deliberate simplification.

**Coplanar surfaces**: whatever comes later in the data lies on top.

**Digging**: a basin with `sunk` opens a dry hole in the ground and in any pool it stands in.

**Clouds** are reflections in the ocean: drawn first, so islands cover them, and they never cast
shadows. The whole sky is one repeating tile (`TILE` in `generators/clouds.js`) moved by `wind`.

**Nodes**: every feature is a node named by its path of ids, such as
`sanctuary/fountain-great`. Set `lift` and `shift` to move one without rebuilding. To animate,
change them and call `marble.invalidate()` every frame. With only the wind blowing, it draws at
30 frames a second.
In the browser console:

```js
marble.node('sanctuary/fountain-great').lift = 0.75;
marble.light.angle = 60;
marble.invalidate();
```

## Authoring

A feature is `{ type, id, at, z, ... , features }`. `at` is relative to its parent; children of
an island stand on its surface. The types (`island`, `grass`, `engraving`, `basin`,
`fragments`, `pebbles`, `flowers`, `cloud`, `clouds`) are documented where they are
defined, in `engine/features.js`.

- A new island is one more `island` in `features`; the renderer needs no changes.
- Island corners can carry a mark: `'knot'` ties the engraved border around a small diamond,
  `'eye'` adds a dot. Edges next to a marked corner should be at least 2 units long.
- Outlines must not cross themselves.
- Prefer composing existing types. Add a type when the idea is new, not the arrangement.

**Seeds**: every generated feature has its own, so changing one never disturbs another. Never
use `Math.random`. Changing a generator changes everything made with it: look at the result.
Seeds in Sanctuary were found by searching for the closest match to the reference.

## Running and looking

```bash
npx serve marble                              # or any static server
node tools/marble-shot.cjs /tmp/shots         # all views
node tools/marble-shot.cjs /tmp/shots iphone  # just one
```

Always look at the screenshots, including close-ups, before calling visual work done. Add a
view to `shots` in the tool when working on a new place. The main device is an iPhone.

## State and next steps

Done: engine, Sanctuary, drifting clouds, pan and zoom. No simulation or interaction with the world yet.

Promising next:
1. Water: fill levels per basin, overflow downhill, spill into the ocean.
2. Touch: find the node under a finger; the first fountain that answers.
3. Grass that grows outwards from water, later (`fillLattice` is ready for it).
4. Generative architecture, designed together with the owner (see the decisions below).
5. Islands expanding towards neighbouring ones.

## Decisions so far

- No decorative water lines. The original's thin channels were removed on purpose.
- No thin framed rectangles as structures; walls should have some body.
- Grass is authored for now, not grown. Its dots are automatic: one on every even coordinate,
  the original game's grid, but only where a whole dot shows.
- Clouds are reflections, so they pass under islands. They drift right for now.
- Everything stands on the ground (see Shadows). Good enough until something needs to float.
- Generated structures should be blocky and rule-based, never plainly random.
- The east meadow is empty on purpose. A generated courtyard with an aqueduct was tried there
  and dropped: design what goes there together with the owner. What worked technically was a
  grid of 1/8 unit cells, each with one height and a material, where water is a material whose
  height is its level, so leaks can be checked for.
- Islands may later grow towards neighbouring ones. Not yet.
