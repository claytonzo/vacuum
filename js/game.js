// Game rules only: no DOM, no audio, no drawing. step() advances 1/60 s.
import { offerUpgrades, unlock, burst, updateParticles } from './extras.js';
export const W = 480, H = 336;
export const FLOORS = [88, 144, 200, 256, 312]; // y of each floor surface, top first
export const LEFT = 14, RIGHT = W - 14;
const OFFSTAGE = 24; // how far past the edge the dog goes before turning back
export const START = { floor: 4, x: 36 };
export const BIN = { floor: 4, x: W - 30 };
const GRAVITY = 0.25;

export const VACUUMS = [
  { id: 'mini', name: 'Mini Buster', blurb: 'Handheld. Quick and bouncy, tiny bag.',
    speed: 1.95, jump: 4.4, bag: 12, reach: 42, heat: 0.7 },
  { id: 'upright', name: 'Old Reliable', blurb: 'Vintage upright. Huge bag, survives one hit per room.',
    speed: 1.5, jump: 3.9, bag: 32, reach: 54, heat: 0.5, armor: true },
  { id: 'cyclone', name: 'Cyclone 3000', blurb: 'Bagless wonder. Very long suction, runs hot.',
    speed: 1.75, jump: 4.1, bag: 18, reach: 110, heat: 1.1 },
  { id: 'shop', name: 'Shop Beast', blurb: 'Wet and dry. Drinks puddles for points.',
    speed: 1.6, jump: 3.95, bag: 24, reach: 66, heat: 0.6, wet: true },
];

export const HOUSES = ['Starter Home', 'Family House', 'The Rental', 'Toy Explosion', "Power's Out", 'Party Aftermath'];
export const ROOMS = ['Attic', 'Bedroom', 'Bathroom', 'Living Room', 'Kitchen']; // floor by floor, top first
export const MESS_POINTS = { dust: 10, crumb: 10, cereal: 15, popcorn: 15, hair: 20 };
export const HAZARD_HALF = {
  poop: 7, lego: 7, blocks: 8, duck: 8, sock: 8, puddle: 12, car: 10, banana: 8, ball: 7, skate: 10, trap: 9, cord: 11,
};
// what turns up on the floor, by the level it first appears
const CLUTTER = [['lego', 'blocks', 'duck'], ['sock', 'car', 'puddle'], ['banana', 'ball'], ['skate', 'trap', 'cord']];
const ROLLERS = ['car', 'ball'];
const COATS = 4;
const STEP = FLOORS[1] - FLOORS[0]; // stairs rise one floor over the same distance across

export const stairEnds = (st) => ({ bottom: st.x, top: st.x + st.dir * STEP });
export const stairX = (st, y) => st.x + st.dir * (FLOORS[st.top + 1] - y);

// dust bunnies collect more dust the longer they are left: bigger, then faster
export const bunnySize = (b) => Math.min(1.6, 0.5 + (b.age || 0) / 2400);
const bunnyPace = (b) => Math.min(2.2, 1 + (b.age || 0) / 3000);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function difficulty(level) {
  return {
    hazards: Math.min(2 + level, 12),
    mess: Math.min(9 + level * 2, 24),
    bunnies: Math.min(1 + Math.floor(level / 2), 5),
    monsters: level >= 5 ? 2 : 1,
    monsterSpeed: Math.min(0.45 + level * 0.08, 1.25),
    dogs: level >= 4 ? 2 : 1,
    dogEvery: Math.max(240, 660 - level * 60),
    maxPoop: Math.min(3 + level, 10),
    cat: level >= 3,
    dark: level % 6 === 5, // the power cut
    boss: level % 4 === 0,
    stairs: level <= 2 ? 2 : 1,
  };
}

