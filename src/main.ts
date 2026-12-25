import { Game } from './game';
import { nurseryLoop } from './dreams/nursery';
import { CSS } from './ui/style.css';

const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
const game = new Game();
const testing = new URLSearchParams(location.search).has('test');
(window as never as Record<string, unknown>).tavi = game;
await game.load(nurseryLoop, () => {});
document.body.dataset.ready = '1';
if (!testing) {
  let last = performance.now();
  const loop = (now: number) => { requestAnimationFrame(loop); game.update((now - last) / 1000); last = now; game.draw(); };
  requestAnimationFrame(loop);
}
