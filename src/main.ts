import { Game } from './game';
import { nursery, nurseryLoop } from './dreams/nursery';
import { dreamLoop } from './dreams/index';
import { loadSettings, Menu, titleScreen } from './ui/menu';
import { Sound } from './audio/sound';
import { trouble } from './ui/trouble';
import { guide } from './sim/guide';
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
  visit: (i) => void (async () => { if (!room.el.hidden) await switching('dream'); game.visit(i); })(),
  quality: (q) => game.setQuality(q), sound: (on) => sound?.setOn(on), calm: (c) => { game.setCalm(c); },
}, dreamLoop.route!.map((i) => ({ i, title: dreamLoop.recipes[i].title })));
const name = document.createElement('div'); name.className = 'name'; name.setAttribute('aria-live', 'polite'); document.body.append(name);
/** The dream's name drifts by as Tavi arrives. */
game.onDream = (r) => { name.textContent = r.title; name.classList.remove('on'); void name.offsetWidth; name.classList.add('on'); };
let busy = false;
let sound: Sound | null = null, audio: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this runs from one. */
const wakeSound = () => {
  try { audio ??= new AudioContext({ latencyHint: 'interactive' }); void audio.resume(); sound ??= new Sound(audio); sound.setOn(settings.sound); } catch { /* the dream works in silence too */ }
};
game.onEvent = (e, r) => sound?.event(e.type, e.power, r);
document.addEventListener('visibilitychange', () => { if (document.hidden) void audio?.suspend(); else void audio?.resume(); });
(window as never as Record<string, unknown>).taviRoom = room;
(window as never as Record<string, unknown>).TaviSound = Sound;
(window as never as Record<string, unknown>).taviGuide = guide;
game.onMenu = () => menu.toggle();
game.tick = (dt) => room.update(dt);
game.setCalm(settings.calm); game.setQuality(settings.quality);

const inRoom = query.has('room');
await game.load(inRoom ? nurseryLoop : dreamLoop, (x) => title?.progress(x));
room.open(inRoom && !query.has('bare'));
document.body.dataset.ready = '1';

if (!testing) {
  game.draw();
  await title!.ready(); wakeSound();
  // Fullscreen and landscape, where the phone allows it.
  if (document.body.classList.contains('is-touch')) {
    // Never waited for: some viewers do not answer, and the dream must start regardless.
    void (async () => { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape'); } catch { /* fine without */ } })();
  }
  document.body.dataset.playing = '1';
  let last = performance.now(), bad = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = (now - last) / 1000; last = now;
    if (busy) return;
    try { frame(dt); bad = 0; } catch (e) { trouble.note('While playing', e); if (++bad === 5) trouble.show('The dream got stuck', 'Please copy this report and paste it to Claude, then tap Try again.'); }
  };
  const frame = (dt: number) => {
    if (!menu.open) { game.pace(dt); game.update(dt); } else game.input.read(0);
    if (sound) {
      const p = game.player, w = game.world, r = w.loop.recipes[Math.max(0, game.recipeIndex)];
      sound.setDuck(menu.open ? 0.35 : 1);
      sound.update(dt, r, { speed: p.speed, mode: p.mode, grounded: p.grounded, turn: p.turnRate, under: p.inLiquid, solid: p.inSolid, cloud: w.cloudOver(p.pos) });
    }
    game.draw();
  };
  requestAnimationFrame(loop);
}