export function buildLevel(level, seed) {
  const r = rng(seed + level * 7919);
  const d = difficulty(level);
  const between = (a, b) => a + r() * (b - a);
  const pick = (list) => list[Math.floor(r() * list.length)];

  const stairs = []; // joins floor `top` and `top + 1`
  for (let top = 0; top < FLOORS.length - 1; top++) {
    const want = top % 2 === 0 ? d.stairs : 1;
    for (let n = 0, tries = 0; n < want && tries < 300; tries++) {
      const x = Math.round(between(70, W - 90));
      const dir = r() < 0.5 ? -1 : 1;
      const st = { top, x, dir }, ends = stairEnds(st);
      if (ends.top < 44 || ends.top > W - 44) continue;
      if (top === FLOORS.length - 2 && (x < START.x + 60 || x > BIN.x - 40)) continue;
      const near = stairs.some((o) => {
        const other = stairEnds(o);
        if (o.top === top) return Math.abs((ends.top + ends.bottom) - (other.top + other.bottom)) / 2 < STEP + 30;
        if (o.top === top - 1) return Math.abs(ends.top - other.bottom) < 44;
        if (o.top === top + 1) return Math.abs(ends.bottom - other.top) < 44;
        return false;
      });
      if (near) continue;
      stairs.push(st);
      n++;
    }
  }

  const types = CLUTTER.slice(0, Math.min(level, CLUTTER.length)).flat();
  const hazards = [];
  for (let tries = 0; hazards.length < d.hazards && tries < 900; tries++) {
    const floor = Math.floor(r() * FLOORS.length);
    const x = Math.round(between(30, W - 30));
    // the newest kind of clutter is always in the house
    const type = hazards.length === 0 ? pick(CLUTTER[Math.min(level, CLUTTER.length) - 1]) : pick(types);
    const roller = ROLLERS.includes(type);
    if (!stairsClear(stairs, floor, x, roller ? 52 : 38)) continue;
    if (hazards.some((h) => h.floor === floor && Math.abs(h.x - x) < (roller || h.vx ? 100 : 76))) continue;
    if (floor === START.floor && (x < 110 || x > BIN.x - 60)) continue;
    const h = { type, floor, x };
    if (roller) Object.assign(h, { home: x, vx: type === 'car' ? 0.5 : 0.35 });
    hazards.push(h);
  }

  const clear = (floor, x, gap) => !hazards.some((h) => h.floor === floor && Math.abs(h.x - x) < gap);
  const mess = [];
  for (let tries = 0; mess.length < d.mess && tries < 900; tries++) {
    const floor = Math.floor(r() * FLOORS.length);
    const x = Math.round(between(24, W - 24));
    if (!clear(floor, x, 30)) continue;
    if (mess.some((m) => m.floor === floor && Math.abs(m.x - x) < 16)) continue;
    if (floor === START.floor && (x < 60 || x > BIN.x - 24)) continue;
    const kinds = ['dust', 'crumb', 'cereal', 'popcorn', 'hair'];
    mess.push({ type: pick(kinds.slice(0, Math.min(2 + level, kinds.length))), floor, x });
  }

  const bunnies = [];
  for (let i = 0; i < d.bunnies; i++) {
    bunnies.push({ floor: i % 4, x: Math.round(between(60, W - 60)), vx: (r() < 0.5 ? -1 : 1) * between(0.35, 0.7), hop: r() * 60 });
  }

  const monsters = [];
  for (let i = 0; i < d.monsters; i++) {
    const m = { floor: 0, x: i ? W - 40 : 40, wait: 150 + i * 240, stun: 0, dir: 1, climb: 0 };
    m.y = FLOORS[m.floor];
    monsters.push(m);
  }
  const dogs = [];
  for (let i = 0; i < d.dogs; i++) dogs.push({ state: 'away', wait: 150 + i * 300, floor: 0, x: -OFFSTAGE, vx: 0, spot: null, coat: 0 });
  const cat = d.cat ? { floor: Math.floor(r() * 4), x: between(60, W - 60), vx: 0, nap: 120 } : null;

  const hp = d.boss ? 60 + level * 10 : 0;
  const boss = d.boss ? { floor: 0, x: W / 2, dir: 1, hp, max: hp, jump: 420, shed: 360, warn: null } : null;
  return { level, house: HOUSES[(level - 1) % HOUSES.length], d, stairs, hazards, mess, bunnies, monsters, dogs, cat, boss, powerups: [], total: mess.length + bunnies.length };
}

// is x on this floor clear of the top and bottom of every staircase?
function stairsClear(stairs, floor, x, gap) {
  return !stairs.some((st) => {
    const ends = stairEnds(st);
    return (st.top === floor && Math.abs(ends.top - x) < gap) || (st.top === floor - 1 && Math.abs(ends.bottom - x) < gap);
  });
}

export const parTicks = (world) => (35 + world.mess.length * 3) * 60;

