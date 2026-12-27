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
- Flat colours from the small palette in `world/day.js`, lit by the hour (see Colour). No gradients, glow, textures,
  outlines or blur.
- Edges run along x and y (diagonal on screen). Organic things may add screen-horizontal and
  screen-vertical edges.
- Depth comes only from shadows: crisp, soft in strength, longer when taller. They follow the
  time of day.
- Dense little ornament against large areas of calm. When unsure, leave it empty.
- Precise, symmetrical architecture; slightly unruly pebbles, flowers, grass and clouds.
- Water is believable: it is held by something, stands at a height and flows downhill. No
  decorative water lines drawn on the ground.
- No interface or text on screen, apart from the studio while it is plugged in.

## Space

- **World units**: x runs down-right on screen, y runs down-left, z towards the viewer.
  Architecture is written with plain orthogonal coordinates and simply looks rotated by 45°.
- Compositions sit on whole units, details on 1/8. Pebbles and flowers may use 1/16.
- **Screen units**: `right = x - y`, `down = x + y`. Used by clouds and `view`, and in the
  original 1600×1200 screenshot one of them is exactly 10 pixels.
- **Height**: the ocean is z = 0, Sanctuary's surface 0.75. Named heights are in
  `engine/style.js`. Shadows are up to 6 screen units long per unit of height.

## How it works

| File | Role |
| --- | --- |
| `world/sanctuary.js` | What exists. Pure data, with a few `map`s for repetition |
| `world/day.js` | Every colour: the base, and the light of each moment. Also stars and ripples |
| `engine/day.js` | Turns the hour into colours, shadow, stars and ripples |
| `engine/color.js` | Colour maths (OKLab) |
| `engine/features.js` | The vocabulary: turns each feature type into geometry |
| `engine/geometry.js` | Pure 2D helpers: insets, strokes, triangulation, lattice fill |
| `engine/scene.js` | Collects triangles and shadow-casting walls, grouped into nodes |
| `engine/water.js` | What a tap does: fills a container or makes a ring |
| `engine/grass.js` | Unfolds grass once its fountain is full |
| `engine/renderer.js` | WebGL2 drawing and shadows |
| `engine/style.js` | The other artistic constants: wind, heights, sizes, water |
| `engine/camera.js` | Pan, pinch, wheel, glide, tap, initial framing |
| `generators/` | Random clouds; seeded stars and ripples, grass, pebble paths, flowers |
| `studio/` | Design tools, plugged in when needed |

**Colour** has two layers. Geometry stores a tone (`TONES` in `engine/day.js`), never a colour.
1. *Base*: the one true colour of each thing, as seen by day.
2. *Light*: one treatment per moment (dawn, golden, dusk, night), the same for every colour.
   Its tint lands mostly on pale, bright things, so grass stays green and water blue.

A moment has only a start; it blends in during the hour before.

Shadows are a deep version of the water. Clouds are plain white, mixed into the water's colour
by opacity (tops and bottoms of big clouds) or the shadow's colour (small shade clouds), so they
always read as reflections.

**Sun and moon** follow the moments: the sun rises in the east (right) when dawn begins, passes
straight overhead, and sets when dusk ends; then the moon does the same until dawn. Shadows start
long towards the left, vanish for a moment halfway, and end long towards the right. They fade in
and out within a few seconds at the horizon. A day takes 3 minutes.
Stars start coming out at dusk, are all out two hours into the night, and fade over its last two.
Each one slowly pulses to nothing and back.
**Ripples** are their daytime counterpart, as if a fish touched the ocean: a dot grows
into a thin square outline along x and y while it fades. All spread at one speed; bigger ones start
brighter and so last longer, as in real water. Small ones are more common. They become more frequent through dawn and rarer through
golden hour, with none from dusk to dawn.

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

**Containers** start empty, but every hollow basin holds water, never grass.
Their grey floors use the same tone as marble engravings and sit at island level unless raised
like the shallow basin in the heart of Sanctuary's cross fountain.
Walls grow in steps of 0.375 (`heights.step`). Full water sits below the rim by half the wall
height, up to one step, so low basins hold shallower water. Floors still draw over earlier
features, so a basin can stand inside another. Tabs should end where the inside begins, or the
floor cuts them.

**Tapping** a container fills it, always level, in the same time whatever its size; tapping it again
changes nothing. Every tap also makes a ripple, at the same speed as those that come by themselves
(`ripples` in `world/day.js`). In the ocean it is pale, has the same random sizes and passes under
islands. On marble, loose fragments included, it is blue and always the largest size. It spreads
in the sky over everything, including structures, shadows and water gaps between fragments.
Basin ripples start as a border inside the water outline. When another basin's water footprint
encloses it, the ripple blends further toward the pale ocean-ripple tone after crossing the rim,
based on how opaque that water is.
Tapping a solid pad inside a basin fills the basin around it; an inner basin
fills separately, even when tapped on its rim.
Dragging only ever moves the camera. The world keeps the default arrow cursor, even while dragging.

**Grass** grows from a fountain once *all* of its containers are full; the basins of each are listed in
`around` in the data. Lines on the meadow's edge push points
outwards into 45-90-45 triangles, each half a cell of the screen lattice (`generators/meadow.js`).
One uneven distance, made with smooth noise, decides both where it ends and when each point is
reached, so at every moment it looks like a smaller finished patch. Neighbouring points take turns
and gaps fill before they close: no jagged edges or holes on the way. The first triangles also
fill gaps between closely spaced rims. Shape and order are random, new on every visit, and made at the start: every triangle is already in the
buffers, folded up, and only its tip moves. Pace and reach are `grass` in `engine/style.js`.
It ignores the pebble path for now.

