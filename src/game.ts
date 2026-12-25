import { ColorManagement, Group, LinearSRGBColorSpace, Material, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { Loop } from './dreams/recipe';
import { Input } from './core/input';
import { FollowCamera } from './sim/camera';
import { Player } from './sim/player';
import { World } from './sim/world';
import { buildWorld, eyeU, hookU, makeSky } from './gfx/build';
import { blendEnv, easeU, setInner, U } from './gfx/env';
import { Tavi } from './tavi/tavi';
import { TouchControls } from './ui/touch';

ColorManagement.enabled = false;
const STEP = 1 / 120;

export class Game {
  canvas = document.createElement('canvas');
  renderer: WebGLRenderer; scene = new Scene(); camera = new PerspectiveCamera(62, 2, 0.12, 1600);
  input: Input; touch: TouchControls;
  world!: World; player!: Player; follow!: FollowCamera; groups: Group[] = [];
  time = 0; private acc = 0; at = new Vector3();
  tavi = new Tavi(); recipeIndex = -1;

  constructor() {
    document.body.prepend(this.canvas);
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.input = new Input(this.canvas); this.touch = new TouchControls(this.input, this.canvas);
    this.scene.add(makeSky(), this.tavi.mesh);
    addEventListener('resize', () => this.resize()); this.resize();
  }
  onMenu = () => {}; tick = (_dt: number) => {}; private calm = false;
  setCalm(c: boolean) { this.calm = c; if (this.follow) this.follow.motion = c ? 0 : 1; }
  restart() { this.player.place(new Vector3(...this.world.loop.start)); this.follow.snap(this.player); this.tavi.reset(); }
  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  async load(loop: Loop, progress: (x: number) => void) {
    if (this.groups.length) { this.scene.remove(...this.groups); for (const g of this.groups) g.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as Material)?.dispose?.(); }); }
    this.input.script = null; this.recipeIndex = -1; this.acc = 0;
    this.world = new World(loop); this.player = new Player(this.world); this.follow = new FollowCamera(this.world); this.setCalm(this.calm);
    const it = buildWorld(this.world);
    let t = performance.now();
    for (;;) {
      const r = it.next();
      if (r.done) { this.groups = r.value; break; }
      if (performance.now() - t > 24) { progress(r.value); await new Promise((f) => setTimeout(f)); t = performance.now(); }
    }
    this.scene.add(...this.groups);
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
      for (const e of p.events) { if (e.delta) { this.follow.shift(e.delta); this.tavi.shift(e.delta); } this.tavi.react(e.type, e.power); }
      p.events.length = 0;
    }
    this.at.lerpVectors(p.prev, p.pos, this.acc / STEP);
    this.follow.update(dt, p, f.lookX, f.lookY, this.at);
    blendEnv(recipe, dt);
    const di = w.loop.recipes.indexOf(recipe);
    if (di !== this.recipeIndex) { this.tavi.setColours(recipe.tavi, this.recipeIndex < 0); this.recipeIndex = di; }
    this.tavi.update(dt, p, this.at, this.camera.position);
    U.uTime.value = this.time; U.uTavi.value.copy(this.at);
    const seen = p.inSolid || p.sinceSolid < 1 || p.inLiquid !== w.inLiquid(this.follow.pos);
    easeU('uXray', seen ? 1 : 0, 6, dt); easeU('uInside', this.follow.inside ? 1 : 0, 7, dt); easeU('uCloud', w.cloudAt(this.follow.pos.y), 9, dt);
    setInner(recipe.palette.inner, dt);
    for (let i = 0; i < 4; i++) {
      const q = w.patches[i], u = U.uPatch.value[i];
      if (q) u.set(q.p.x, q.p.y, q.p.z, q.r * Math.min(1, q.age / 0.35) * Math.min(1, (q.life - q.age) / 2)); else u.set(0, -9999, 0, 0);
    }
    U.uGround.value.copy(this.at);
    if (p.nearSwing) hookU.uHook.value.copy(p.nearSwing.p); else hookU.uHook.value.set(0, -9999, 0);
    this.watch(dt);
    this.touch.hint(!!p.nearSwing);
  }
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
    this.groups.forEach((g, i) => { const b = this.world.loop.recipes[i].band, y = c.position.y; g.visible = this.groups.length === 1 || (y > b[0] - 60 && y < b[1] + (i === 1 ? 190 : 60)); });
    this.renderer.render(this.scene, c);
  }
}
