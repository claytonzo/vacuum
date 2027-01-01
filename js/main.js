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

const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const game = createGame(Date.now() >>> 0, today);
game.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = createAudio();
const input = createInput({ onGesture: audio.unlock, onMute: audio.toggleMute });

try {
  game.high = Number(localStorage.getItem('vacuum-high')) || 0;
  game.achievements = JSON.parse(localStorage.getItem('vacuum-achievements')) || [];
} catch { /* storage blocked */ }

// copying needs a real key press or tap, so it is handled here, not in the game loop
async function share() {
  if (game.mode !== 'over') return;
  const kind = game.daily ? `Daily Clean ${game.today}` : 'Suck It!';
  const result = `${kind}\nHouse ${game.level} · ${game.score} points · ${'★'.repeat(Math.min(game.stars, 12))}\nhttps://vacuum.fandre.com`;
  try {
    await navigator.clipboard.writeText(result);
    game.copied = true;
  } catch { /* clipboard blocked */ }
}
addEventListener('keydown', (e) => { if (e.code === 'KeyC' && !e.metaKey && !e.ctrlKey) share(); });
document.getElementById('share')?.addEventListener('click', share);

// pause when the tab is hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'play') game.mode = 'paused';
});

const TICK = 1000 / 60;
let last = performance.now(), owed = 0, frame = 0, saved = game.high, badges = game.achievements.length;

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
  if (game.achievements.length > badges) {
    badges = game.achievements.length;
    try { localStorage.setItem('vacuum-achievements', JSON.stringify(game.achievements)); } catch { /* storage blocked */ }
  }
  if (game.mode !== 'over') game.copied = false;
  render(ctx, game, frame);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
