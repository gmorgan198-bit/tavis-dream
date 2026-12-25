# Good morning

Tavi's Dream is built and playable: all eight stages, three dreams, one seamless loop.

## One thing needs you first
**Nothing has reached GitHub.** Every push was refused (error 403) because the Claude GitHub App is not installed on
this repository. All the work is committed, stage by stage, but only in the temporary workspace and in the two files
sent to you in chat. To fix it, either:
- install the app at https://github.com/apps/claude/installations/select_target, pick this repository, then ask me to
  push while this session is still alive; or
- on a computer, inside a clone of the repository: `git fetch /path/to/tavis-dream.bundle claude/funny-archimedes-wtiy6l:claude/funny-archimedes-wtiy6l`,
  then `git push origin claude/funny-archimedes-wtiy6l`.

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
big ramp. It throws you back into the sky. A lap takes a little over a minute if you hurry. There is no need to.
**Menu** has quality, sound, a calmer camera, and Tavi's test room (rotate, change colour, trigger every move).

## What works (tested in a headless browser)
- Two full laps by a scripted player: no stuck spots, camera clips or errors.
- 38 automated tests, including ten simulated minutes of random button mashing.
- Every move, through real physics, in the test room. I looked at screenshots of each pose.
- Simulated touch (steering and jumping together), keyboard, and a simulated gamepad.
- Menu, saved settings, all three quality levels, and turning the phone upright.
- Sound, by measurement: no clipping, no gaps, stays in key.

## What I could not test
- **Speed on a real phone.** Game logic is light (under 0.5 ms a frame on average, even with the processor slowed four times) and scenes
  are modest (up to about 114,000 triangles, under 30 draw calls), but the graphics chip is the real question. Auto
  quality should adapt. If it stutters, choose Low.
- **How it feels, and how it sounds.** No person has played or heard it.
- A real controller, real thumbs, and any browser other than Chromium.

## What's weak
- **Feel is tuned by numbers, not by hand.** Expect to want changes. They all sit in one table, `FEEL`, in
  `src/sim/player.ts`.
- Tavi is still small on screen at high speed, and seen mostly from behind, so the face is easy to miss.
- The curled-up pose is a bit tangled, and arms can cut into ears in it.
- The pale sky and cloud stretches between dreams are plain.
- Crystal reflections are subtle, and only on High.
- The slope is the longest dream but has the least variety off the main line.

## Next three improvements
1. **A feel pass with you.** Play ten minutes on your phone and tell me what is floaty, slow or annoying.
2. **Show Tavi's face more:** a gentle camera drift to the front when idle, gliding or launching.
3. **Fill the in-between:** things to fly around in the sky and cloud, and a side route on the slope.
