import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, buildLevel, startLevel, FLOORS, VACUUMS, BIN, LEFT, RIGHT, HAZARD_HALF } from '../js/game.js';

const run = (g, ticks, input = {}) => { for (let i = 0; i < ticks; i++) step(g, input); };
const tap = (g, key) => { step(g, {}); step(g, { [key]: true }); step(g, {}); };

// a room with nothing in it except what a test adds
function room(choice = 0) {
  const g = createGame(1);
  g.choice = choice;
  startLevel(g, 1);
  g.mode = 'play';
  Object.assign(g.world, { hazards: [], mess: [{ type: 'dust', floor: 0, x: 240 }], bunnies: [], monsters: [], powerups: [] });
  g.invulnerable = 0;
  g.powerTimer = 1e9;
  return g;
}

test('title, vacuum choice, then the first room', () => {
  const g = createGame(1);
  tap(g, 'start');
  assert.equal(g.mode, 'select');
  tap(g, 'right');
  tap(g, 'start');
  assert.deepEqual([g.mode, g.choice, g.level, g.lives], ['intro', 1, 1, 3]);
  run(g, 130);
  assert.equal(g.mode, 'play');
});

for (const [choice, v] of VACUUMS.entries()) {
  for (const type of ['poop', 'lego', 'puddle', 'sock']) {
    test(`${v.name} can jump over ${type}`, () => {
      const g = room(choice);
      g.world.hazards.push({ type, floor: 4, x: 200 });
      g.player.x = 200 - HAZARD_HALF[type] - 12;
      step(g, { right: true, jump: true });
      run(g, 45, { right: true });
      assert.deepEqual([g.mode, g.lives, g.clog, g.world.hazards.length], ['play', 3, 0, 1]);
      assert.ok(g.player.x > 200 + HAZARD_HALF[type]);
    });
  }
}

test('driving into dog poop costs a vacuum and says why', () => {
  const g = room();
  g.world.hazards.push({ type: 'poop', floor: 4, x: 100 });
  run(g, 60, { right: true });
  assert.deepEqual([g.mode, g.lives, g.cause], ['hurt', 2, 'poop']);
  run(g, 120);
  assert.equal(g.mode, 'play');
});

test('jumping never reaches the floor above, and walls hold', () => {
  const g = room();
  let highest = g.player.y;
  step(g, { jump: true });
  for (let i = 0; i < 60; i++) { step(g, {}); highest = Math.min(highest, g.player.y); }
  assert.ok(highest > FLOORS[3] + 10);
  run(g, 400, { left: true });
  assert.equal(g.player.x, LEFT);
  run(g, 400, { right: true });
  assert.equal(g.player.x, RIGHT);
});

test('ladders go up and down', () => {
  const g = room();
  const ladder = g.world.ladders.find((l) => l.top === 3);
  g.player.x = ladder.x + 4;
  run(g, 60, { up: true });
  assert.deepEqual([g.player.floor, g.player.y, g.player.on], [3, FLOORS[3], 'ground']);
  run(g, 60, { down: true });
  assert.deepEqual([g.player.floor, g.player.y], [4, FLOORS[4]]);
});

test('suction pulls in distant mess', () => {
  const g = room(2);
  g.world.mess.push({ type: 'crumb', floor: 4, x: g.player.x + 90 });
  run(g, 60, { suck: true });
  assert.equal(g.bag, 1);
  assert.equal(g.score, 10);
});

test('suction overheats and recovers', () => {
  const g = room(2);
  run(g, 100, { suck: true });
  assert.deepEqual([g.overheated, g.sucking], [true, false]);
  run(g, 200);
  assert.equal(g.overheated, false);
});

test('a full bag takes nothing until emptied at the bin', () => {
  const g = room(0);
  g.bag = VACUUMS[0].bag;
  g.world.mess.push({ type: 'dust', floor: 4, x: 80 });
  run(g, 30, { right: true });
  assert.equal(g.world.mess.length, 2);
  g.player.x = BIN.x;
  step(g, {});
  assert.equal(g.bag, 0);
});