**Clouds** are reflections in the ocean: drawn first, so islands cover them, and they never cast
shadows. **Stars** are reflections too, behind the clouds. The whole sky is one repeating tile (`TILE` in `generators/clouds.js`) moved by `wind`.

**Nodes**: every feature is a node named by its path of ids, such as
`sanctuary/fountain-great`. Set `lift` and `shift` to move one without rebuilding. To animate,
change them and call `marble.invalidate()` every frame. With only wind and time passing, it draws at
30 frames a second.
In the browser console:

```js
marble.node('sanctuary/fountain-great').lift = 0.75;
marble.clock.hour = 19;
marble.invalidate();
```

## Authoring

A feature is `{ type, id, at, z, ... , features }`. `at` is relative to its parent; children of
an island stand on its surface. The types (`island`, `grass`, `engraving`, `basin`,
`fragments`, `pebbles`, `flowers`, `stars`, `clouds`, `ripples`) are documented where they are
defined, in `engine/features.js`.

- A new island is one more `island` in `features`; the renderer needs no changes.
- Authored and generated islands use the same rules. Keep engine behavior independent of Sanctuary's feature names and layout.
- Island corners can carry a mark: `'knot'` ties the engraved border around a small diamond,
  `'eye'` adds a dot. Edges next to a marked corner should be at least 2 units long.
- Outlines must not cross themselves.
- Prefer composing existing types. Add a type when the idea is new, not the arrangement.

**Random or seeded**: the owner wants generated things to be new on every visit, as clouds and grass
are (`Math.random`), so judge many outcomes and not one. The older ones, such as pebbles and stars, still
have a seed each, so changing one never disturbs another. Changing a generator changes everything made with it: look at the result.
Seeds in Sanctuary were found by searching for the closest match to the reference.

## Running and looking

```bash
npx serve marble                              # or any static server
node tools/marble-shot.cjs /tmp/shots         # all views
node tools/marble-shot.cjs /tmp/shots iphone  # just one
```

Always look at the screenshots, including close-ups, before calling visual work done. Add a
view to `shots` in the tool when working on a new place. The main device is an iPhone.

## The studio

`studio/` is a panel for designing inside the running world. So far it does the colours of the
day, stars (under Night) and ripples (under Base): templates, sliders for each colour layer, scrubbing through time. Sliders are painted with
the final colour on screen, and end slightly wild but never ugly. It is a collection of tools
to keep, not part of the world. It is unplugged now. To plug it in, add this
as the last line of `main.js`:

```js
import('./studio/studio.js');
```

Remove the line to unplug it, always before pushing to `main`; keep the folder. Nothing else may depend on it. While plugged in,
time stands still until play is pressed.

- `templates.js` holds the starting points, `controls.js` the sliders and their ranges.
- Every edit is kept in the owner's browser at once, so refreshing is safe. **Copy** gives a JSON of the changed values, which the
  owner pastes into the conversation: write them into `world/day.js`. After that, the code wins
  for the values that changed in it, and edits to anything else stay.
- `marble-shot.cjs` hides the panel, and fixes the clouds so that shots can be compared.
- Numbers snap to 0.05 and show two decimals (tint strength 0.01, tint whole degrees). Round
  numbers in `world/day.js` the same way.
- More subjects will come. It stays one studio; split it into modes only when needed.

## State and next steps

Done: engine, Sanctuary, drifting clouds, pan and zoom, day and night with stars and ripples, tapping
to fill containers and make rings, grass that grows from full fountains. The studio is there when colours need work.

Promising next:
1. Tune the pace of the grass with the owner.
2. Things that answer to water: flowers that open. They are away for now; their code stays, and
   their line in `world/sanctuary.js` is commented out.
3. Generative architecture, designed together with the owner (see the decisions below).
4. Islands expanding towards neighbouring ones.

## Decisions so far

- Colour is base and light, nothing else. Tweaking single colours per moment was built and
  dropped: the owner never needed it. Avoid settings that overlap; it must be clear which one to
  reach for.
- The palette in `world/day.js` was tuned by the owner by hand. Change it only when asked.
- Night is blue, dusk yellow and pink like real sunlight; grass stays green and water blue at
  every hour.
- Colours are designed with templates and sliders in the running world, not free colour pickers.
  Tools are plugged in and out by a code change, never by a query parameter.

- Simulated water (press and hold to pour, flowing, spilling over) was built and dropped: it
  worked, but was unsatisfying. One tap with one clear result is better. No overflowing.
- No decorative water lines. The original's thin channels were removed on purpose.
- No thin framed rectangles as structures; walls should have some body.
- The island starts dry and without grass. Where there is no fountain, nothing grows.
- Growing grass is as calm in outline as finished grass. Finished grass is slightly wild, not perfect.
- Grass dots are automatic: one on every even coordinate,
  the original game's grid, but only where a whole dot shows, once there is grass all around it.
- Clouds are reflections, so they pass under islands. They drift right for now, and
  their tops lean the way the wind blows. No spikes,
  parts joined at a point, square corners or long straight edges. Now and then a tiny puff floats
  beside a big one, which the owner likes.
- Many faint stars rather than fewer bright ones. Ripples stay rare.
- Everything stands on the ground (see Shadows). Good enough until something needs to float.
- Generated structures should be blocky and rule-based, never plainly random.
- The east meadow is empty on purpose. A generated courtyard with an aqueduct was tried there
  and dropped: design what goes there together with the owner. What worked technically was a
  grid of 1/8 unit cells, each with one height and a material, where water is a material whose
  height is its level, so leaks can be checked for.
- Islands may later grow towards neighbouring ones. Not yet.
