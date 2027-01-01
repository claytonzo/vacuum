import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, buildLevel, startLevel, stairEnds, FLOORS, VACUUMS, BIN, LEFT, RIGHT, HAZARD_HALF, bunnySize } from '../js/game.js';

const run = (g, ticks, input = {}) => { for (let i = 0; i < ticks; i++) step(g, input); };
const tap = (g, key) => { step(g, {}); step(g, { [key]: true }); step(g, {}); };

// a room with nothing in it except what a test adds
function room(choice = 0) {
  const g = createGame(1);
  g.choice = choice;
  startLevel(g, 1);
  g.mode = 'play';
  Object.assign(g.world, { hazards: [], mess: [{ type: 'dust', floor: 0, x: 240 }], bunnies: [], monsters: [], powerups: [], dogs: [], cat: null });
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
  for (const type of Object.keys(HAZARD_HALF).filter((t) => t !== 'poop')) {
    test(`${v.name} can jump over ${type}`, () => {
      const g = room(choice);
      g.world.hazards.push({ type, floor: 4, x: 200 });
      g.player.x = 200 - HAZARD_HALF[type] - 12;
      step(g, { right: true, jump: true });
      run(g, 45, { right: true });
      assert.deepEqual([g.mode, g.lives, g.clog, g.slide, g.world.hazards.length], ['play', 3, 0, 0, 1]);
      assert.ok(g.player.x > 200 + HAZARD_HALF[type]);
    });
  }
}

test('driving into dog poop only slows you down, for a while', () => {
  const g = room();
  g.world.hazards.push({ type: 'poop', floor: 4, x: 100 });
  for (let i = 0; i < 80 && g.muck === 0; i++) step(g, { right: true });
  assert.deepEqual([g.mode, g.lives, g.shield, g.world.hazards.length], ['play', 3, false, 0]);
  let x = g.player.x;
  run(g, 20, { right: true });
  const slow = g.player.x - x;
  run(g, 300);
  x = g.player.x;
  run(g, 20, { right: true });
  assert.ok(slow < (g.player.x - x) * 0.7);
});

test('sticky wheels do not shorten a jump', () => {
  for (const [choice] of VACUUMS.entries()) {
    const g = room(choice);
    g.muck = g.clog = 200;
    g.world.hazards.push({ type: 'lego', floor: 4, x: 200 });
    g.player.x = 200 - HAZARD_HALF.lego - 12;
    step(g, { right: true, jump: true });
    run(g, 45, { right: true });
    assert.deepEqual([g.mode, g.lives, g.world.hazards.length], ['play', 3, 1]);
  }
});

test('dust bunnies start small, then grow and speed up', () => {
  const g = room();
  const bunny = { floor: 0, x: 200, vx: 0.5, hop: 0 };
  g.world.bunnies = [bunny];
  const stride = () => { const x = bunny.x; step(g, {}); return Math.abs(bunny.x - x); };
  const early = stride(), small = bunnySize(bunny);
  run(g, 3000);
  assert.ok(small < 0.6 && bunnySize(bunny) > 1.4);
  assert.ok(stride() > early * 1.6);
  run(g, 20000);
  assert.ok(bunnySize(bunny) <= 1.6 && stride() <= 1.2);
  const paused = bunny.age;
  tap(g, 'pause');
  run(g, 100);
  assert.ok(bunny.age <= paused + 1);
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

test('stairs run diagonally, both ways, with arrows or by walking them', () => {
  for (const dir of [-1, 1]) {
    const g = room();
    const stair = { top: 3, x: 240, dir };
    g.world.stairs = [stair];
    const ends = stairEnds(stair);
    g.player.x = ends.bottom + 5;
    run(g, 80, { up: true });
    assert.deepEqual([g.player.floor, g.player.y, g.player.on], [3, FLOORS[3], 'ground']);
    assert.ok(Math.abs(g.player.x - ends.top) < 1);
    run(g, 80, { down: true });
    assert.deepEqual([g.player.floor, g.player.y], [4, FLOORS[4]]);
    run(g, 20, { up: true });
    assert.equal(g.player.on, 'stairs');
    run(g, 80, dir > 0 ? { right: true } : { left: true });
    assert.equal(g.player.floor, 3);
  }
});

test('a banana peel makes you skid', () => {
  const g = room();
  g.world.hazards.push({ type: 'banana', floor: 4, x: 60 });
  for (let i = 0; i < 40 && g.slide === 0; i++) step(g, { right: true });
  const x = g.player.x;
  run(g, 30);
  assert.ok(g.player.x > x + 30);
  assert.equal(g.lives, 3);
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
  assert.deepEqual([g.mode, g.level, g.world.house], ['intro', 2, 'Family House']);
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

test('every generated house is fair, and starts with no poop', () => {
  for (let seed = 0; seed < 300; seed++) {
    for (let level = 1; level <= 12; level++) {
      const w = buildLevel(level, seed);
      for (let top = 0; top < 4; top++) assert.ok(w.stairs.some((s) => s.top === top), `stairs ${seed}/${level}/${top}`);
      assert.ok(w.mess.length >= 8, `mess ${seed}/${level}`);
      for (const h of w.hazards) {
        assert.notEqual(h.type, 'poop');
        assert.ok(!w.hazards.some((o) => o !== h && o.floor === h.floor && Math.abs(o.x - h.x) < 76));
        for (const s of w.stairs) {
          if (s.top === h.floor) assert.ok(Math.abs(stairEnds(s).top - h.x) >= 38);
          if (s.top === h.floor - 1) assert.ok(Math.abs(stairEnds(s).bottom - h.x) >= 38);
        }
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

test('a dog walks in, squats, poops and leaves, without flickering', () => {
  for (let seed = 0; seed < 40; seed++) {
    const g = createGame(seed);
    startLevel(g, 1 + (seed % 5));
    g.mode = 'play';
    Object.assign(g.world, { monsters: [], cat: null });
    const dog = g.world.dogs[0];
    let last = { ...dog }, squats = 0, poops = 0, left = 0;
    for (let i = 0; i < 3000; i++) {
      g.invulnerable = 2;
      step(g, {});
      if (dog.state === 'squat' && last.state !== 'squat') squats++;
      if (dog.state === 'away' && last.state !== 'away') left++;
      if (dog.state !== 'away' && last.state !== 'away') {
        assert.ok(Math.abs(dog.x - last.x) <= 1.2, `jumped sideways, seed ${seed}`);
        assert.equal(dog.floor, last.floor);
        assert.equal(Math.sign(dog.vx), Math.sign(last.vx));
      }
      poops = g.world.hazards.filter((h) => h.type === 'poop').length;
      last = { ...dog };
    }
    assert.ok(squats >= 1 && left >= 1, `seed ${seed}: ${squats} squats, ${left} exits`);
    assert.ok(poops >= 1 && poops <= g.world.d.maxPoop, `seed ${seed}: ${poops} poops`);
  }
});