test('cleaning the last piece moves on to a harder room', () => {
  const g = room();
  g.world.mess = [{ type: 'dust', floor: 4, x: g.player.x }];
  step(g, {});
  assert.equal(g.mode, 'clear');
  run(g, 250);
  assert.deepEqual([g.mode, g.level, g.world.room], ['intro', 2, 'Living Room']);
  assert.ok(g.world.dog);
});

test('the monster finds a player on another floor, and turbo eats it', () => {
  const g = room();
  g.world.monsters.push({ floor: 0, x: 40, y: FLOORS[0], wait: 0, stun: 0, dir: 1, climb: 0 });
  for (let i = 0; i < 4000 && g.mode === 'play'; i++) step(g, {});
  assert.deepEqual([g.mode, g.cause], ['hurt', 'monster']);

  const h = room();
  h.turbo = 100;
  h.world.monsters.push({ floor: 4, x: h.player.x + 10, y: FLOORS[4], wait: 0, stun: 0, dir: 1, climb: 0 });
  step(h, {});
  assert.deepEqual([h.mode, h.score], ['play', 250]);
});

test('pause freezes the room', () => {
  const g = room();
  tap(g, 'pause');
  const x = g.player.x;
  run(g, 60, { right: true });
  assert.deepEqual([g.mode, g.player.x], ['paused', x]);
});

test('every generated room is fair', () => {
  for (let seed = 0; seed < 300; seed++) {
    for (let level = 1; level <= 12; level++) {
      const w = buildLevel(level, seed);
      for (let top = 0; top < 4; top++) assert.ok(w.ladders.some((l) => l.top === top), `ladder ${seed}/${level}/${top}`);
      assert.ok(w.mess.length >= 8, `mess ${seed}/${level}`);
      for (const h of w.hazards) {
        assert.ok(!w.hazards.some((o) => o !== h && o.floor === h.floor && Math.abs(o.x - h.x) < 76));
        assert.ok(!w.ladders.some((l) => (l.top === h.floor || l.top === h.floor - 1) && Math.abs(l.x - h.x) < 38));
        assert.ok(!(h.floor === 4 && h.x < 110));
      }
    }
  }
});

test('long random play never crashes', () => {
  for (let seed = 0; seed < 20; seed++) {
    const g = createGame(seed);
    g.choice = seed % 4;
    startLevel(g, 1 + (seed % 7));
    let input = {};
    for (let i = 0; i < 20000; i++) {
      if (i % 20 === 0) input = Object.fromEntries(['left', 'right', 'up', 'down', 'jump', 'suck'].map((k) => [k, g.random() < 0.3]));
      if (g.mode === 'over') startLevel(g, 6);
      g.lives = Math.max(g.lives, 1);
      step(g, input);
      assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y));
    }
  }
});

test('the dog walks smoothly and only changes floor out of sight', () => {
  for (let seed = 0; seed < 40; seed++) {
    const g = createGame(seed);
    startLevel(g, 2);
    g.mode = 'play';
    Object.assign(g.world, { monsters: [] });
    const dog = g.world.dog;
    let { x, floor, vx } = dog, turns = 0;
    for (let i = 0; i < 6000; i++) {
      g.invulnerable = 2;
      step(g, {});
      assert.ok(Math.abs(dog.x - x) <= 1, `jumped sideways, seed ${seed}`);
      if (dog.floor !== floor) assert.ok(dog.x < 0 || dog.x > 480, `changed floor on screen at x=${dog.x}, seed ${seed}`);
      if (Math.sign(dog.vx) !== Math.sign(vx)) turns++;
      ({ x, floor, vx } = dog);
    }
    assert.ok(turns >= 2 && turns <= 10, `turned ${turns} times, seed ${seed}`);
  }
});
