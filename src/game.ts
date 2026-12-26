import { ColorManagement, Group, Matrix4, Quaternion, LinearSRGBColorSpace, CubeCamera, Material, Mesh, WebGLCubeRenderTarget, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { DreamRecipe, Loop } from './dreams/recipe';
import { Governor } from './core/quality';
import { Input } from './core/input';
import { FollowCamera } from './sim/camera';
import { Player } from './sim/player';
import { World } from './sim/world';
import { buildWorld, eyeU, hookU, makeSky } from './gfx/build';
import { blendEnv, easeU, setInner, U } from './gfx/env';
import { Tavi } from './tavi/tavi';
import { Particles } from './gfx/particles';
import { Post } from './gfx/post';
import type { GameEvent } from './sim/player';
import { trouble } from './ui/trouble';
import { TouchControls } from './ui/touch';

ColorManagement.enabled = false;
const q0 = new Quaternion(), m0 = new Matrix4(), v0 = new Vector3();
const STEP = 1 / 120;

export class Game {
  canvas = document.createElement('canvas');
  renderer: WebGLRenderer; scene = new Scene(); camera = new PerspectiveCamera(62, 2, 0.12, 1600);
  input: Input; touch: TouchControls;
  world!: World; player!: Player; follow!: FollowCamera; groups: Group[] = [];
  time = 0; private acc = 0; at = new Vector3();
  tavi = new Tavi(); recipeIndex = -1; fx = new Particles(); post: Post; private mirror = new CubeCamera(0.5, 400, new WebGLCubeRenderTarget(96)); private face = 0; private rip = 0; reflect = false; ratio = 1; governor = new Governor();

  constructor() {
    document.body.prepend(this.canvas);
    try { this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' }); }
    catch (e) {
      // Some phones refuse the fast setting. A canvas that failed once cannot be reused.
      trouble.note('Fast graphics refused', e); const c = document.createElement('canvas'); this.canvas.replaceWith(c); this.canvas = c;
      this.renderer = new WebGLRenderer({ canvas: c, antialias: false });
    }
    this.renderer.debug.onShaderError = (gl, prog, vs, fs) => {
      const info = [gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join(' | '); if (gl.isContextLost()) return;
      trouble.fail('Shader refused by this graphics chip', info);
    };
    let lost = 0;
    this.canvas.addEventListener('webglcontextlost', () => { trouble.note('Graphics', 'the phone took the graphics away, probably short of memory'); lost = window.setTimeout(() => trouble.show('The picture stopped', 'The phone ran short of graphics memory. Close other apps, tap Try again, and choose Low quality in the menu.'), 4000); });
    this.canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); this.setQuality('low'); });
    this.renderer.outputColorSpace = LinearSRGBColorSpace; this.post = new Post(this.renderer, 4);
    this.mirror.coordinateSystem = this.renderer.coordinateSystem; this.mirror.updateCoordinateSystem(); U.uMirror.value = this.mirror.renderTarget.texture;
    this.input = new Input(this.canvas); this.touch = new TouchControls(this.input, this.canvas);
    this.scene.add(makeSky(), this.tavi.mesh, this.fx.group);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q: string) { this.governor.set(q); this.applyTier(); }
  /** Called with real frame times while playing. */
  pace(dt: number) { if (this.governor.frame(dt)) this.applyTier(); }
  private applyTier() {
    const t = this.governor.tier;
    this.ratio = Math.min(t.ratio, Math.max(devicePixelRatio, t.ratio < 1 ? t.ratio : 1)); this.reflect = t.reflect;
    this.post.enabled = t.glow; this.post.setSamples(t.samples); this.fx.density(t.motes); this.resize();
    if (t.glow && !this.post.works()) { this.post.able = false; trouble.note('Glow', 'not supported by this graphics chip, using Low quality'); this.setQuality('low'); }
  }
  onMenu = () => {}; tick = (_dt: number) => {}; private calm = false;
  setCalm(c: boolean) { this.calm = c; if (this.follow) this.follow.motion = c ? 0 : 1; U.uFancy.value = c ? 0 : 1; }
  /** Drops Tavi into a dream, for the menu. */
  visit(i: number) { const r = this.world.loop.recipes[i]; this.player.place(new Vector3(...r.arrive)); this.follow.snap(this.player); this.tavi.reset(); blendEnv(r, 0, true); }
  onDream = (_r: DreamRecipe) => {};
  restart() { this.player.place(new Vector3(...this.world.loop.start)); this.follow.snap(this.player); this.tavi.reset(); }
  resize() {
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(innerWidth, innerHeight, false);
    this.post.size(Math.round(innerWidth * this.ratio), Math.round(innerHeight * this.ratio));
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  async load(loop: Loop, progress: (x: number) => void) {
    if (this.groups.length) { this.scene.remove(...this.groups); for (const g of this.groups) g.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as Material)?.dispose?.(); }); }
    this.input.script = null; this.recipeIndex = -1; this.acc = 0;
    this.world = new World(loop); this.world.anchors = U.uRipple.value; this.player = new Player(this.world); this.follow = new FollowCamera(this.world); this.setCalm(this.calm);
    const it = buildWorld(this.world);
    let t = performance.now();
    for (;;) {
      const r = it.next();
      if (r.done) { this.groups = r.value; break; }
      if (performance.now() - t > 24) { progress(r.value); await new Promise((f) => setTimeout(f)); t = performance.now(); }
    }
    this.scene.add(...this.groups);
    this.post.warm(this.scene, this.camera);
    this.player.place(new Vector3(...loop.start)); this.follow.snap(this.player); this.tavi.reset();
    blendEnv(loop.recipes[0], 0, true);
  }
  update(dt: number) {
    dt = Math.min(dt, 0.1);
    this.tick(dt);
    const f = this.input.read(dt); if (f.menu) this.onMenu();
    const p = this.player, w = this.world;
    const recipe = w.loop.recipes[w.dreamAt(p.pos)];
    this.acc += dt; this.time += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      p.gravityScale += (recipe.gravity - p.gravityScale) * 0.02;
      p.step(STEP, f, this.follow.yaw, this.follow.pitch); w.tick(STEP);
      for (const e of p.events) { if (e.delta) { this.follow.shift(e.delta); this.tavi.shift(e.delta); this.fx.shift(e.delta); if (e.turn !== undefined) { this.follow.spin(p.pos, e.turn); this.tavi.reset(); } } this.effect(e, recipe); this.tavi.react(e.type, e.power); }
      p.events.length = 0;
    }
    this.at.lerpVectors(p.prev, p.pos, this.acc / STEP);
    this.follow.update(dt, p, f.lookX, f.lookY, this.at);
    blendEnv(recipe, dt);
    const di = w.loop.recipes.indexOf(recipe);
    if (di !== this.recipeIndex) { this.tavi.setColours(recipe.tavi, this.recipeIndex < 0); this.recipeIndex = di; this.onDream(recipe); }
    this.tavi.update(dt, p, this.at, this.camera.position);
    const sp = p.speed, fast = Math.min(1, Math.max(0, (sp - 13) / 12)), ears = p.mode === 'glide' || p.mode === 'dive' ? Math.min(1, sp / 13) : p.mode === 'air' ? fast * 0.7 : 0;
    this.fx.trails[0].update(dt, this.tavi.earTips[0], ears); this.fx.trails[1].update(dt, this.tavi.earTips[1], ears);
    this.fx.trails[2].update(dt, this.tavi.tailTip, p.mode === 'swim' ? 0.7 : p.mode === 'ski' || p.spin > 0.3 ? 0.8 : p.mode === 'swing' ? 0 : fast * 0.6);
    if (p.mode === 'ski' && p.grounded && sp > 9 && Math.random() < dt * (14 + 34 * Math.min(1, Math.abs(p.turnRate)))) {
      this.fx.burst(this.tmp.copy(this.at).addScaledVector(p.normal, -0.5), 1, 2.5, [recipe.palette.light, recipe.palette.accent], 1.6, 0.16, this.tmp2.copy(p.vel).multiplyScalar(0.35));
    }
    this.fx.update(dt, recipe, p.vel);
    for (const q of U.uRipple.value) if (q.w >= 0) q.w = q.w > 1.5 ? -1 : q.w + dt;
    U.uTime.value = this.time; U.uTavi.value.copy(this.at);
    const seen = p.inSolid || p.sinceSolid < 1 || p.inLiquid !== w.inLiquid(this.follow.pos);
    easeU('uXray', seen ? 1 : 0, 6, dt); easeU('uInside', this.follow.inside ? 1 : 0, 7, dt); easeU('uCloud', w.cloudOver(this.follow.pos), 9, dt);
    setInner(recipe.palette.inner, dt);
    for (let i = 0; i < 4; i++) {
      const q = w.patches[i], u = U.uPatch.value[i];
      if (q) u.set(q.p.x, q.p.y, q.p.z, q.r * Math.min(1, q.age / 0.35) * Math.min(1, (q.life - q.age) / 2)); else u.set(0, -9999, 0, 0);
    }
    U.uGround.value.copy(this.at);
    if (p.nearSwing) hookU.uHook.value.copy(p.nearSwing.p); else hookU.uHook.value.set(0, -9999, 0);
    U.uSea.value = w.time;
    // On planets the whole scene is turned instead of Tavi, so the light and the stars must turn with it.
    const F = w.frame; q0.copy(F.q).conjugate(); if (F.on) U.uSunDir.value.applyQuaternion(q0);
    U.uTurn.value.setFromMatrix4(m0.makeRotationFromQuaternion(F.on ? F.q : q0.identity()));
    this.groups.forEach((g, i) => { if (!w.isRound(i)) return; if (F.on) { g.quaternion.copy(F.q).conjugate(); g.position.copy(F.o).negate().applyQuaternion(g.quaternion); } else { g.quaternion.identity(); g.position.set(0, 0, 0); } });
    this.watch(dt);
    this.touch.hint(!!p.nearSwing);
  }
  private tmp = new Vector3(); private tmp2 = new Vector3();
  onEvent = (_e: GameEvent, _r: DreamRecipe) => {};
  /** Rings and bursts that answer each move. */
  private effect(e: GameEvent, r: DreamRecipe) {
    const t = r.tavi, pal = [t.a, t.b, t.glow];
    const n = { land: 9, bounce: 14, enter: 18, breach: 22, release: 12, flap: 6, bloom: 26, grab: 8, flip: 8, dive: 5 } as Partial<Record<GameEvent['type'], number>>;
    const k = n[e.type]; this.onEvent(e, r);
    if (!k || (e.type === 'land' && e.power < 0.25)) return;
    this.tmp.copy(e.pos); if (e.type === 'land' || e.type === 'bounce' || e.type === 'bloom') this.tmp.y -= 0.45;
    this.fx.burst(this.tmp, Math.round(k * Math.min(1.4, 0.5 + e.power * 0.6)), 3 + 3 * e.power, pal, e.type === 'breach' ? 2 : 1);
    if (['land', 'bounce', 'enter', 'breach', 'bloom'].includes(e.type)) { const q = U.uRipple.value[this.rip++ % 4]; q.set(this.tmp.x, this.tmp.y, this.tmp.z, 0); }
  }
  /** One face of a tiny mirror per frame, seen from Tavi. */
  private mirrorStep() {
    U.uMirrorOn.value = 0;
    if (!this.reflect) return;
    const m = this.mirror, tex = U.uMirror.value, x = U.uXray.value, r = this.renderer;
    m.position.copy(this.at).y += 1; m.updateMatrixWorld(true);
    U.uMirror.value = this.blank.texture; U.uXray.value = 0; this.tavi.mesh.visible = this.fx.group.visible = false;
    r.setRenderTarget(m.renderTarget as WebGLCubeRenderTarget, this.face); r.render(this.scene, m.children[this.face] as PerspectiveCamera); r.setRenderTarget(null);
    this.face = (this.face + 1) % 6; this.tavi.mesh.visible = this.fx.group.visible = true;
    U.uMirror.value = tex; U.uXray.value = x; U.uMirrorOn.value = 1;
  }
  private blank = new WebGLCubeRenderTarget(1);
  /** The dragon's eye follows Tavi, widens as they come close, and blinks when they are far away. */
  private watch(dt: number) {
    const a = this.at, h = Math.max(a.y, 12), k = 1 - Math.exp(-2.5 * dt), g = eyeU.uGaze.value, d = Math.hypot(a.x, a.y, a.z);
    const gx = a.x / (h + Math.hypot(a.x, a.z)), gz = a.z / (h + Math.hypot(a.x, a.z));
    g.x += (gx * 0.45 - g.x) * k; g.y += (gz * 0.32 - g.y) * k;
    eyeU.uWide.value += ((d < 45 ? 1 : d < 130 ? 0.45 : 0.15) - eyeU.uWide.value) * k * 0.6;
    const t = this.time % 7.3, b = d > 40 && t < 0.7 ? Math.abs(t / 0.35 - 1) : 1;
    eyeU.uLid.value = b * 1.35 - 0.05;
  }
  draw() {
    const c = this.camera, f = this.follow;
    c.position.copy(f.pos); c.lookAt(f.look); c.fov = f.fov; c.updateProjectionMatrix();
    // Only the dreams that could be seen from here are drawn. Cloud and rock hide the change.
    this.groups.forEach((g, i) => { const b = this.world.loop.recipes[i].band, y = this.world.truth(c.position, v0).y; g.visible = this.groups.length === 1 || U.uCloud.value < 0.93 && (y > b[0] - 76 && y < b[1] + (i === 1 ? 190 : 76)); });
    this.mirrorStep();
    this.post.render(this.scene, c);
  }
}
