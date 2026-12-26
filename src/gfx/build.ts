import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, ConeGeometry, Group, IcosahedronGeometry, NormalBlending, SphereGeometry, TorusGeometry, Vector2, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { Feature, Helix, Isle, SurfaceMaterial, V3 } from '../dreams/recipe';
import { SLOPE, slopeMid } from '../dreams/places';
import { clamp, hash2, lerp, rng } from '../core/math';
import type { Collider, World } from '../sim/world';
import { basis, helixFloor, helixY, isleUnder, SLIDE_THICK, terrainHeight } from '../sim/sdf';
import { meshSdf } from './mesher';
import { U } from './env';
import { BLOSSOM_FRAG, BLOSSOM_VERT, FLOCK_FRAG, FLOCK_VERT, FOOT_FRAG, FOOT_VERT, KALEIDO, LANE_FRAG, LOOKS2, SEA_FRAG, SEA_VERT, SKY2, WHEEL_FRAG, WHEEL_VERT } from './shaders2';
import { creature } from './creatures';
import { BUBBLE_FRAG, DROP_FRAG, JELLY_FRAG, JELLY_VERT, FROND_FRAG, FROND_VERT, RAY_FRAG, RAY_VERT, EYE_FRAG, EYE_VERT, HOOK_FRAG, HOOK_VERT, WIND_FRAG, WIND_VERT, SKY_FRAG, SKY_VERT, WORLD_FRAG, WORLD_VERT } from './shaders';

export function surfaceMaterial(m: SurfaceMaterial): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: WORLD_VERT, fragmentShader: WORLD_FRAG.replace('//LOOKS2', LOOKS2), side: DoubleSide,
    defines: { [`LOOK_${m.look}`]: 1 },
    uniforms: { ...U, uColor: { value: new Color(m.color) }, uColor2: { value: new Color(m.color2) }, uGlow: { value: m.glow ?? 0 } },
  });
}

export function makeSky() {
  const m = new Mesh(new IcosahedronGeometry(1, 5), new ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG.replace('//KALEIDO', KALEIDO).replace('//SKY2', SKY2), uniforms: U, depthWrite: false, side: DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 10; m.material.depthFunc = 3;
  return m;
}

/** Shape-specific meshes. Each matches the collider's distance field. */
export function geometryFor(c: Collider): BufferGeometry | null {
  const f = c.feature;
  if (f.kind === 'terrain') {
    const s = f.shape, h = c.height!;
    if (s.form === 'plain') return grid(-s.size, s.size, -s.size, s.size, 3, h, false);
    if (s.form === 'slope') return grid(-s.width, s.width, Math.ceil(-70 / s.cell) * s.cell, s.length, s.cell, h, true);
    if (s.form === 'isle') return isle(s, h);
    const hole = Math.sqrt(s.carve.r ** 2 - s.carve.p[1] ** 2) - 0.3;
    return polar(hole, s.outer, h);
  }
  if (f.kind === 'blob') return meshSdf(c.sdf, c.min, c.max, f.res);
  if (f.kind === 'box') { const g = new BoxGeometry(...f.size); g.rotateX(0); return orient(g, f.p, f.rot); }
  if (f.kind === 'tube') return tube(f);
  if (f.kind === 'slide') return slide(f);
  if (f.kind === 'planet') {
    const g = f.ring ? new TorusGeometry(f.r, f.tube, 28, 84) : new IcosahedronGeometry(f.r, Math.min(22, Math.round(8 + f.r * 0.45)));
    if (f.ring) { const m = new Mesh(g); m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...f.ring).normalize()); m.updateMatrix(); g.applyMatrix4(m.matrix); }
    g.deleteAttribute('uv'); g.translate(...f.p); return g;
  }
  if (f.kind === 'blossom') { const h = f.r * 0.34, g = new SphereGeometry(h, 26, 16); g.scale(1, 0.62, 1); g.computeVertexNormals(); g.translate(...f.p); return g; }
  if (f.kind === 'sprite') return sprite(f);
  if (f.kind === 'bubble') { const g = new SphereGeometry(f.r, 28, 18); g.translate(...f.p); return g; }
  if (f.kind === 'crystal') return crystal(f.p, f.axis, f.r, f.len);
  return null;
}