// the vacuum you chose, plus the parts you have added
export function stats(g) {
  const v = VACUUMS[g.choice], up = (id) => g.up[id] || 0;
  return {
    ...v,
    speed: v.speed * (1 + 0.08 * up('motor')),
    jump: v.jump * (1 + 0.05 * up('springs')),
    bag: v.bag + 8 * up('bag'),
    reach: v.reach * (1 + 0.25 * up('nozzle')),
    heat: v.heat * (1 - 0.25 * up('vents')),
  };
}

export function createGame(seed = Date.now() >>> 0, today = '2027-01-01') {
  return {
    W, today, daily: false, up: {}, offer: [], pick: 0, stars: 0, earned: 0, achievements: [], particles: [], shake: 0, freeze: 0, buffer: 0, airJumps: 0,
    seed, random: rng(seed ^ 0x5a5a), mode: 'title', timer: 0, ticks: 0, choice: 0,
    score: 0, high: 0, lives: 3, level: 1, prev: {}, events: [], popups: [],
    player: null, world: null, bag: 0, heat: 0, overheated: false, combo: 0, comboTimer: 0, slide: 0, muck: 0,
    shield: false, turbo: 0, clog: 0, invulnerable: 0, sucking: false, nextLife: 5000, powerTimer: 400,
  };
}

const vac = stats;

function respawn(g) {
  g.player = { floor: START.floor, x: START.x, y: FLOORS[START.floor], vy: 0, on: 'ground', face: 1, stair: null };
  g.invulnerable = 120;
  g.turbo = g.clog = g.muck = g.slide = g.heat = 0;
  g.overheated = false;
  g.buffer = g.airJumps = g.freeze = 0;
}

export function startLevel(g, level) {
  g.level = level;
  g.world = buildLevel(level, g.seed);
  g.bag = g.combo = 0;
  g.shield = !!(vac(g).armor || g.up.filter);
  g.popups = [];
  g.particles = [];
  g.livesAtStart = g.lives;
  g.ticks = 0;
  g.powerTimer = 400;
  g.par = parTicks(g.world);
  respawn(g);
  g.mode = 'intro';
  g.timer = 120;
}

function newGame(g) {
  g.score = 0;
  g.lives = 3;
  g.nextLife = 5000;
  g.up = {};
  g.stars = 0;
  // a daily run is the same for everyone; any other run is new
  g.seed = g.daily ? Number(g.today.replaceAll('-', '')) : Math.floor(g.random() * 4294967296);
  if (g.daily) g.random = rng(g.seed);
  startLevel(g, 1);
}

function addScore(g, points, x, y) {
  g.score += points;
  if (g.score > g.high) g.high = g.score;
  if (x !== undefined) g.popups.push({ text: `+${points}`, x, y, life: 45 });
  if (g.score >= g.nextLife) {
    g.nextLife += 5000;
    g.lives++;
    g.popups.push({ text: 'EXTRA VACUUM!', x: W / 2, y: 60, life: 90 });
    g.events.push('life');
  }
}

function collect(g, base, x, y) {
  g.combo = g.comboTimer > 0 ? Math.min(g.combo + 1, 5) : 1;
  g.comboTimer = 150;
  g.bag++;
  burst(g, x, y - 5, '#fff3b0', 5);
  if (g.combo === 5) unlock(g, 'combo');
  addScore(g, base * g.combo, x, y - 14);
  g.events.push('pickup');
}

function hit(g, cause) {
  if (g.invulnerable > 0) return;
  g.events.push('hit');
  g.shake = 18;
  burst(g, g.player.x, g.player.y - 10, '#ff6b6b', 14);
  if (g.shield) {
    g.shield = false;
    g.invulnerable = 90;
    g.popups.push({ text: 'SHIELD LOST', x: g.player.x, y: g.player.y - 30, life: 60 });
    return;
  }
  g.lives--;
  g.cause = cause;
  g.mode = 'hurt';
  g.timer = 100;
  g.sucking = false;
}

// the staircase that can be entered from here, going up (-1) or down (1)
function stairAt(g, floor, x, dir) {
  const top = dir < 0 ? floor - 1 : floor;
  return g.world.stairs.find((st) => st.top === top && Math.abs(stairEnds(st)[dir < 0 ? 'bottom' : 'top'] - x) <= 12);
}

