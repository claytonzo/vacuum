import { createGame, step } from './game.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const scale = Math.min(3, Math.ceil(window.devicePixelRatio || 1) + 1);
canvas.width = 480 * scale;
canvas.height = 336 * scale;
ctx.scale(scale, scale);

const game = createGame();
const audio = createAudio();
const input = createInput({ onGesture: audio.unlock, onMute: audio.toggleMute });

try { game.high = Number(localStorage.getItem('vacuum-high')) || 0; } catch { /* storage blocked */ }

// pause when the tab is hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'play') game.mode = 'paused';
});

const TICK = 1000 / 60;
let last = performance.now(), owed = 0, frame = 0, saved = game.high;

function loop(now) {
  owed = Math.min(owed + now - last, 200);
  last = now;
  while (owed >= TICK) {
    step(game, input.read());
    audio.update(game);
    owed -= TICK;
    frame++;
  }
  if (game.high > saved && (game.mode === 'over' || game.mode === 'clear' || game.mode === 'hurt')) {
    saved = game.high;
    try { localStorage.setItem('vacuum-high', String(saved)); } catch { /* storage blocked */ }
  }
  render(ctx, game, frame);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
