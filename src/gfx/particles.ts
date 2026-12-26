import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { DreamRecipe } from '../dreams/recipe';
import { rng } from '../core/math';
import { U } from './env';
import { COMMON } from './shaders';

const SHAPES = { ember: 0, plankton: 1, shard: 2, dust: 3, pixel: 4, glyph: 5, petal: 6 };
const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);

/** Drifting motes that fill the space round the camera and stretch into streaks at speed. One draw call. */
const MOTE_VERT = /* glsl */ `
attribute vec4 seed; uniform vec3 uFlow, uM1, uM2; uniform float uRise, uSize, uShape, uFade, uBox;
varying vec2 vQ; varying vec3 vC; varying float vA, vK;
${COMMON}
void main(){
  vec3 p=seed.xyz*uBox; p.y+=uTime*uRise*(.6+.8*seed.w);
  p+=vec3(sin(uTime*.7+seed.w*40.),sin(uTime*.5+seed.w*23.)*.5,cos(uTime*.6+seed.w*31.))*1.6;
  p=mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition;
  float d=distance(p,cameraPosition);
  vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p-uFlow*.028,1.);
  vec2 dir=a.xy-b.xy; float l=length(dir); dir=l>.001?dir/l:vec2(0.,1.);
  float s=uSize*(.035+.06*seed.w*seed.w)*(uShape>1.5&&uShape<2.5?2.4:uShape>5.5?2.6:uShape>4.5?3.4:1.);
  float spin=uShape>1.5&&uShape<2.5?uTime*(1.+3.*seed.w)+seed.w*9.:0.;
  vec2 q=position.xy; if(spin!=0.&&l<.25) { q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*q; q.x*=abs(cos(spin*.7)); }
  vec2 off=dir*q.y*(s+l*.5)+vec2(-dir.y,dir.x)*q.x*s;
  a.xy+=off-dir*l*.5; vQ=position.xy; vK=seed.w;
  vC=mix(uM1,uM2,step(.55,fract(seed.w*7.3)));
  vA=uFade*smoothstep(uBox*.5,uBox*.3,d)*smoothstep(1.2,3.5,d)*(1.-.6*uCloud)/(1.+l*.7);
  gl_Position=projectionMatrix*a;
}`;
const MOTE_FRAG = /* glsl */ `
uniform float uShape, uTime; varying vec2 vQ; varying vec3 vC; varying float vA, vK;
void main(){
  float r=length(vQ), a; vec3 c=vC;
  if(uShape<.5){ a=smoothstep(1.,.0,r); c*=1.15+.9*a+.4*sin(uTime*9.+vK*60.); a*=a; }
  else if(uShape<1.5){ float ring=smoothstep(.25,.0,abs(r-.72)); a=max(ring*.6,smoothstep(.4,.0,r))*step(r,1.); c*=1.1+.4*sin(uTime*2.+vK*50.); }
  else if(uShape<2.5){ a=step(vQ.y,1.-abs(vQ.x)*2.)*step(-.9,vQ.y)*.9; }
  else if(uShape<3.5) a=smoothstep(1.,.2,r)*.6;
  else if(uShape<4.5){ a=step(max(abs(vQ.x),abs(vQ.y)),.7)*step(.25,fract(uTime*.8+vK*9.)); c*=1.25; }
  else if(uShape<5.5){ // Letters, three dots wide and five high.
    float b[8]; b[0]=23533.; b[1]=31599.; b[2]=29347.; b[3]=31143.; b[4]=9367.; b[5]=23421.; b[6]=29351.; b[7]=9402.; vec2 g=floor(vec2(vQ.x+.6,vQ.y+1.)*2.5); if(g.x<0.||g.x>2.||g.y<0.||g.y>4.) discard; float bits=b[int(mod(vK*97.,8.))]; a=mod(floor(bits/exp2(g.x+g.y*3.)),2.); }
  else { float an=atan(vQ.y,vQ.x); a=step(r,.55+.4*abs(cos(an*2.5))); c=mix(vec3(1.,.95,.6),c,smoothstep(.18,.3,r)); }
  if(a*vA<.01) discard; gl_FragColor=vec4(c,a*vA);
}`;