function movePlayer(g, input, jumpPressed) {
  const p = g.player, v = vac(g);
  // gunk drags on the wheels, so it does not slow or shorten a jump
  const gunked = (g.clog > 0 || g.muck > 0) && p.on !== 'air';
  let speed = v.speed * (g.turbo > 0 ? 1.35 : 1) * (gunked ? 0.55 : 1);
  if (g.bag >= v.bag) speed *= 0.85; // a full bag is heavy

  if (p.on === 'stairs') {
    const st = p.stair, high = FLOORS[st.top], low = FLOORS[st.top + 1];
    // up/down climb; left/right also work, following the slope
    const climb = input.up ? 1 : input.down ? -1 : ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * st.dir;
    p.y = Math.min(low, Math.max(high, p.y - climb * speed * 0.72));
    p.x = stairX(st, p.y);
    if (climb) p.face = climb * st.dir;
    if ((p.y === high && climb > 0) || (p.y === low && climb < 0)) {
      p.floor = p.y === high ? st.top : st.top + 1;
      p.on = 'ground';
    }
    return;
  }

  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (g.slide > 0) { // skidding: no steering, but you can still jump
    dx = p.face;
    speed *= 1.4;
  }
  if (dx) p.face = dx;

  if (p.on === 'ground') {
    const dir = input.up ? -1 : input.down ? 1 : 0;
    const stair = dir && stairAt(g, p.floor, p.x, dir);
    if (stair && !jumpPressed) {
      p.on = 'stairs';
      p.stair = stair;
      g.slide = 0;
      p.y += dir * speed * 0.72;
      p.x = stairX(stair, p.y);
      return;
    }
    if (jumpPressed || g.buffer > 0) {
      p.on = 'air';
      p.vy = -v.jump;
      g.buffer = 0;
      g.airJumps = g.up.double ? 1 : 0;
      speed = v.speed * (g.turbo > 0 ? 1.35 : 1) * (g.bag >= v.bag ? 0.85 : 1);
      g.events.push('jump');
    }
  }

  else if (p.on === 'air' && jumpPressed) {
    if (g.airJumps > 0) {
      g.airJumps--;
      p.vy = -v.jump * 0.75;
      burst(g, p.x, p.y, '#cfe8ff', 6);
      g.events.push('jump');
    } else {
      g.buffer = 8; // pressed just before landing: jump as soon as we touch down
    }
  }

  p.x = Math.min(RIGHT, Math.max(LEFT, p.x + dx * speed));
  if (p.on === 'air') {
    p.y = Math.max(FLOORS[p.floor] - 48, p.y + p.vy); // never through the ceiling
    p.vy += GRAVITY;
    if (p.y >= FLOORS[p.floor]) {
      p.y = FLOORS[p.floor];
      p.vy = 0;
      p.on = 'ground';
    }
  }
}

// is a thing at (floor, x) inside the suction cone?
function inSuction(g, floor, x) {
  const p = g.player;
  if (!g.sucking || floor !== p.floor || p.on === 'stairs') return false;
  const ahead = (x - p.x) * p.face;
  return ahead > -4 && ahead < vac(g).reach * (g.turbo > 0 ? 1.4 : 1);
}

const touching = (g, floor, x, halfWidth, height = 20) => {
  const p = g.player;
  const here = p.on === 'stairs' ? floor === p.stair.top || floor === p.stair.top + 1 : floor === p.floor;
  if (!here) return false;
  return Math.abs(p.x - x) < halfWidth + 8 && p.y > FLOORS[floor] - height && p.y - 20 < FLOORS[floor];
};

function useSuction(g, input) {
  const v = vac(g);
  if (g.heat >= 100) {
    g.overheated = true;
    g.events.push('overheat');
  }
  if (g.overheated && g.heat < 35) g.overheated = false;
  g.sucking = !!input.suck && !g.overheated;
  g.heat = Math.max(0, Math.min(100, g.heat + (g.sucking ? v.heat : -0.6)));
}

