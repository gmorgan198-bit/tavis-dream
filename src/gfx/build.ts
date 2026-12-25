import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { Feature, SurfaceMaterial, V3 } from '../dreams/recipe';
import { clamp } from '../core/math';
import type { Collider, World } from '../sim/world';
import { basis } from '../sim/sdf';
import { meshSdf } from './mesher';
import { U } from './env';
import { SKY_FRAG, SKY_VERT, WORLD_FRAG, WORLD_VERT } from './shaders';

export function surfaceMaterial(m: SurfaceMaterial): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: WORLD_VERT, fragmentShader: WORLD_FRAG, side: DoubleSide,
    defines: { [`LOOK_${m.look}`]: 1 },
    uniforms: { ...U, uColor: { value: new Color(m.color) }, uColor2: { value: new Color(m.color2) }, uGlow: { value: m.glow ?? 0 } },
  });
}

export function makeSky() {
  const m = new Mesh(new IcosahedronGeometry(1, 5), new ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: U, depthWrite: false, side: DoubleSide }));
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
    const hole = Math.sqrt(s.carve.r ** 2 - s.carve.p[1] ** 2) - 0.3;
    return polar(hole, s.outer, h);
  }
  if (f.kind === 'blob') return meshSdf(c.sdf, c.min, c.max, f.res);
  if (f.kind === 'box') { const g = new BoxGeometry(...f.size); g.rotateX(0); return orient(g, f.p, f.rot); }
  if (f.kind === 'crystal') return crystal(f.p, f.axis, f.r, f.len);
  return null;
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
      setTint(g, c.feature.kind === 'box' ? c.feature.color : undefined);
      bakeShade(g, world, new Vector3(...world.loop.recipes[c.dream].sunDir).normalize());
      const b = batches.get(c.mat) ?? { gs: [], dream: c.dream };
      b.gs.push(g); batches.set(c.mat, b);
    }
    yield ++done / world.colliders.length;
  }
  for (const [m, b] of batches) {
    const mesh = new Mesh(merge(b.gs), surfaceMaterial(m));
    groups[b.dream].add(mesh);
  }
  return groups;
}
export type { Feature };
