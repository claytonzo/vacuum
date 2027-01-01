// Draws every screen onto a stand-in canvas: a crash here freezes the real game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, startLevel, VACUUMS } from '../js/game.js';
import { render } from '../js/render.js';

const canvas = new Proxy({}, {
  get: (target, key) => target[key] ?? (() => ({ addColorStop() {} })),
  set: (target, key, value) => { target[key] = value; return true; },
});

test('every screen draws, reached the way a player reaches it', () => {
  const g = createGame(1);
  const seen = new Set();
  const frame = (input = {}) => {
    step(g, input);
    seen.add(g.mode);
    render(canvas, g, seen.size);
  };
  const tap = (key) => { frame(); frame({ [key]: true }); frame(); };
  frame();
  tap('start');
  for (let i = 0; i < VACUUMS.length; i++) tap('right');
  tap('up');
  tap('up');
  tap('start');
  for (let i = 0; i < 200; i++) frame();
  tap('pause');
  tap('pause');
  Object.assign(g.world, { mess: [], bunnies: [], boss: null });
  for (let i = 0; i < 320; i++) frame();
  tap('jump');
  g.lives = 1;
  g.invulnerable = 0;
  g.shield = false;
  for (let i = 0; i < 200; i++) frame();
  g.world.monsters[0].wait = 0;
  Object.assign(g.world.monsters[0], { x: g.player.x, y: g.player.y, floor: g.player.floor });
  g.invulnerable = 0;
  g.shield = false;
  for (let i = 0; i < 200; i++) frame();
  assert.deepEqual([...seen].sort(), ['clear', 'hurt', 'intro', 'over', 'paused', 'play', 'select', 'title', 'upgrade']);
});

test('every kind of house draws', () => {
  for (let level = 1; level <= 12; level++) {
    const g = createGame(level);
    startLevel(g, level);
    render(canvas, g, 1);
    g.mode = 'play';
    for (let i = 0; i < 900; i++) {
      g.invulnerable = 2;
      step(g, { suck: i % 100 < 40 });
      render(canvas, g, i);
    }
  }
});