function updateMess(g) {
  const w = g.world, p = g.player, v = vac(g);
  const full = g.bag >= v.bag;
  for (const list of [w.mess, w.bunnies]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      const sucked = !full && inSuction(g, m.floor, m.x);
      if (sucked) m.x += Math.sign(p.x - m.x) * Math.min(2.6, Math.abs(p.x - m.x));
      const reached = touching(g, m.floor, m.x, list === w.bunnies ? 5 * bunnySize(m) : 5, 12) || (sucked && Math.abs(p.x - m.x) < 12);
      if (!reached) continue;
      if (full) {
        if (g.ticks % 90 === 0) g.popups.push({ text: 'BAG FULL!', x: p.x, y: p.y - 30, life: 60 });
        continue;
      }
      list.splice(i, 1);
      collect(g, list === w.bunnies ? 50 : MESS_POINTS[m.type], m.x, FLOORS[m.floor]);
    }
  }
  if (g.bag > 0 && p.floor === BIN.floor && p.on === 'ground' && Math.abs(p.x - BIN.x) < 16) {
    addScore(g, g.bag * 5, BIN.x, FLOORS[BIN.floor] - 30);
    if (g.bag >= v.bag) unlock(g, 'bin');
    burst(g, BIN.x, FLOORS[BIN.floor] - 20, '#c89b6d', 16);
    g.bag = 0;
    g.events.push('empty');
  }
}

function updateBunnies(g) {
  for (const b of g.world.bunnies) {
    const p = g.player;
    b.age = (b.age || 0) + 1;
    b.hop = (b.hop + 1) % 60;
    // skittish: drift away from the vacuum
    if (b.floor === p.floor && Math.abs(b.x - p.x) < 46 && !g.sucking) b.vx = Math.abs(b.vx) * (b.x < p.x ? -1 : 1);
    b.x += b.vx * bunnyPace(b);
    if (b.x < LEFT + 4 || b.x > RIGHT - 4) {
      b.vx = -b.vx;
      b.x = Math.min(RIGHT - 4, Math.max(LEFT + 4, b.x));
    }
  }
}

function updateHazards(g) {
  const list = g.world.hazards, v = vac(g);
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (h.vx) { // toys that roll back and forth
      h.x += h.vx;
      if (Math.abs(h.x - h.home) >= 14) h.vx = -h.vx;
    }
    if (h.type === 'puddle' && v.wet && g.bag < v.bag && (touching(g, h.floor, h.x, 10, 6) || inSuction(g, h.floor, h.x))) {
      list.splice(i, 1);
      collect(g, 40, h.x, FLOORS[h.floor]);
      continue;
    }
    // shrink the hit box a little so that near misses count as misses
    if (!touching(g, h.floor, h.x, HAZARD_HALF[h.type] - 4, 8)) continue;
    if (h.type === 'puddle' && v.wet) continue;
    const say = (text) => g.popups.push({ text, x: h.x, y: FLOORS[h.floor] - 30, life: 60 });
    if (h.type === 'sock' || h.type === 'cord') {
      list.splice(i, 1);
      g.clog = (h.type === 'sock' ? 300 : 180) / (g.up.grip ? 2 : 1);
      say(h.type === 'sock' ? 'SOCK CLOG!' : 'TANGLED!');
      g.events.push('clog');
    } else if (h.type === 'banana') {
      list.splice(i, 1);
      g.slide = 24;
      say('WHOOPS!');
      g.events.push('slip');
    } else if (h.type === 'poop') { // disgusting, but not fatal
      list.splice(i, 1);
      g.muck = g.up.grip ? 150 : 300;
      burst(g, h.x, FLOORS[h.floor] - 4, '#7d4a22', 10);
      say('EWW! STICKY WHEELS');
      g.events.push('clog');
    } else if (g.invulnerable === 0) {
      if (h.type !== 'puddle') list.splice(i, 1);
      hit(g, h.type);
      if (g.mode !== 'play') return;
    }
  }
}