const BURST = 200;
const BURST_VERT = /* glsl */ `
attribute vec4 pt; attribute vec4 tint4; varying vec2 vQ; varying vec4 vC;
void main(){ vec4 p=viewMatrix*vec4(pt.xyz,1.); p.xy+=position.xy*pt.w; vQ=position.xy; vC=tint4; gl_Position=projectionMatrix*p; }`;
const BURST_FRAG = /* glsl */ `
varying vec2 vQ; varying vec4 vC;
void main(){ float r=length(vQ); float a=smoothstep(1.,.35,r)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a); }`;

const TRAIL_N = 34;
const TRAIL_VERT = /* glsl */ `
attribute vec3 dirn; attribute vec2 meta; varying vec2 vM; varying vec3 vP;
void main(){ vec3 v=normalize(cross(dirn+vec3(0.,.0001,0.),cameraPosition-position)); vec3 p=position+v*meta.x*.085*meta.y; vM=meta; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const TRAIL_FRAG = /* glsl */ `
uniform vec3 uCol; varying vec2 vM; varying vec3 vP;
void main(){ float a=(1.-vM.x*vM.x)*vM.y*.5; if(a<.01) discard; gl_FragColor=vec4(mix(uCol,vec3(1.),.35)*1.1,a); }`;

class Trail {
  pts = Array.from({ length: TRAIL_N }, () => new Vector3()); strength = new Float32Array(TRAIL_N); mesh: Mesh; private live = false; private t = 0;
  constructor(col: { value: Color }) {
    const g = new BufferGeometry(), idx: number[] = [];
    for (const [n, s] of [['position', 3], ['dirn', 3], ['meta', 2]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(TRAIL_N * 2 * s), s).setUsage(DynamicDrawUsage));
    for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, uniforms: { uCol: col }, transparent: true, depthWrite: false, side: DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22;
  }
  shift(d: Vector3) { for (const p of this.pts) p.add(d); }
  update(dt: number, at: Vector3, s: number) {
    if (!this.live || at.distanceTo(this.pts[0]) > 15) { this.live = true; for (const p of this.pts) p.copy(at); this.strength.fill(0); }
    this.t += dt;
    if (this.t > 0.02) { this.t %= 0.02; const l = this.pts.pop()!; l.copy(at); this.pts.unshift(l); this.strength.copyWithin(1, 0, TRAIL_N - 1); }
    this.pts[0].copy(at); this.strength[0] = s;
    let any = 0;
    const g = this.mesh.geometry, P = g.attributes.position.array, D = g.attributes.dirn.array, M = g.attributes.meta.array;
    for (let i = 0; i < TRAIL_N; i++) {
      const p = this.pts[i], n = this.pts[Math.min(i + 1, TRAIL_N - 1)], m = this.pts[Math.max(i - 1, 0)], w = this.strength[i] * (1 - i / (TRAIL_N - 1)) ** 1.8; any += w;
      for (let k = 0; k < 2; k++) { const o = (i * 2 + k) * 3; P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; D[o] = m.x - n.x; D[o + 1] = m.y - n.y; D[o + 2] = m.z - n.z; M[(i * 2 + k) * 2] = k ? 1 : -1; M[(i * 2 + k) * 2 + 1] = w; }
    }
    this.mesh.visible = any > 0.02;
    if (this.mesh.visible) for (const k of ['position', 'dirn', 'meta']) g.attributes[k].needsUpdate = true;
  }
}

export class Particles {
  group = new Group();
  private motes: Mesh; private mu; private to: DreamRecipe | null = null; private geo: InstancedBufferGeometry; private scale = 1;
  private bg: InstancedBufferGeometry; private pt: Float32Array; private bc: Float32Array; private vel = new Float32Array(BURST * 3); private life = new Float32Array(BURST); private span = new Float32Array(BURST).fill(1); private size = new Float32Array(BURST); private next = 0;
  private trailCol = { value: new Color('#fff') };
  trails: Trail[];
  constructor() {
    const max = 700, r = rng(5), s = new Float32Array(max * 4); for (let i = 0; i < s.length; i++) s[i] = r();
    this.geo = new InstancedBufferGeometry(); this.geo.setAttribute('position', new BufferAttribute(QUAD, 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('seed', new InstancedBufferAttribute(s, 4)); this.geo.instanceCount = 0;
    this.mu = { ...U, uFlow: { value: new Vector3() }, uM1: { value: new Color() }, uM2: { value: new Color() }, uRise: { value: 0 }, uSize: { value: 1 }, uShape: { value: 0 }, uFade: { value: 0 }, uBox: { value: 64 } };
    this.motes = new Mesh(this.geo, new ShaderMaterial({ vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, uniforms: this.mu, transparent: true, depthWrite: false, side: DoubleSide })); this.motes.frustumCulled = false; this.motes.renderOrder = 21;
    this.bg = new InstancedBufferGeometry(); this.bg.setAttribute('position', new BufferAttribute(QUAD, 3)); this.bg.setIndex([0, 1, 2, 0, 2, 3]);
    this.pt = new Float32Array(BURST * 4); this.bc = new Float32Array(BURST * 4);
    this.bg.setAttribute('pt', new InstancedBufferAttribute(this.pt, 4).setUsage(DynamicDrawUsage)); this.bg.setAttribute('tint4', new InstancedBufferAttribute(this.bc, 4).setUsage(DynamicDrawUsage));
    const b = new Mesh(this.bg, new ShaderMaterial({ vertexShader: BURST_VERT, fragmentShader: BURST_FRAG, transparent: true, depthWrite: false })); b.frustumCulled = false; b.renderOrder = 23;
    this.trails = [0, 1, 2].map(() => new Trail(this.trailCol));
    this.group.add(this.motes, b, ...this.trails.map((t) => t.mesh));
  }
  density(k: number) { this.scale = k; if (this.to) this.geo.instanceCount = Math.floor(this.to.motes.count * k); }
  shift(d: Vector3) { for (const t of this.trails) t.shift(d); for (let i = 0; i < BURST; i++) { this.pt[i * 4] += d.x; this.pt[i * 4 + 1] += d.y; this.pt[i * 4 + 2] += d.z; } }

  burst(p: Vector3, n: number, speed: number, hexes: string[], up = 1, size = 0.13, drift?: Vector3) {
    const c = new Color();
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % BURST, a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.8);
      this.pt[i * 4] = p.x + Math.cos(a) * 0.3; this.pt[i * 4 + 1] = p.y; this.pt[i * 4 + 2] = p.z + Math.sin(a) * 0.3;
      this.vel[i * 3] = Math.cos(a) * s + (drift?.x ?? 0); this.vel[i * 3 + 1] = Math.random() * s * up + (drift?.y ?? 0); this.vel[i * 3 + 2] = Math.sin(a) * s + (drift?.z ?? 0);
      this.life[i] = this.span[i] = 0.45 + Math.random() * 0.6; this.size[i] = size * (0.6 + Math.random());
      c.set(hexes[k % hexes.length]).toArray(this.bc, i * 4);
    }
  }
  update(dt: number, r: DreamRecipe, vel: Vector3) {
    const u = this.mu;
    if (this.to !== r) {
      // Old motes fade before the new ones appear.
      u.uFade.value = Math.max(0, u.uFade.value - dt * 2.2);
      if (u.uFade.value <= 0) { this.to = r; const m = r.motes; u.uM1.value.set(m.color); u.uM2.value.set(m.color2); u.uRise.value = m.rise; u.uSize.value = m.size; u.uShape.value = SHAPES[m.shape]; this.trailCol.value.set(r.tavi.glow); this.density(this.scale); }
    } else u.uFade.value = Math.min(1, u.uFade.value + dt * 1.2);
    u.uFlow.value.lerp(vel, 1 - Math.exp(-6 * dt));
    for (let i = 0; i < BURST; i++) {
      if (this.life[i] <= 0) { this.pt[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.span[i]), dr = Math.exp(-2.2 * dt);
      for (let q = 0; q < 3; q++) { this.vel[i * 3 + q] *= dr; this.pt[i * 4 + q] += this.vel[i * 3 + q] * dt; }
      this.vel[i * 3 + 1] -= 5 * dt; this.pt[i * 4 + 3] = this.size[i] * (0.4 + 0.6 * k); this.bc[i * 4 + 3] = k * 0.85;
    }
    this.bg.attributes.pt.needsUpdate = true; this.bg.attributes.tint4.needsUpdate = true;
  }
}
