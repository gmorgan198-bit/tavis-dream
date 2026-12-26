# Decision log

Choices made without asking, newest stage last.

## Stage 1: planning
- **Signed distance field for the world.** "Swim through solid surfaces" is a core move, so inside and
  outside must both be well defined everywhere. No physics library needed.
- **Four buttons.** Skiing and bouncy ground share buttons with Dive and Curl to keep touch buttons large.
- **The volcano's crater floor is the dragon's eye.** It joins dreams 1 and 2 physically, with no portal effect.
- **The loop wrap is hidden in cloud.** Position shifts, while velocity, camera and particles carry on.
- **No true ray tracing**, as asked. Reflections are analytic sky plus an optional small cube map.
- **Single-file build uses a 20-line Vite plugin** instead of another dependency.
- **Pushes were refused** (HTTP 403: the Claude GitHub App is not installed on this repository). Every stage is
  still committed locally and the push is retried each time. See MORNING.md for the fix.

## Stage 2: movement
- **Dive is the "go through things" verb.** Hold it into any surface to swim inside; release and Tavi is steered
  out with a leap. Too deep also steers out, so there is no way to be trapped.
- **Curling onto the ground is what makes it bouncy** (a patch lasting 14 s). No extra button needed.
- **Overspeed fades slowly instead of being clamped**, so speed won from a dive or slope is kept.
- **Camera never rolls**, turns at a limited rate, and leaves the view alone if you run towards it.
- The camera may enter solids only while Tavi swims in one; a soft window keeps Tavi visible.
- All feel numbers sit in one `FEEL` table in `src/sim/player.ts`.

## Stage 3: Tavi and the test room
- **One mesh from a distance field** (about 14k vertices), skinned automatically by nearness to bones. Tests check it
  is a single closed surface.
- **Eyes are painted in the skin shader**, not separate balls: crisp at any distance, and lids are free.
- **Poses are plain numbers with hand and foot targets**, so any two can be blended without breaking a limb.
- **Ears grow while gliding.** Dream logic beats anatomy.
- **The test room plays real physics.** Each button runs scripted input through the actual game, not canned clips.
- No mouth: feeling is carried by eyes, ears, trunk and tail.

## Stage 4: volcano
- **Tavi's colours contrast with each dream** as well as match it: gold on coral rock. Red on red vanished.
- Occlusion and sun shadow are baked per vertex from the distance field at load. No realtime shadow maps.
- The eye tracks Tavi, widens when close, and only blinks when Tavi is far away.
- Falling off any landscape edge meets a soft wind that lifts Tavi home. No resets.
- When the camera is cramped it rises instead of crowding in on Tavi.

## Stage 5: the dragon's eye
- **The dream is inside the eyeball**, so the cornea is both the volcano's floor and this dream's skylight.
- **Crystal is `swim: 'auto'`**: Tavi slips in without a button. Rock needs Dive held.
- Seen from inside, crystal becomes stained glass panes: a surface to look at beats plain fog.
- Bug found by test: reversing exactly straight up could not turn Tavi. Fixed in `turnTowards`.

## Stage 6: cubist slope and loop
- **Physics uses the exact drawn facets**, but bends speed along them so facet edges never cost momentum.
- The ski line is painted pale so the way down always reads; saturated colour lives on the walls.
- Swings, ramps and castles sit on the natural line. All can be ignored.
- **The loop needs no portal.** The kicker throws Tavi into a wind column; the wrap happens in cloud that is
  fully opaque on both sides, and a test checks that.
- Edge winds get stronger the further out Tavi goes, so holding forward cannot escape the world.

## Stage 7: effects
- Layers, in the order they are drawn: world shaders, reflections, motes and bursts, trails, glow, then grading,
  paper grain and vignette.
- **Reflections are a tiny mirror cube seen from Tavi**, one face refreshed per frame, used by crystal and the eye.
  High quality only. They are approximate, not ray traced.
