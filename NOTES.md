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