function updateMonster(g, m) {
  if (m.wait > 0) {
    m.wait--;
    return;
  }
  const p = g.player, sucked = inSuction(g, m.floor, m.x);
  if (sucked) m.stun = 20;
  if (m.stun > 0) m.stun--;
  // the second monster is slower, so the two do not travel as one
  const speed = g.world.d.monsterSpeed * (m === g.world.monsters[1] ? 0.75 : 1) * (m.stun > 0 ? 0.25 : 1);

  if (m.climb) {
    const goal = FLOORS[m.floor + m.climb];
    m.y += m.climb * speed * 0.72;
    if ((m.y - goal) * m.climb >= 0) {
      m.floor += m.climb;
      m.y = goal;
      m.climb = 0;
    }
    m.x = stairX(m.stair, m.y);
  } else {
    let targetX = p.x;
    if (m.floor !== p.floor) {
      const dir = Math.sign(p.floor - m.floor);
      const top = dir < 0 ? m.floor - 1 : m.floor;
      const entry = (st) => stairEnds(st)[dir < 0 ? 'bottom' : 'top'];
      const ways = g.world.stairs.filter((st) => st.top === top);
      ways.sort((a, b) => Math.abs(entry(a) - m.x) - Math.abs(entry(b) - m.x));
      targetX = entry(ways[0]);
      if (Math.abs(targetX - m.x) <= speed) {
        m.x = targetX;
        m.climb = dir;
        m.stair = ways[0];
        return;
      }
    }
    m.dir = Math.sign(targetX - m.x) || m.dir;
    m.x += Math.sign(targetX - m.x) * Math.min(speed, Math.abs(targetX - m.x));
  }

  if (Math.abs(p.x - m.x) < 14 && Math.abs(p.y - m.y) < 18) {
    if (g.turbo > 0) {
      addScore(g, 250, m.x, m.y - 20);
      g.events.push('eat');
      g.freeze = 7;
      g.shake = 10;
      burst(g, m.x, m.y - 12, '#7fb43a', 24);
      unlock(g, 'eater');
      Object.assign(m, { floor: p.floor < 2 ? 4 : 0, wait: 360, climb: 0, x: m.x < W / 2 ? W - 40 : 40 });
      m.y = FLOORS[m.floor];
    } else {
      hit(g, 'monster');
    }
  }
}

// somewhere a dog can do its business without making the room impossible
function dogSpot(g, floor) {
  const { hazards, stairs, d } = g.world;
  if (hazards.filter((h) => h.type === 'poop').length >= d.maxPoop) return null;
  for (let tries = 0; tries < 20; tries++) {
    const x = Math.round(50 + g.random() * (W - 100));
    if (!stairsClear(stairs, floor, x, 40)) continue;
    if (hazards.some((h) => h.floor === floor && Math.abs(h.x - x) < 64)) continue;
    if (floor === START.floor && (x < 110 || x > BIN.x - 60)) continue;
    return x;
  }
  return null;
}

function updateDog(g, dog) {
  const { hazards, d } = g.world;
  if (dog.state === 'away') {
    if (--dog.wait > 0) return;
    const fromLeft = g.random() < 0.5;
    dog.floor = Math.floor(g.random() * FLOORS.length);
    dog.x = fromLeft ? -OFFSTAGE : W + OFFSTAGE;
    dog.vx = (fromLeft ? 1 : -1) * Math.min(1.1, 0.6 + g.level * 0.05);
    dog.coat = Math.floor(g.random() * COATS);
    dog.spot = dogSpot(g, dog.floor);
    dog.state = 'walk';
    g.events.push('woof');
    return;
  }
  if (dog.state === 'squat') {
    if (--dog.timer <= 0) {
      const x = Math.round(dog.x - Math.sign(dog.vx) * 9); // it lands behind the dog
      const underPlayer = g.player.floor === dog.floor && Math.abs(g.player.x - x) < 30;
      if (!underPlayer) {
        hazards.push({ type: 'poop', floor: dog.floor, x });
        g.events.push('plop');
      }
      dog.state = 'walk';
    }
  } else {
    dog.x += dog.vx;
    if (dog.spot !== null && (dog.x - dog.spot) * dog.vx >= 0) {
      dog.x = dog.spot;
      dog.spot = null;
      dog.state = 'squat';
      dog.timer = 100;
    }
    if ((dog.x < -OFFSTAGE && dog.vx < 0) || (dog.x > W + OFFSTAGE && dog.vx > 0)) {
      dog.state = 'away';
      dog.wait = d.dogEvery;
      return;
    }
  }
  if (touching(g, dog.floor, dog.x, 8, 14)) hit(g, 'dog');
}

function updatePets(g) {
  const { dogs, cat } = g.world;
  for (const dog of dogs) if (g.mode === 'play') updateDog(g, dog);
  if (cat && g.mode === 'play') {
    if (cat.nap > 0) {
      if (--cat.nap === 0) {
        cat.vx = (g.random() < 0.5 ? -1 : 1) * Math.min(2.4, 1.5 + g.level * 0.1);
        cat.run = 70 + Math.floor(g.random() * 60);
        g.events.push('meow');
      }
    } else {
      cat.x += cat.vx;
      // always head back inward: flipping blindly can trap it against the wall
      if (cat.x < LEFT + 8) cat.vx = Math.abs(cat.vx);
      if (cat.x > RIGHT - 8) cat.vx = -Math.abs(cat.vx);
      if (--cat.run <= 0) {
        cat.vx = 0;
        cat.nap = 150;
      }
      if (touching(g, cat.floor, cat.x, 6, 12)) hit(g, 'cat');
    }
  }
}

