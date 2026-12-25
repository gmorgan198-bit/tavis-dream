/** What each quality step costs. `ratio` is drawn pixels per CSS pixel, never more than the screen has. */
export interface Tier { name: 'low' | 'medium' | 'high'; ratio: number; glow: boolean; samples: number; motes: number; reflect: boolean }
export const TIERS: Tier[] = [
  { name: 'low', ratio: 0.75, glow: false, samples: 0, motes: 0.35, reflect: false },
  { name: 'low', ratio: 1, glow: false, samples: 0, motes: 0.5, reflect: false },
  { name: 'medium', ratio: 1.1, glow: true, samples: 0, motes: 0.75, reflect: false },
  { name: 'medium', ratio: 1.4, glow: true, samples: 2, motes: 1, reflect: false },
  { name: 'high', ratio: 1.6, glow: true, samples: 4, motes: 1, reflect: true },
  { name: 'high', ratio: 2, glow: true, samples: 4, motes: 1, reflect: true },
];
const FIXED: Record<string, number> = { low: 1, medium: 3, high: 5 };

/**
 * Auto quality. Steps down quickly when frames run long, and up slowly when they are steady.
 * A step that proved too heavy is not tried again, so the picture never flickers between two levels.
 */
export class Governor {
  level = 3; auto = true; private cap = TIERS.length - 1; private slow = 0; private good = 0; private rest = 2;
  set(q: string) { this.auto = !(q in FIXED); this.level = this.auto ? 3 : FIXED[q]; this.cap = TIERS.length - 1; this.slow = this.good = 0; this.rest = 2; }
  get tier() { return TIERS[this.level]; }
  /** Feed real frame times in seconds. True when the level changed. */
  frame(dt: number) {
    if (!this.auto || dt > 0.25) return false; // a long gap is a hidden tab, not a slow phone
    if (this.rest > 0) { this.rest -= dt; return false; }
    if (dt > 0.0215) { this.slow += dt; this.good = Math.max(0, this.good - dt * 4); } else { this.slow = Math.max(0, this.slow - dt * 1.5); this.good += dt; }
    if (this.slow > 0.9 && this.level > 0) { this.cap = --this.level; this.slow = this.good = 0; this.rest = 1; return true; }
    if (this.good > 12 && this.level < this.cap) { this.level++; this.slow = this.good = 0; this.rest = 1; return true; }
    return false;
  }
}
