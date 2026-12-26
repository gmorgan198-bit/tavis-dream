import { slopeMid } from '../dreams/places';
import { HELTER } from '../dreams/sugar';
import type { Player } from './player';
import type { World } from './world';

/** Knows the simplest way round all the dreams. The automated tests play with it. */
export function guide(w: World, p: Player, yaw: number) {
  const P = p.pos, z = w.dreamAt(P), r = Math.hypot(P.x, P.z);
  let tx = 0, tz = 0, still = r < 3, dive = z === 1;
  if (z === 2) { tx = slopeMid(P.z + 25); tz = P.z + 25; still = false; }
  if (z === 3) dive = w.inLiquid(P) && r < 36;
  if (z === 4 && P.y > 940) {
    still = false;
    if (r < 60) { tx = HELTER.R; tz = 5; }
    else { const a = Math.atan2(P.z, P.x) + 0.3; tx = Math.cos(a) * HELTER.R; tz = Math.sin(a) * HELTER.R; }
  }
  const a = Math.atan2(tx - P.x, tz - P.z) - yaw;
  return { x: still ? 0 : -Math.sin(a), y: still ? 0 : Math.cos(a), jump: false, dive, tail: false, curl: false };
}
