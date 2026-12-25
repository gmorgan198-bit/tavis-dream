import { Game } from './game';
import { nursery, nurseryLoop } from './dreams/nursery';
import { dreamLoop } from './dreams/index';
import { loadSettings, Menu, titleScreen } from './ui/menu';
import { Room } from './ui/room';
import { CSS, CSS_MENU } from './ui/style.css';

const style = document.createElement('style'); style.textContent = CSS + CSS_MENU; document.head.append(style);
const query = new URLSearchParams(location.search), testing = query.has('test');
const turn = document.createElement('div'); turn.className = 'turn'; turn.textContent = 'Best with the phone on its side'; document.body.append(turn);
const title = testing ? null : titleScreen();
await new Promise((f) => setTimeout(f, 30));

const settings = loadSettings();
const game = new Game();
(window as never as Record<string, unknown>).tavi = game;
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('is-touch');

const switching = async (into: 'dream' | 'room') => {
  busy = true; room.open(into === 'room');
  await game.load(into === 'room' ? nurseryLoop : dreamLoop, () => {}); busy = false;
};
const room = new Room(game, [nursery, ...dreamLoop.recipes.filter((r) => r !== nursery)].map((r) => r.tavi), () => void switching('dream'));
const menu = new Menu(game, settings, {
  room: () => void switching('room'), restart: () => void game.restart(),
  quality: (q) => game.setQuality(q), sound: () => {}, calm: (c) => { game.setCalm(c); },
});
let busy = false;
(window as never as Record<string, unknown>).taviRoom = room;
game.onMenu = () => menu.toggle();
game.tick = (dt) => room.update(dt);
game.setCalm(settings.calm); game.setQuality(settings.quality);

const inRoom = query.has('room');
await game.load(inRoom ? nurseryLoop : dreamLoop, (x) => title?.progress(x));
room.open(inRoom && !query.has('bare'));
document.body.dataset.ready = '1';

if (!testing) {
  game.draw();
  await title!.ready();
  // Fullscreen and landscape, where the phone allows it.
  if (document.body.classList.contains('is-touch')) {
    try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape'); } catch { /* fine without */ }
  }
  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = (now - last) / 1000; last = now;
    if (busy) return;
    if (!menu.open) { game.pace(dt); game.update(dt); } else game.input.read(0);
    game.draw();
  };
  requestAnimationFrame(loop);
}
