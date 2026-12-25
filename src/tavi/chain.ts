import { Quaternion, Vector3 } from 'three';

const f = new Vector3(), tgt = new Vector3(), d = new Vector3();
/** A springy chain: trunk, ear or tail. It chases a posed shape while inertia, air and gravity pull it about. */
export class Chain {
  p: Vector3[] = []; v: Vector3[] = [];
  /** Posed direction of each segment, world space. */
  dir: Vector3[] = [];
  /** World rotation of each segment. */
  q: Quaternion[] = [];
  carry = 0.86; stiff = 130; drag = 9; weight = 5; wind = 1;
  private last = new Vector3(); private live = false; private acc = 0;
  /** Scale per segment length, used to stretch the tail. */
  stretch = 1;
  /** 1 = follow the posed shape exactly, with no spring. */
  rigid = 0;
  constructor(readonly n: number, readonly len: number, readonly bind: Vector3) {
    for (let i = 0; i <= n; i++) { this.p.push(new Vector3()); this.v.push(new Vector3()); }
    for (let i = 0; i < n; i++) { this.dir.push(new Vector3(0, 0, 1)); this.q.push(new Quaternion()); }
  }
  shift(o: Vector3) { for (const p of this.p) p.add(o); this.last.add(o); }
  reset() { this.live = false; }

  update(dt: number, root: Vector3, rootVel: Vector3, frame: Quaternion, size: number) {
    const L = this.len * size * this.stretch, n = this.n;
    if (!this.live || root.distanceTo(this.last) > 12) {
      this.live = true; this.p[0].copy(root);
      for (let i = 0; i < n; i++) { this.p[i + 1].copy(this.p[i]).addScaledVector(this.dir[i], L); this.v[i + 1].set(0, 0, 0); }
      this.last.copy(root);
    }
    f.subVectors(root, this.last);
    for (let i = 1; i <= n; i++) this.p[i].addScaledVector(f, this.carry);
    this.last.copy(root); this.p[0].copy(root);
    const h = 1 / 120;
    this.acc = Math.min(this.acc + dt, 0.05);
    // Air pushes back against fast travel, up to a limit so nothing flattens completely.
    const sp = rootVel.length(), air = sp > 0.5 ? (-this.wind * Math.min(sp * 2.4, 46)) / sp : 0;
    while (this.acc >= h) {
      this.acc -= h;
      tgt.copy(root);
      for (let i = 1; i <= n; i++) {
        const t = i / n, v = this.v[i], p = this.p[i];
        // Chase the shape as hung from where the previous link really is.
        tgt.copy(this.p[i - 1]).addScaledVector(this.dir[i - 1], L);
        const k = this.stiff * (1 - 0.55 * t);
        v.addScaledVector(f.subVectors(tgt, p), k * h);
        v.addScaledVector(rootVel, air * t * h);
        v.y -= this.weight * h;
        v.multiplyScalar(Math.exp(-this.drag * h));
        p.addScaledVector(v, h);
        d.subVectors(p, this.p[i - 1]);
        const l = d.length() || 1;
        f.copy(this.p[i - 1]).addScaledVector(d, L / l);
        v.addScaledVector(d.subVectors(f, p), 0.35 / h).clampLength(0, 22);
        p.copy(f);
      }
    }
    if (this.rigid > 0.01) {
      tgt.copy(root);
      for (let i = 1; i <= n; i++) { tgt.addScaledVector(this.dir[i - 1], L); this.p[i].lerp(tgt, this.rigid); }
    }
    this.orient(frame);
  }
  /** Turns point positions into twist-free segment rotations. */
  orient(frame: Quaternion) {
    let parent = frame;
    for (let i = 0; i < this.n; i++) {
      d.subVectors(this.p[i + 1], this.p[i]).normalize();
      f.copy(this.bind).applyQuaternion(parent);
      this.q[i].setFromUnitVectors(f, d).multiply(parent);
      parent = this.q[i];
    }
  }
}
