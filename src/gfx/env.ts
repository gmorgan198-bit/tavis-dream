import { Color, CubeTexture, Matrix3, Vector2, Vector3, Vector4 } from 'three';
import type { DreamRecipe } from '../dreams/recipe';
import { damp } from '../core/math';

const col = (h: string) => new Color(h);
/** Uniforms shared by every material, so sky, fog, ground and Tavi always agree. Colours are used as authored. */
export const U = {
  uTime: { value: 0 },
  uSkyTop: { value: col('#88f') }, uSkyMid: { value: col('#fce') }, uSkyLow: { value: col('#fff') },
  uSun: { value: col('#fff') }, uShadow: { value: col('#86c') }, uLight: { value: col('#fff') },
  uInner: { value: col('#fac') }, uAccent: { value: col('#f7a') },
  uSunDir: { value: new Vector3(0.4, 0.8, 0.3).normalize() },
  uFog: { value: 0.006 },
  /** x: ember, y: liquid, z: cubist, w: plain. */
  uStyle: { value: new Vector4(0, 0, 0, 1) },
  /** x: night, y: candy. */
  uStyle2: { value: new Vector2(0, 0) },
  /** x: pixel, y: cloud library, z: space, w: blossom. */
  uStyle3: { value: new Vector4(0, 0, 0, 0) },
  /** Turns directions back to how a round world was built. */
  uTurn: { value: new Matrix3() },
  /** 0 when the player asked for a calm picture. */
  uFancy: { value: 1 },
  uSea: { value: 0 },
  uCloud: { value: 0 }, uCloudCol: { value: col('#e9dcf2') },
  /** Camera is inside a solid. */
  uInside: { value: 0 },
  uTavi: { value: new Vector3() },
  /** Opens a window through whatever stands between camera and Tavi. */
  uXray: { value: 0 },
  uGround: { value: new Vector3(0, -999, 0) },
  uPatch: { value: [0, 1, 2, 3].map(() => new Vector4(0, -9999, 0, 0)) },
  /** xyz centre, w age in seconds (negative = off). */
  uRipple: { value: [0, 1, 2, 3].map(() => new Vector4(0, -9999, 0, -1)) },
  uRippleAmp: { value: 1 },
  /** Small live reflection, high quality only. */
  uMirror: { value: null as CubeTexture | null }, uMirrorOn: { value: 0 },
};
const COLS = [['uSkyTop', 'skyTop'], ['uSkyMid', 'skyMid'], ['uSkyLow', 'skyLow'], ['uSun', 'sun'], ['uShadow', 'shadow'], ['uLight', 'light'], ['uAccent', 'accent']] as const;
const STYLES = { ember: 0, liquid: 1, cubist: 2, plain: 3, night: 4, candy: 5, pixel: 6, cloud: 7, space: 8, bloom: 9 };
const sun = new Vector3(0.4, 0.8, 0.3).normalize();
const _c = new Color(), _v = new Vector3();

/** Eases the shared look towards a dream's recipe. */
export function blendEnv(r: DreamRecipe, dt: number, instant = false) {
  const k = instant ? 1 : 1 - Math.exp(-1.7 * dt);
  for (const [u, p] of COLS) U[u].value.lerp(_c.set(r.palette[p]), k);
  sun.lerp(_v.set(...r.sunDir).normalize(), k).normalize(); U.uSunDir.value.copy(sun);
  U.uFog.value += (r.fog - U.uFog.value) * k;
  const s = STYLES[r.style], w = U.uStyle.value;
  w.set(...([w.x, w.y, w.z, w.w].map((x, i) => x + ((i === s ? 1 : 0) - x) * k) as [number, number, number, number]));
  const z = U.uStyle3.value; z.set(...([z.x, z.y, z.z, z.w].map((x, i) => x + ((i + 6 === s ? 1 : 0) - x) * k) as [number, number, number, number]));
  const n = U.uStyle2.value; n.set(n.x + ((s === 4 ? 1 : 0) - n.x) * k, n.y + ((s === 5 ? 1 : 0) - n.y) * k);
}
export function setInner(hex: string, dt: number) { U.uInner.value.lerp(_c.set(hex), 1 - Math.exp(-6 * dt)); }
export function easeU(key: 'uInside' | 'uXray' | 'uCloud', to: number, rate: number, dt: number) { U[key].value = damp(U[key].value, to, rate, dt); }