/** Cubes merged into one mesh, skipping faces between neighbours. */
function sprite(f: Extract<Feature, { kind: 'sprite' }>) {
  const W = f.art[0].length, H = f.art.length, c = f.cell, P: number[] = [], C: number[] = [], col = new Color(), at = (i: number, j: number) => f.art[j]?.[i] ?? '.';
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = at(i, j); if (k === '.') continue; col.set(f.colors[k] ?? '#ffffff');
    const x0 = (i - W / 2) * c, x1 = x0 + c, y1 = (H - j) * c, y0 = y1 - c, z = c / 2;
    const q = (...v: number[][]) => { for (const n of [0, 1, 2, 0, 2, 3]) { P.push(...v[n]); C.push(col.r, col.g, col.b); } };
    q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); q([x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z]);
    if (at(i + 1, j) === '.') q([x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z]); if (at(i - 1, j) === '.') q([x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z]);
    if (at(i, j - 1) === '.') q([x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z]); if (at(i, j + 1) === '.') q([x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z]);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(C), 3));
  g.rotateY(f.yaw); g.translate(...f.p); g.computeVertexNormals(); return g;
}
/** Every block of the sea owns a flat top and two side walls down to its neighbours. */
function seaMesh(f: Extract<Feature, { kind: 'sea' }>, m: SurfaceMaterial) {
  const S = 4, n = Math.floor(f.half / S), P: number[] = [], N: number[] = [], C: number[] = [], K: number[] = [], idx: number[] = [];
  const quad = (v: number[][], nn: V3, k: number) => { const b = P.length / 3; for (const [x, y, z, cx, cz] of v) { P.push(x, y, z); C.push(cx, cz); N.push(...nn); K.push(k); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const x = i * S, z = j * S, X = x + S, Z = z + S, a = x + S / 2, b = z + S / 2, y = f.y;
    quad([[x, y, z, a, b], [x, y, Z, a, b], [X, y, Z, a, b], [X, y, z, a, b]], [0, 1, 0], 0);
    if (i < n - 1) quad([[X, y, z, a, b], [X, y, Z, a, b], [X, y, Z, a + S, b], [X, y, z, a + S, b]], [1, 0, 0], 1);
    if (j < n - 1) quad([[x, y, Z, a, b], [X, y, Z, a, b], [X, y, Z, a, b + S], [x, y, Z, a, b + S]], [0, 0, 1], 1);
  }
  const h = n * S, y0 = f.y - f.depth, y1 = f.y - 2.6;
  quad([[-h, y0, -h, 0, 0], [h, y0, -h, 0, 0], [h, y0, h, 0, 0], [-h, y0, h, 0, 0]], [0, -1, 0], 2);
  for (const s of [-1, 1]) { quad([[s * h, y0, -h, 0, 0], [s * h, y0, h, 0, 0], [s * h, y1, h, 0, 0], [s * h, y1, -h, 0, 0]], [s, 0, 0], 2); quad([[-h, y0, s * h, 0, 0], [h, y0, s * h, 0, 0], [h, y1, s * h, 0, 0], [-h, y1, s * h, 0, 0]], [0, 0, s], 2); }
  const g = new BufferGeometry(), set = (k: string, a: number[], s: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), s)); set('position', P, 3); set('normal', N, 3); set('cell', C, 2); set('kind', K, 1); g.setIndex(idx);
  const mesh = new Mesh(g, new ShaderMaterial({ vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, uniforms: { ...U, uColor: { value: new Color(m.color) }, uColor2: { value: new Color(m.color2) } }, side: DoubleSide })); mesh.frustumCulled = false; return mesh;
}
/** Many copies of one small shape, each with its own path. */
function flock(f: Extract<Feature, { kind: 'flock' }>) {
  const rnd = rng(f.count * 7 + f.size * 13), base = creature(f.shape), n = base.position.length / 3, P = new Float32Array(n * 3 * f.count), H = new Float32Array(n * 4 * f.count), W = new Float32Array(n * 4 * f.count), T = new Float32Array(n * 3 * f.count), F = new Float32Array(n * f.count), c = new Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < f.count; i++) {
    const s = (i * 0.618034 + 0.13) % 1, R = f.move === 'leap' ? f.spread : f.spread * (0.25 + 0.75 * rnd()), y = f.p[1] + rnd() * f.rise, sz = f.size * (0.7 + rnd() * 0.7), hue = rnd();
    for (let k = 0; k < n; k++) {
      const v = i * n + k; P.set(base.position.slice(k * 3, k * 3 + 3), v * 3); H.set([f.p[0], y, f.p[2], 0], v * 4); W.set([s, R, sz, f.move === 'leap' ? 1 : 0], v * 4); F[v] = base.wing[k];
      c.setRGB(base.tint[k * 3], base.tint[k * 3 + 1], base.tint[k * 3 + 2]); if (f.shape !== 'dolphin') { c.getHSL(hsl); if (hsl.s > 0.25) c.setHSL((hsl.h + hue) % 1, hsl.s, hsl.l); } c.toArray(T, v * 3);
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('home', new BufferAttribute(H, 4)); g.setAttribute('way', new BufferAttribute(W, 4)); g.setAttribute('tint', new BufferAttribute(T, 3)); g.setAttribute('wing', new BufferAttribute(F, 1));
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: FLOCK_VERT, fragmentShader: FLOCK_FRAG, uniforms: U, side: DoubleSide })); m.frustumCulled = false; return m;
}
function petals(fs: Extract<Feature, { kind: 'blossom' }>[]) {
  const P: number[] = [], H: number[] = [], Q: number[] = [], T: number[] = [], T2: number[] = [], idx: number[] = [], a = new Color(), b = new Color(), rows = 7;
  for (const f of fs) for (let ring = 0; ring < 2; ring++) for (let i = 0; i < f.petals; i++) {
    a.set(ring ? f.color2 : f.color); b.set(ring ? f.color : f.color2); const base = P.length / 3, ang = ((i + ring * 0.5) / f.petals) * Math.PI * 2;
    for (let k = 0; k <= rows; k++) for (const x of [-1, 0, 1]) { P.push(x, k / rows, 0); H.push(...f.p, f.r); Q.push(ang, ring, (f.p[0] * 0.13 + f.p[2] * 0.07) % 1, 0); T.push(a.r, a.g, a.b); T2.push(b.r, b.g, b.b); }
    for (let k = 0; k < rows; k++) for (let x = 0; x < 2; x++) { const o = base + k * 3 + x; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
  }
  const g = new BufferGeometry(), set = (k: string, v: number[], s: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(v), s)); set('position', P, 3); set('home', H, 4); set('pet', Q, 4); set('tint', T, 3); set('tint2', T2, 3); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: BLOSSOM_VERT, fragmentShader: BLOSSOM_FRAG, uniforms: U, side: DoubleSide })); m.frustumCulled = false; return m;
}
function wheels(f: Extract<Feature, { kind: 'wheels' }>) {
  const rnd = rng(19), P: number[] = [], H: number[] = [], F: number[] = [], idx: number[] = [];
  for (let i = 0; i < f.count; i++) { const a = i * 2.39996, r = f.spread * (0.55 + 0.45 * rnd()), b = i * 4, h = [f.p[0] + Math.cos(a) * r, f.p[1] + rnd() * f.rise, f.p[2] + Math.sin(a) * r, f.size * (0.5 + rnd())]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); H.push(...h); F.push(Math.PI / 2 - a, (i * 0.618) % 1); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new BufferGeometry(), set = (k: string, v: number[], s: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(v), s)); set('position', P, 3); set('home', H, 4); set('face', F, 2); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: WHEEL_VERT, fragmentShader: WHEEL_FRAG, uniforms: U, side: DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 16; return m;
}

