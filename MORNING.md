# Good morning

Tavi's Dream is built and playable: all eight stages, now five dreams, one seamless loop.

## If it will not start
The game now shows a **problem report** on screen when something fails, with a Copy button. Paste it to Claude. You can
also open it from the menu. It stays on your phone; nothing is sent. It plays inside the Claude app, but
Chrome itself is better: fullscreen, sideways play and gamepads may be blocked in the app.

## How to play
Open `docs/index.html` in Chrome, phone on its side, and tap **Dream**. It needs no internet.

| Move | Touch | Keys | Gamepad |
|---|---|---|---|
| Run, steer | left side: drag | WASD | left stick |
| Look | right side: drag | click, then mouse | right stick |
| Jump, flap; hold to glide | jump | Space | A |
| Dive, ski; hold to swim into anything | dive | Shift | X |
| Somersault; hold near a glowing hook to swing | tail | E | Y |
| Curl and bounce; makes the ground bouncy | curl | C | B |

Fall into the volcano, hold Dive into the dragon's eye, keep going down through the crystal, then ski the slope to the
big ramp. It throws you up into the night, above **Moonmilk Garden**: bounce on the mushrooms, leap
between the hanging drops, then dive through the pool in the middle. You land on a cake in **Sugar Spiral**: ski the
rainbow slide through the candy arch, then drop through the hole in the mint fields to fall back into the volcano.
**Menu > Go to** jumps straight to any dream.
**Menu** has quality, sound, a calmer camera, and Tavi's test room (rotate, change colour, trigger every move).

## What works (tested in a headless browser)
- A full lap through all five dreams, and most of a second, by a scripted player: no stuck spots, camera clips or errors.
- 45 automated tests, including ten simulated minutes of random button mashing.
- Every move, through real physics, in the test room. I looked at screenshots of each pose.
- Simulated touch (steering and jumping together), keyboard, and a simulated gamepad.
- Menu, saved settings, all three quality levels, and turning the phone upright.
- Sound, by measurement: no clipping, no gaps, stays in key.

## What I could not test
- **Speed on a real phone.** Game logic is light (under 0.5 ms a frame on average, even with the processor slowed four times) and scenes
  are modest (up to about 155,000 triangles, under 30 draw calls), but the graphics chip is the real question. Auto
  quality should adapt. If it stutters, choose Low.
- **How the two new dreams feel.** The first three have been played on a phone and liked; these have not yet.
- A real controller, real thumbs, and any browser other than Chromium.

## What's weak
- **Feel is tuned by numbers, not by hand.** Expect to want changes. They all sit in one table, `FEEL`, in
  `src/sim/player.ts`.
- Tavi is still small on screen at high speed, and seen mostly from behind, so the face is easy to miss.
- The curled-up pose is a bit tangled, and arms can cut into ears in it.
- The pale sky and cloud stretches between dreams are plain.
- Crystal reflections are subtle, and only on High.
- The slope still has little variety off the main line.

## Next three improvements
1. **A feel pass with you.** Play ten minutes on your phone and tell me what is floaty, slow or annoying.
2. **Show Tavi's face more:** a gentle camera drift to the front when idle, gliding or launching.
3. **More places:** another dream or two, and a side route on the slope.
