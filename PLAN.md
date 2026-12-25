# Tavi's Dream: plan

A free-exploration dream. No goal, no enemies, no score, no death. The game is the feeling of moving.
Priority order: **movement feel > visuals > amount of content**.

## The idea in one picture

All three dreams share one vertical space, so the loop is a real place rather than three levels:

```
 y  620   thick cloud  <──────────────────────────────┐ (hidden wrap: position shifts,
          sky fall, drifting islets, updraughts        │  speed and camera are kept)
 y    0   crater floor = the DRAGON'S EYE              │
 y  -70   inside the eyeball: glowing liquid           │
 y -110   the lens: solid iridescent crystal           │
 y -200   thick cloud                                  │
 y -330   cubist ski slope, 1 km long ─► kicker ─► skylift
```

## Art direction

One hand, three moods. Every surface carries fine flowing **dream threads**, engraved contour lines like
a fingerprint or woodcut. Shadows change *hue* instead of going black, and distance dissolves into the
exact colour of the sky behind it.

| Dream | Style | Palette |
|---|---|---|
| Emberfall | ink-wash rock strata, glowing seams | plum, coral, saffron |
| The Dragon's Eye | oil-film and stained glass | deep teal, violet, mint, rose |
| Slope of Many Sides | flat shards, hatching, several viewpoints at once | ochre, brick, ultramarine, bone |

## Architecture

- `sim/` is pure logic with no rendering. The world is a **signed distance field**: one function answers
  "how far is the nearest surface?". Collision, camera avoidance, baked shading and swimming *inside*
  solids all use that same answer, so they cannot disagree.
- `dreams/` holds data recipes: palette, art style, gravity, materials, features. The engine reads them.
- `tavi/` builds one skinned mesh from a smooth distance field, plus procedural poses and spring chains.
- `gfx/` has shaders, builders for each feature kind, particles and post-processing.
- `audio/`, `ui/`, `core/` (input, maths).

Physics runs at a fixed 120 Hz and is interpolated, so feel does not depend on frame rate.

## Moves on four buttons

| | tap | hold |
|---|---|---|
| **Jump** | jump, second ear-flap jump | glide on ears |
| **Dive** | dive in air, ski on ground | swim into whatever you hit, solid or not |
| **Tail** | somersault | swing from a nearby hook, release to somersault |
| **Curl** | ground turns bouncy | roll and bounce as a ball |

## Stages, and when each visual effect arrives

| # | Stage | Visual effects added |
|---|---|---|
| 1 | This plan | none |
| 2 | Movement in a plain test world | sky gradient, sky-matched fog, contact shadow |
| 3 | Tavi and the test room | soft skin shading, painted eyes, nose-to-tail colour ripple, squash and stretch |
| 4 | Volcano | baked occlusion and sun shadow, strata, glowing seams, dragon eye |
| 5 | Dragon | liquid light, caustics, thin-film crystal, see-through view inside solids |
| 6 | Cubist slope and loop | shard shading, hatching, ink edges, quilted bouncy ground, cloud wrap |
| 7 | Effects in layers | (a) surface ripples, (b) glow, (c) particles and trails, (d) reflections, (e) grading |
| 8 | Sound, polish, performance | adaptive resolution, quality toggle |

## Budget for a mid-range Android phone

Under 100 draw calls, under 250k triangles, no realtime shadow maps, half-resolution glow, no per-frame
allocation in the hot path, and resolution that lowers itself when frames run long.

## Testing, each stage

1. `npm run build`: type check and single-file build.
2. `npm test`: headless physics, world, camera, recipe and loop tests.
3. `npm run play`: headless Chromium at phone size, scripted input, screenshots I look at.