function updatePowerups(g) {
  const list = g.world.powerups;
  if (--g.powerTimer <= 0) {
    g.powerTimer = 540;
    const r = g.random();
    const type = r < 0.4 ? 'coin' : r < 0.75 ? 'battery' : 'filter';
    list.push({ type, floor: Math.floor(g.random() * 5), x: 30 + Math.floor(g.random() * (W - 80)), life: 600 });
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const u = list[i];
    if (--u.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    if (inSuction(g, u.floor, u.x)) u.x += Math.sign(g.player.x - u.x) * 2;
    if (!touching(g, u.floor, u.x, 7, 16)) continue;
    burst(g, u.x, FLOORS[u.floor] - 10, '#7fe3ff', 12);
    list.splice(i, 1);
    const y = FLOORS[u.floor] - 24;
    if (u.type === 'coin') addScore(g, 100, u.x, y);
    if (u.type === 'battery') {
      g.turbo = 480;
      g.popups.push({ text: 'TURBO! EAT THE MONSTER', x: u.x, y, life: 90 });
    }
    if (u.type === 'filter') {
      g.shield = true;
      g.popups.push({ text: 'SHIELD', x: u.x, y, life: 60 });
    }
    g.events.push('power');
  }
}

// every fourth house has a giant hairball: suck it down to nothing
function updateBoss(g) {
  const b = g.world.boss, p = g.player;
  if (!b) return;
  const near = inSuction(g, b.floor, b.x) || inSuction(g, b.floor, b.x - p.face * 18);
  if (near) {
    b.hp -= 0.45;
    if (g.ticks % 5 === 0) burst(g, b.x - p.face * 14, FLOORS[b.floor] - 16, '#8d7f96', 3);
  }
  const speed = (0.35 + g.level * 0.02) * (near ? 0.35 : 1);
  if (b.floor === p.floor) b.dir = Math.sign(p.x - b.x) || b.dir;
  b.x += b.dir * speed;
  if (b.x < 30 || b.x > W - 30) {
    b.dir = -b.dir;
    b.x = Math.min(W - 30, Math.max(30, b.x));
  }
  // it bounds to your floor, after a warning
  if (--b.jump <= 0) {
    if (b.warn === null) {
      b.warn = p.floor;
      b.jump = 80;
      g.events.push('meow');
    } else {
      b.floor = b.warn;
      if (Math.abs(b.x - p.x) < 90) b.x = p.x < W / 2 ? p.x + 120 : p.x - 120;
      b.warn = null;
      b.jump = 420;
      g.shake = 12;
    }
  }
  if (--b.shed <= 0) {
    b.shed = 420;
    if (g.world.bunnies.length < 6) g.world.bunnies.push({ floor: b.floor, x: b.x, vx: b.dir * -0.5, hop: 0 });
  }
  if (b.hp <= 0) {
    g.world.boss = null;
    addScore(g, 500 * g.level, b.x, FLOORS[b.floor] - 30);
    burst(g, b.x, FLOORS[b.floor] - 18, '#c9c4cc', 60);
    g.shake = 30;
    g.freeze = 12;
    g.events.push('eat');
    unlock(g, 'boss');
  } else if (touching(g, b.floor, b.x, 14, 30)) {
    hit(g, 'boss');
  }
}

function finishHouse(g) {
  const quick = g.ticks <= g.par, safe = g.lives >= g.livesAtStart;
  g.earned = 1 + (safe ? 1 : 0) + (quick ? 1 : 0);
  g.stars += g.earned;
  g.bonus = 500 * g.level + Math.max(0, 1000 - Math.floor(g.ticks / 12)) + g.bag * 5 + g.earned * 200;
  addScore(g, g.bonus);
  unlock(g, 'tidy');
  if (g.earned === 3) unlock(g, 'spotless');
  g.mode = 'clear';
  g.timer = 240;
  g.sucking = false;
  g.events.push('clear');
}

function play(g, input, jumpPressed) {
  g.ticks++;
  if (g.buffer > 0) g.buffer--;
  // jumping clean over a dog's mess
  const p = g.player;
  if (p.on === 'air' && g.world.hazards.some((h) => h.type === 'poop' && h.floor === p.floor && Math.abs(h.x - p.x) < 4)) unlock(g, 'hop');
  for (const key of ['turbo', 'clog', 'muck', 'slide', 'invulnerable', 'comboTimer']) if (g[key] > 0) g[key]--;
  useSuction(g, input);
  movePlayer(g, input, jumpPressed);
  updateBunnies(g);
  if (g.up.magnet) {
    for (const m of g.world.mess) {
      if (m.floor === g.player.floor && Math.abs(m.x - g.player.x) < 45 && g.bag < vac(g).bag) m.x += Math.sign(g.player.x - m.x) * 0.8;
    }
  }
  updateMess(g);
  updatePowerups(g);
  updateHazards(g);
  if (g.mode === 'play') updatePets(g);
  for (const m of g.world.monsters) if (g.mode === 'play') updateMonster(g, m);
  if (g.mode === 'play') updateBoss(g);
  if (g.score >= 10000) unlock(g, 'rich');
  if (g.mode === 'play' && g.world.mess.length === 0 && g.world.bunnies.length === 0 && !g.world.boss) finishHouse(g);
}

export function step(g, input) {
  g.events.length = 0;
  const pressed = (k) => !!input[k] && !g.prev[k];
  const go = pressed('start') || pressed('jump');
  if (g.mode !== 'paused') updateParticles(g);

  for (const pop of g.popups) {
    if (g.mode !== 'paused') {
      pop.life--;
      pop.y -= 0.4;
    }
  }
  g.popups = g.popups.filter((p) => p.life > 0);

  switch (g.mode) {
    case 'title':
      if (go) g.mode = 'select';
      break;
    case 'select':
      if (pressed('left')) g.choice = (g.choice + VACUUMS.length - 1) % VACUUMS.length;
      if (pressed('right')) g.choice = (g.choice + 1) % VACUUMS.length;
      if (pressed('up') || pressed('down')) g.daily = !g.daily;
      if (go) newGame(g);
      break;
    case 'intro':
      if (--g.timer <= 0 || pressed('start')) {
        g.mode = 'play';
        g.ticks = 0;
        g.par = parTicks(g.world);
      }
      break;
    case 'play':
      if (pressed('pause')) g.mode = 'paused';
      else if (g.freeze > 0) g.freeze--; // hit-stop: a beat of stillness on the big moments
      else play(g, input, pressed('jump'));
      break;
    case 'paused':
      if (pressed('pause') || pressed('start')) g.mode = 'play';
      break;
    case 'hurt':
      if (--g.timer <= 0) {
        if (g.lives <= 0) {
          g.mode = 'over';
          g.timer = 60;
          if (g.daily) unlock(g, 'daily');
        } else {
          respawn(g);
          for (const [i, m] of g.world.monsters.entries()) {
            Object.assign(m, { floor: 0, y: FLOORS[0], climb: 0, wait: 120 + i * 180, x: i ? W - 40 : 40 });
          }
          if (g.world.boss) Object.assign(g.world.boss, { floor: 0, x: W / 2, warn: null, jump: 420 });
          g.mode = 'play';
        }
      }
      break;
    case 'clear':
      if (--g.timer <= 0) {
        // the offer depends only on the run and the house, so daily runs match
        g.offer = offerUpgrades(g.up, rng(g.seed + g.level * 131));
        g.pick = 1;
        g.mode = 'upgrade';
        g.timer = 30; // ignore a jump that was already under way
      }
      break;
    case 'upgrade':
      if (g.timer > 0) g.timer--;
      if (pressed('left')) g.pick = (g.pick + g.offer.length - 1) % g.offer.length;
      if (pressed('right')) g.pick = (g.pick + 1) % g.offer.length;
      if (go && g.timer === 0) {
        const id = g.offer[g.pick];
        g.up[id] = (g.up[id] || 0) + 1;
        if (id === 'spare') g.lives++;
        startLevel(g, g.level + 1);
        if (g.level === 5) unlock(g, 'streak');
      }
      break;
    case 'over':
      if (g.timer > 0) g.timer--;
      else if (go) g.mode = 'select';
      break;
  }
  g.prev = { ...input };
}
