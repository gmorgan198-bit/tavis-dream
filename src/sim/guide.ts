import { Vector3 } from 'three';
import { slopeMid } from '../dreams/places';
import { HELTER } from '../dreams/sugar';
import type { Player } from './player';
import type { World } from './world';

const foot = new Vector3();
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
  if (z === 5) {
    // Run to the foot of the star lane that leaves this planet, then let it carry Tavi.
    const [home, d] = w.nearestPlanet(w.truth(P)), l = home && d < 40 ? w.lanes.find((q) => Math.abs(q.a.distanceTo(home.p) - home.r) < 1) : undefined;
    still = !l || w.lift(P).always; dive = false; if (l) { w.local(l.a, foot); tx = foot.x; tz = foot.z; }
  }
  if (z === 6) dive = w.inLiquid(P) && r < 36;
  if (z === 7) { still = true; dive = P.y < 3040; }
  if (z === 8 && P.y > 2290) { const k = 15 / Math.max(r, 1); tx = r < 3 ? 15 : P.x * k; tz = r < 3 ? 0 : P.z * k; still = Math.hypot(tx - P.x, tz - P.z) < 2; }
  const a = Math.atan2(tx - P.x, tz - P.z) - yaw;
  return { x: still ? 0 : -Math.sin(a), y: still ? 0 : Math.cos(a), jump: false, dive, tail: false, curl: false };
}