- **Glow threshold depends on the art style.** The cubist dream's pale paper ground burnt out with the shared one.
- Trails were bold at first and looked like strings. Thinner and fading sooner reads as speed.
- **Auto quality starts at medium and adapts** (`src/core/quality.ts`): down fast, up slowly, and it never retries a
  level that proved too heavy, so the picture does not flicker between two.

## Stage 8: sound, polish, performance
- **Music never loops.** Chords drift through the recipe's scale, and Tavi's speed decides how busy and bright it is.
  Move sounds use the same chord, so playing well sounds like joining in.
- Liquid and solid ground muffle everything. Wind, water and snow follow speed.
- **Sound was measured, not heard**: rendered offline and checked for clipping, silence and staying in key.
- The camera moved about 15% closer, because Tavi was too small on a phone.
- Landing rings tint pale ground instead of lighting it, which had burnt white patches into the cubist slope.
- Tavi's colour wave blends to its glow colour instead of adding light, for the same reason.
- Low quality draws straight to the screen with no glow pass. Its colours are slightly brighter as a result.

## After the first morning: "it won't let me play"
- **Starting waited for fullscreen to answer.** Where it never does, the first frame stayed frozen. It no longer waits.
- Failures were silent. A problem report, written in old-style JavaScript inside `index.html`, now shows them even
  if the game itself cannot load. It stays on the device.
- Phones that refuse fast graphics or the glow buffers now fall back instead of stopping.
- `scripts/trouble.mjs` fakes each of these failures.
- **The cause, from the player's report:** the game was opened inside the Claude app, whose frame blocks gamepads, and
  asking for one there is an error on every frame. The game now carries on without. A test plays in a frame with every
  optional browser feature blocked, and it fails without the fix.

## Two new dreams: Moonmilk Garden and Sugar Spiral
- Movement was praised, so **no movement number changed**. The new places are built around moves that already feel good.
- They sit between the slope and the volcano, in the same tall space: still no loading screens, still one loop.
- **Moonmilk Garden** (night, light gravity): springy glowing mushrooms, water drops to leap between, jellyfish that drift
  aside, lawns that light up underfoot, and a moon asleep in the sky. The way on is through the pool in the middle.
- **Sugar Spiral** (morning): a cake to land on, a rainbow half-pipe nearly 1.3 km long, candy-cane swings, and two jelly
  whales Tavi can swim through. The cake has no hole, so nobody falls past the slide by accident.
- Stepping off a new island is allowed: it is a short cut to the next dream, not a mistake.
- New building blocks for later dreams: floating isles, slides, hanging water, small plants, jellyfish, five surfaces.
- The menu can jump to any dream, and each dream's name drifts by on arrival.
- `src/sim/guide.ts` knows the way round. Tests and the browser play-through share it.

## Four more dreams and the big effects: Pocket Planets, Cloud Library, Neon Pixel Ocean, Kaleido Blossom
- **No movement number changed** here either.
- **Running round planets.** Movement and camera still believe "up" is up. The planet scene is turned underneath Tavi
  instead (`World.align`), so a planet handles exactly like flat ground. The sky and sun turn with it. Outside that dream
  this is switched off and costs nothing.
- Star lanes are the same wind that carries Tavi elsewhere, pointed from planet to planet. A ring marks where to step in.
- Inside the water planet the scene holds still, because "down" flips at the centre. It settles once Tavi leaps out.
- **The ocean** is solid ground that moves: run on top, hold Dive to go under, let go to float up. The same wave formula
  drives the physics and the picture. "Odeon ocean" in the request was read as "neon ocean".
- **Pixel look** is a last step over the whole picture: big square pixels, few colours, ordered dither, faint scan lines.
  All pixel pictures are original, typed as rows of letters in the recipe.
- **Kaleidoscope** in three places: the clouds between dreams, glass wheels in the Blossom sky, and mirrored screen edges
  there. The middle of the picture stays true, so steering is never affected. Calm camera switches the folding off.
- On Low quality these two effects run as one cheap pass with no glow. If a chip cannot draw off-screen, they are skipped.
- Dream shapes are hidden inside thick cloud, so nothing shows as a flat outline against the kaleidoscope.
- Shaders are now prepared while loading, so meeting a new dream should not hitch.