function orient(g: BufferGeometry, p: V3, rot: V3) {
  const m = new Mesh(g); m.rotation.set(...rot); m.position.set(...p); m.updateMatrix(); g.applyMatrix4(m.matrix); return g;
}

function grid(x0: number, x1: number, z0: number, z1: number, cell: number, h: (x: number, z: number) => number, flat: boolean) {
  const i0 = Math.round(x0 / cell), i1 = Math.round(x1 / cell), j0 = Math.round(z0 / cell), j1 = Math.round(z1 / cell);
  const w = i1 - i0 + 1, P: number[] = [], idx: number[] = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) P.push(i * cell, h(i * cell + 1e-6, j * cell + 1e-6), j * cell);
  for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  let g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx);
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

function polar(r0: number, r1: number, h: (x: number, z: number) => number) {
  const rings = 96, seg = 168, P: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = r0 + (r1 - r0) * (i / rings) ** 1.35;
    for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(x, h(x, z), z); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Top, underside and hole wall as one loop of rings. */
function isle(s: Isle, h: (x: number, z: number) => number) {
  const u = isleUnder(s), r0 = Math.max(s.hole, 0.05), seg = 132, top = Math.round((s.outer - r0) / 3.1), under = Math.round(top / 3), P: number[] = [], idx: number[] = [];
  const ring = (r: number, y: (x: number, z: number) => number) => { for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(x, y(x, z), z); } };
  for (let i = 0; i <= top; i++) ring(r0 + (s.outer - r0) * (i / top) ** 1.15, h);
  for (let i = 1; i <= under; i++) ring(s.outer + (r0 - s.outer) * (i / under), u);
  for (let i = 1; i <= 5; i++) ring(r0, (x, z) => lerp(u(x, z), h(x, z), i / 5));
  const rings = P.length / 3 / seg;
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const LANES = ['#ff7d8c', '#ffb06b', '#ffe27d', '#9fe8a0', '#7fd8f0', '#9aa8ff', '#e39bf5'];
/** Rainbow half-pipe: seven lanes across, with a rounded lip and a plain underside. */
function slide(f: Helix) {
  const seg = Math.round(f.turns * 110), lanes = LANES.length, P: number[] = [], C: number[] = [], idx: number[] = [], c = new Color(), end = f.turns * Math.PI * 2;
  const strip = (d0: number, d1: number, drop0: number, drop1: number, hex: string, shade = 1) => {
    const base = P.length / 3; c.set(hex).multiplyScalar(shade);
    for (let i = 0; i <= seg; i++) for (const [d, o] of [[d0, drop0], [d1, drop1]]) { const t = (i / seg) * end, r = f.R + d; P.push(f.p[0] + Math.cos(t) * r, helixY(f, t) + helixFloor(f, d) - o, f.p[2] + Math.sin(t) * r); C.push(c.r, c.g, c.b); }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  for (let l = 0; l < lanes * 2; l++) strip(f.w * (l / lanes - 1), f.w * ((l + 1) / lanes - 1), 0, 0, LANES[l >> 1]);
  strip(f.w, f.w, 0, SLIDE_THICK, '#fff6ea'); strip(-f.w, -f.w, SLIDE_THICK, 0, '#fff6ea');
  for (let l = 0; l < 6; l++) strip(f.w * (1 - l / 3), f.w * (1 - (l + 1) / 3), SLIDE_THICK, SLIDE_THICK, '#ffd9ec', 0.92);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('tint', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function tube(f: Extract<Feature, { kind: 'tube' }>) {
  const seg = 220, side = 14, P: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= side; j++) {
    const a = (i / seg) * Math.PI * 2, b = (j / side) * Math.PI * 2, r = f.R + Math.cos(b) * f.r, y = f.y + Math.sin(a * f.waves) * f.wave + Math.sin(b) * f.r;
    P.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const a = i * (side + 1) + j, b = a + side + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Decorative ridge along a dragon coil. Not solid, so it never trips Tavi. */
function spines(f: Extract<Feature, { kind: 'tube' }>) {
  const out: BufferGeometry[] = [];
  for (let i = 0; i < f.spines; i++) {
    const a = (i / f.spines) * Math.PI * 2, h = 5.5 + 2.5 * Math.sin(i * 1.7), g = new ConeGeometry(1.7, h, 5, 2);
    g.scale(0.45, 1, 1.5); g.translate(0, h * 0.4, 0); g.rotateX(-0.5); g.rotateY(-a);
    const lift = f.y + Math.sin(a * f.waves) * f.wave;
    g.translate(Math.cos(a) * (f.R + 7.5), lift + 9.5, Math.sin(a) * (f.R + 7.5));
    out.push(g);
  }
  return out;
}

function crystal(p: V3, axis: V3, r: number, len: number) {
  const [u, v, w] = basis(axis), P: number[] = [];
  const s = Math.sqrt(3) / 2, at = (a: number, rad: number, h: number): V3 => {
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    return [p[0] + u[0] * x + v[0] * y + w[0] * h, p[1] + u[1] * x + v[1] * y + w[1] * h, p[2] + u[2] * x + v[2] * y + w[2] * h];
  };
  const shoulder = len - (r * s) / 0.5 , hs = Math.max(shoulder, 0.2);
  for (let i = 0; i < 6; i++) {
    const a = ((i - 0.5) / 6) * Math.PI * 2 , b = a + Math.PI / 3;
    const A = at(a, r, hs), B = at(b, r, hs), C = at(b, r, -hs), D = at(a, r, -hs), T = at(0, 0, len), O = at(0, 0, -len);
    P.push(...D, ...C, ...B, ...D, ...B, ...A, ...A, ...B, ...T, ...C, ...D, ...O);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
  return g;
}

/** Occlusion and sun shadow, measured once from the distance field and stored on vertices. */
export function bakeShade(g: BufferGeometry, world: World, sun: Vector3, quality = 1) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    let ao = 0;
    for (const [d, w] of [[0.8, 0.35], [2.6, 0.35], [7, 0.3]]) ao += w * clamp((world.sample(x + nx * d, y + ny * d, z + nz * d, d) / d) * 1.25, 0, 1);
    let sh = 1, t = 1.2;
    if (nx * sun.x + ny * sun.y + nz * sun.z > -0.2) for (let k = 0; k < 14 * quality && t < 120; k++) {
      const d = world.sample(x + nx * 0.6 + sun.x * t, y + ny * 0.6 + sun.y * t, z + nz * 0.6 + sun.z * t, 30);
      sh = Math.min(sh, clamp(0.35 + (d * 5) / t, 0, 1));
      if (d < 0.05) { sh = 0; break; }
      t += Math.max(d, 0.8);
    }
    out[i * 2] = ao; out[i * 2 + 1] = sh;
  }
  g.setAttribute('shade', new BufferAttribute(out, 2));
}

export function setTint(g: BufferGeometry, hex?: string) {
  const n = g.attributes.position.count, c = new Color(hex ?? '#ffffff'), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('tint', new BufferAttribute(a, 3));
}

/** Paints each flat triangle. Neighbours group into larger planes, and slopes facing the light run warmer. */
function facetTint(g: BufferGeometry, pal: string[]) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, a = new Float32Array(n * 3), c = new Color(), cols = pal.map((h) => new Color(h));
  for (let i = 0; i < n; i += 3) {
    const x = (P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3, z = (P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3;
    const side = Math.abs(x - slopeMid(z)), k = hash2(Math.floor((x + z * 0.45) / 24), Math.floor((z - x * 0.7) / 31)), j = hash2(Math.round(x * 3), Math.round(z * 3));
    // The kicker faces away from the sun, so it gets warm paint.
    const kick = z > SLOPE.length - 95;
    // The ski line stays pale, so the way down always reads.
    const calm = clamp(1 - side / 34, 0, 1);
    c.copy(cols[Math.floor(k * (calm > 0.35 ? 3 : cols.length))]);
    if (j > 0.86) c.copy(cols[Math.floor(j * 97) % (calm > 0.35 ? 4 : cols.length)]);
    if (kick) c.set(['#ffb35c', '#ff8f7a', '#ffd9a0', '#f27a8c', '#ffc36b'][Math.floor((j + k) * 7) % 5]).multiplyScalar(1.15);
    c.multiplyScalar(0.93 + 0.12 * j + N[i * 3] * 0.12);
    for (let q = 0; q < 3; q++) c.toArray(a, (i + q) * 3);
  }
  g.setAttribute('tint', new BufferAttribute(a, 3));
}

/** Joins geometries that share a material, to keep draw calls low. */
export function merge(gs: BufferGeometry[]): BufferGeometry {
  if (gs.length === 1) return gs[0];
  const names = ['position', 'normal', 'tint', 'shade'], out = new BufferGeometry();
  const total = gs.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const k of names) {
    const size = gs[0].attributes[k].itemSize, a = new Float32Array(total * size);
    let o = 0;
    for (const g of gs) { a.set(g.attributes[k].array as Float32Array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new BufferAttribute(a, size));
  }
  const idx: number[] = [];
  let base = 0;
  for (const g of gs) {
    const n = g.attributes.position.count;
    if (g.index) for (const i of g.index.array as Uint32Array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base);
    base += n;
  }
  out.setIndex(idx);
  return out;
}

/** Builds a world's meshes bit by bit so the page stays responsive. One group per dream. */
export function* buildWorld(world: World): Generator<number, Group[]> {
  const groups = world.loop.recipes.map(() => new Group());
  const batches = new Map<SurfaceMaterial, { gs: BufferGeometry[]; dream: number }>();
  let done = 0;
  for (const c of world.colliders) {
    const g = geometryFor(c);
    if (g) {
      if (c.mat.palette) facetTint(g, c.mat.palette); else if (!g.attributes.tint) setTint(g, c.feature.kind === 'box' || c.feature.kind === 'blob' || c.feature.kind === 'planet' ? c.feature.color : undefined);
      if (c.feature.kind === 'sprite') g.setAttribute('shade', new BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2));
      else bakeShade(g, world, new Vector3(...world.loop.recipes[c.dream].sunDir).normalize());
      const b = batches.get(c.mat) ?? { gs: [], dream: c.dream };
      b.gs.push(g); batches.set(c.mat, b);
    }
    yield ++done / world.colliders.length;
  }
  for (const [m, b] of batches) {
    const soap = m === world.loop.recipes[b.dream].materials.bubble;
    const mesh = new Mesh(merge(b.gs), soap ? new ShaderMaterial({ vertexShader: WORLD_VERT, fragmentShader: BUBBLE_FRAG, uniforms: U, transparent: true, depthWrite: false }) : surfaceMaterial(m));
    if (soap) mesh.renderOrder = 18;
    groups[b.dream].add(mesh);
  }
  world.loop.recipes.forEach((r, i) => decorate(world, i, groups[i]));
  return groups;
}

export const hookU = { uHook: { value: new Vector3(0, -9999, 0) } };
export const eyeU = { uGaze: { value: new Vector2() }, uWide: { value: 0 }, uLid: { value: 2 }, uCap: { value: 27 } };

/** Things that are seen but not touched: the eye, wind, swing hooks. */
function decorate(world: World, dream: number, group: Group) {
  const fs = world.loop.recipes[dream].features;
  for (const f of fs) {
    if (f.kind === 'eye') {
      eyeU.uCap.value = f.cap;
      const g = new SphereGeometry(f.r, 72, 20, 0, Math.PI * 2, 0, Math.asin(f.cap / f.r));
      const m = new Mesh(g, new ShaderMaterial({ vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, side: DoubleSide, uniforms: { ...U, ...eyeU } }));
      m.position.set(...f.p); group.add(m);
    }
    if (f.kind === 'liquid' && world.loop.recipes[dream].style === 'liquid') {
      // The inner wall of the eye, open at the top where the iris sits.
      const g = new SphereGeometry(f.r + 0.4, 96, 64, 0, Math.PI * 2, 0.36, Math.PI - 0.36 - 0.36); g.translate(...f.p); setTint(g);
      const sh = new Float32Array(g.attributes.position.count * 2).fill(1); g.setAttribute('shade', new BufferAttribute(sh, 2));
      const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
      const ix = g.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
      group.add(new Mesh(g, surfaceMaterial({ look: 'retina', color: '#3b2478', color2: '#157f92', slick: 0, bounce: 0, swim: 'dive', glow: 0.8 })));
      const rays = new Mesh(strips(9, 12), new ShaderMaterial({ vertexShader: RAY_VERT, fragmentShader: RAY_FRAG, uniforms: U, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
      rays.frustumCulled = false; rays.renderOrder = 19; group.add(rays);
    }
    if (f.kind === 'fronds') group.add(fronds(f, world));
    if (f.kind === 'sprouts') group.add(sprouts(f));
    if (f.kind === 'jellies') group.add(jellies(f));
    if (f.kind === 'flock') group.add(flock(f));
    if (f.kind === 'wheels') group.add(wheels(f));
    if (f.kind === 'sea') group.add(seaMesh(f, world.loop.recipes[dream].materials[f.mat]));
    if (f.kind === 'tube') {
      const gs = spines(f).map((g) => { setTint(g, '#ffd9a0'); g.setAttribute('shade', new BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2)); return g; });
      group.add(new Mesh(merge(gs), surfaceMaterial({ look: 'plain', color: '#ffb277', color2: '#c94f78', slick: 0, bounce: 0, swim: 'dive' })));
    }
  }
  const buds = fs.filter((f) => f.kind === 'blossom'); if (buds.length) group.add(petals(buds));
  const lanes = world.lanes.filter((q) => q.dream === dream), stars = lanes.length ? windRibbons() : null, foot = lanes.length ? new TorusGeometry(4.6, 0.22, 8, 60).rotateX(Math.PI / 2).translate(0, 2.2, 0) : null;
  for (const l of lanes) {
    const f = new Mesh(foot!, new ShaderMaterial({ vertexShader: FOOT_VERT, fragmentShader: FOOT_FRAG, uniforms: U })); f.position.copy(l.a); f.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), l.dir); group.add(f);
    const m = new Mesh(stars!, new ShaderMaterial({ vertexShader: WIND_VERT, fragmentShader: LANE_FRAG, uniforms: U, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
    m.position.copy(l.a); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), l.dir); m.scale.set(l.r, l.len, l.r); m.renderOrder = 20; m.frustumCulled = false; group.add(m);
  }
  const drops = world.liquids.filter((l) => l.dream === dream && world.loop.recipes[dream].style !== 'liquid');
  if (drops.length) {
    const gs = drops.map((l) => { const g = new SphereGeometry(l.r, 40, 26); g.translate(...l.p); setTint(g); g.setAttribute('shade', new BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2)); return g; });
    const m = new Mesh(merge(gs), new ShaderMaterial({ vertexShader: WORLD_VERT, fragmentShader: DROP_FRAG, uniforms: U, transparent: true, depthWrite: false, side: DoubleSide })); m.renderOrder = 17; group.add(m);
  }
  const ups = world.updraughts.filter((u) => u.dream === dream);
  if (ups.length) {
    const g = windRibbons(), mat = new ShaderMaterial({ vertexShader: WIND_VERT, fragmentShader: WIND_FRAG, uniforms: U, transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending });
    for (const u of ups) { const m = new Mesh(g, mat); m.position.set(...u.p); m.scale.set(u.r, u.h, u.r); m.renderOrder = 20; m.frustumCulled = false; group.add(m); }
  }
  const hooks = world.swings.filter((s) => s.dream === dream);
  const arms = hooks.filter((s) => s.arm).map((s) => {
    // A crooked crane: a leaning mast, then a boom out to the hook.
    const f = new Vector3(...s.arm!), top = new Vector3(lerp(f.x, s.p.x, 0.12), s.p.y + 5, lerp(f.z, s.p.z, 0.2)), end = s.p.clone().setY(s.p.y + 0.9);
    const bar = (a: Vector3, b: Vector3, w: number, hex: string) => {
      const g = new BoxGeometry(w, a.distanceTo(b), w * 0.7), m = new Mesh(g); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.updateMatrix(); g.applyMatrix4(m.matrix); setTint(g, hex);
      g.setAttribute('shade', new BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(1), 2)); return g;
    };
    return merge([bar(f, top, 1.5, '#34489e'), bar(top, end, 0.8, '#cf5a3c')]);
  });
  if (arms.length) group.add(new Mesh(merge(arms), surfaceMaterial({ look: 'shard', color: '#ffffff', color2: '#ffffff', slick: 0, bounce: 0, swim: 'dive' })));
  if (hooks.length) {
    const gs = hooks.map((s) => {
      const g = new TorusGeometry(0.62, 0.13, 8, 26, Math.PI * 1.6); g.rotateZ(Math.PI * 0.7); g.translate(s.p.x, s.p.y, s.p.z);
      const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = s.p.x; c[i + 1] = s.p.y; c[i + 2] = s.p.z; }
      g.setAttribute('tint', new BufferAttribute(c, 3)); g.setAttribute('shade', new BufferAttribute(new Float32Array(c.length / 3 * 2), 2)); return g;
    });
    const g = merge(gs); g.setAttribute('centre', g.attributes.tint);
    const m = new Mesh(g, new ShaderMaterial({ vertexShader: HOOK_VERT, fragmentShader: HOOK_FRAG, uniforms: { ...U, ...hookU }, side: DoubleSide })); m.frustumCulled = false;
    group.add(m);
  }
}
function sprouts(f: Extract<Feature, { kind: 'sprouts' }>) {
  const h = terrainHeight(f.isle), rnd = rng(31), P: number[] = [], R: number[] = [], G: number[] = [], idx: number[] = [], seg = 5;
  for (let i = 0; i < f.count; i++) {
    // Small clumps, so there are open lawns between them.
    const c = Math.floor(i / 7), a = c * 2.39996 + (rnd() - 0.5) * 0.12, r = Math.sqrt(f.r0 ** 2 + (f.r1 ** 2 - f.r0 ** 2) * ((c * 0.618) % 1)) + (rnd() - 0.5) * 7, x = Math.cos(a) * r, z = Math.sin(a) * r, y = h(x, z) - 0.15;
    const base = P.length / 3, s = rnd(), l = f.h * (0.5 + rnd());
    for (let k = 0; k <= seg; k++) for (const q of [-1, 1]) { P.push(q, k / seg, 0); R.push(x, y, z, s); G.push((s - 0.5) * 0.5 * l, l, (((s * 7) % 1) - 0.5) * 0.5 * l); }
    for (let k = 0; k < seg; k++) { const q = base + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('root', new BufferAttribute(new Float32Array(R), 4)); g.setAttribute('grow', new BufferAttribute(new Float32Array(G), 3)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: FROND_VERT, fragmentShader: FROND_FRAG, uniforms: U, side: DoubleSide })); m.frustumCulled = false; return m;
}
/** Drifting jellyfish: a bell and trailing ribbons each, all in one draw. `position.y` runs 1 (crown) to 0 (rim) to -1 (tentacle tip). */
function jellies(f: Extract<Feature, { kind: 'jellies' }>) {
  const rnd = rng(13), P: number[] = [], H: number[] = [], M: number[] = [], idx: number[] = [], seg = 18, rows = 7;
  for (let i = 0; i < f.count; i++) {
    const a = i * 2.39996, r = f.spread * Math.sqrt(0.12 + 0.88 * rnd()), home = [f.p[0] + Math.cos(a) * r, f.p[1] + rnd() * f.rise, f.p[2] + Math.sin(a) * r, f.size * (0.5 + rnd() * rnd() * 1.6)], seed = rnd();
    const put = (x: number, y: number, z: number, kind: number) => { P.push(x, y, z); H.push(...home); M.push(kind, seed); };
    let b = P.length / 3;
    for (let k = 0; k <= rows; k++) for (let j = 0; j <= seg; j++) { const e = (k / rows) * Math.PI * 0.5, q = (j / seg) * Math.PI * 2; put(Math.cos(q) * Math.sin(e), Math.cos(e), Math.sin(q) * Math.sin(e), 0); }
    for (let k = 0; k < rows; k++) for (let j = 0; j < seg; j++) { const q = b + k * (seg + 1) + j; idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); }
    for (let t = 0; t < 7; t++) { b = P.length / 3; const q = (t / 7) * Math.PI * 2; for (let k = 0; k <= 9; k++) for (const s of [-1, 1]) put(Math.cos(q) * 0.62, -k / 9, Math.sin(q) * 0.62, s); for (let k = 0; k < 9; k++) { const o = b + k * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('home', new BufferAttribute(new Float32Array(H), 4)); g.setAttribute('kind', new BufferAttribute(new Float32Array(M), 2)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: JELLY_VERT, fragmentShader: JELLY_FRAG, uniforms: U, transparent: true, depthWrite: false, side: DoubleSide })); m.frustumCulled = false; m.renderOrder = 18; return m;
}
/** Ribbons planted wherever a downward ray meets the chamber wall. */
function fronds(f: Extract<Feature, { kind: 'fronds' }>, world: World) {
  const rnd = rng(77), P: number[] = [], R: number[] = [], G: number[] = [], idx: number[] = [], seg = 10, v = new Vector3(), n = new Vector3(), l = world.liquids.find((q) => q.p[1] < 0)!;
  for (let i = 0; i < f.count; i++) {
    const a = i * 2.39996, el = -0.15 - rnd() * 0.75, c = Math.cos(el);
    v.set(l.p[0] + Math.cos(a) * c * l.r, l.p[1] + Math.sin(el) * l.r, l.p[2] + Math.sin(a) * c * l.r);
    n.set(l.p[0], l.p[1] + 25, l.p[2]).sub(v).normalize().multiplyScalar(0.55); n.y += 0.75; n.normalize().multiplyScalar(f.h * (0.5 + rnd() * 0.7));
    const base = P.length / 3, s = rnd();
    for (let k = 0; k <= seg; k++) for (const x of [-1, 1]) { P.push(x, k / seg, 0); R.push(v.x, v.y, v.z, s); G.push(n.x, n.y, n.z); }
    for (let k = 0; k < seg; k++) { const q = base + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('root', new BufferAttribute(new Float32Array(R), 4)); g.setAttribute('grow', new BufferAttribute(new Float32Array(G), 3)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ vertexShader: FROND_VERT, fragmentShader: FROND_FRAG, uniforms: U, side: DoubleSide })); m.frustumCulled = false;
  return m;
}
const windRibbons = () => strips(9, 40);
function strips(n: number, seg: number) {
  const S: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) for (const side of [-1, 1]) S.push((i / n) * Math.PI * 2 * 1.618, k / seg, side, (i * 0.618) % 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = (i * (seg + 1) + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array((S.length / 4) * 3), 3)); g.setAttribute('strip', new BufferAttribute(new Float32Array(S), 4)); g.setIndex(idx);
  return g;
}
export type { Feature };
