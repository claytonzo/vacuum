// Game rules only: no DOM, no audio, no drawing. step() advances 1/60 s.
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

export const ROOMS = ['Kitchen', 'Living Room', "Kid's Room", 'Garage', 'Basement', 'Attic'];
export const MESS_POINTS = { dust: 10, crumb: 10, cereal: 15, popcorn: 15, hair: 20 };
export const HAZARD_HALF = { poop: 7, lego: 7, puddle: 12, sock: 8 };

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
    monsters: level >= 4 ? 2 : 1,
    monsterSpeed: Math.min(0.45 + level * 0.08, 1.25),
    dog: level >= 2,
    cat: level >= 3,
    dark: level % 6 === 5, // every Basement
    ladders: level <= 2 ? 2 : 1,
  };
}

export function buildLevel(level, seed) {
  const r = rng(seed + level * 7919);
  const d = difficulty(level);
  const between = (a, b) => a + r() * (b - a);
  const pick = (list) => list[Math.floor(r() * list.length)];

  const ladders = []; // joins floor `top` and `top + 1`
  for (let top = 0; top < FLOORS.length - 1; top++) {
    const want = top % 2 === 0 ? d.ladders : 1;
    for (let n = 0, tries = 0; n < want && tries < 200; tries++) {
      const x = Math.round(between(60, W - 70));
      if (ladders.some((l) => Math.abs(l.top - top) <= 1 && Math.abs(l.x - x) < 70)) continue;
      ladders.push({ top, x });
      n++;
    }
  }
  const ladderXs = (floor) => ladders.filter((l) => l.top === floor || l.top === floor - 1).map((l) => l.x);

  const types = ['poop', 'lego'];
  if (level >= 2) types.push('puddle');
  if (level >= 3) types.push('sock');
  const hazards = [];
  for (let tries = 0; hazards.length < d.hazards && tries < 600; tries++) {
    const floor = Math.floor(r() * FLOORS.length);
    const x = Math.round(between(30, W - 30));
    if (ladderXs(floor).some((lx) => Math.abs(lx - x) < 38)) continue;
    if (hazards.some((h) => h.floor === floor && Math.abs(h.x - x) < 76)) continue;
    if (floor === START.floor && (x < 110 || x > BIN.x - 60)) continue;
    hazards.push({ type: hazards.length === 0 ? 'poop' : pick(types), floor, x });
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
  const dog = d.dog ? { floor: 1 + Math.floor(r() * 3), x: -OFFSTAGE, vx: 0.6, drop: 420 } : null;
  const cat = d.cat ? { floor: Math.floor(r() * 4), x: between(60, W - 60), vx: 0, nap: 120 } : null;

  return { level, room: ROOMS[(level - 1) % ROOMS.length], d, ladders, hazards, mess, bunnies, monsters, dog, cat, powerups: [] };
}

export function createGame(seed = Date.now() >>> 0) {
  return {
    seed, random: rng(seed ^ 0x5a5a), mode: 'title', timer: 0, ticks: 0, choice: 0,
    score: 0, high: 0, lives: 3, level: 1, prev: {}, events: [], popups: [],
    player: null, world: null, bag: 0, heat: 0, overheated: false, combo: 0, comboTimer: 0,
    shield: false, turbo: 0, clog: 0, invulnerable: 0, sucking: false, nextLife: 5000, powerTimer: 400,
  };
}

const vac = (g) => VACUUMS[g.choice];

function respawn(g) {
  g.player = { floor: START.floor, x: START.x, y: FLOORS[START.floor], vy: 0, on: 'ground', face: 1, ladder: null };
  g.invulnerable = 120;
  g.turbo = g.clog = g.heat = 0;
  g.overheated = false;
}

export function startLevel(g, level) {
  g.level = level;
  g.world = buildLevel(level, g.seed);
  g.bag = g.combo = 0;
  g.shield = !!vac(g).armor;
  g.popups = [];
  g.powerTimer = 400;
  respawn(g);
  g.mode = 'intro';
  g.timer = 120;
}

function newGame(g) {
  g.score = 0;
  g.lives = 3;
  g.nextLife = 5000;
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
  addScore(g, base * g.combo, x, y - 14);
  g.events.push('pickup');
}

function hit(g, cause) {
  if (g.invulnerable > 0) return;
  g.events.push('hit');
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

function ladderAt(g, floor, x, dir) {
  const top = dir < 0 ? floor - 1 : floor;
  return g.world.ladders.find((l) => l.top === top && Math.abs(l.x - x) <= 10);
}

function movePlayer(g, input, jumpPressed) {
  const p = g.player, v = vac(g);
  let speed = v.speed * (g.turbo > 0 ? 1.35 : 1) * (g.clog > 0 ? 0.55 : 1);
  if (g.bag >= v.bag) speed *= 0.85; // a full bag is heavy

  if (p.on === 'ladder') {
    const top = FLOORS[p.ladder.top], bottom = FLOORS[p.ladder.top + 1];
    const dir = input.up ? -1 : input.down ? 1 : 0;
    p.y = Math.min(bottom, Math.max(top, p.y + dir * speed * 0.85));
    if (p.y === top || p.y === bottom) {
      p.floor = p.y === top ? p.ladder.top : p.ladder.top + 1;
      p.on = 'ground';
    }
    return;
  }

  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dx) p.face = dx;

  if (p.on === 'ground') {
    const dir = input.up ? -1 : input.down ? 1 : 0;
    const ladder = dir && ladderAt(g, p.floor, p.x, dir);
    if (ladder && !jumpPressed) {
      p.on = 'ladder';
      p.ladder = ladder;
      p.x = ladder.x;
      p.y += dir * speed * 0.85;
      return;
    }
    if (jumpPressed) {
      p.on = 'air';
      p.vy = -v.jump * (g.clog > 0 ? 0.85 : 1);
      g.events.push('jump');
    }
  }

  p.x = Math.min(RIGHT, Math.max(LEFT, p.x + dx * speed));
  if (p.on === 'air') {
    p.y += p.vy;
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
  if (!g.sucking || floor !== p.floor || p.on === 'ladder') return false;
  const ahead = (x - p.x) * p.face;
  return ahead > -4 && ahead < vac(g).reach * (g.turbo > 0 ? 1.4 : 1);
}

const touching = (g, floor, x, halfWidth, height = 20) => {
  const p = g.player;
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
      const reached = touching(g, m.floor, m.x, 5, 12) || (sucked && Math.abs(p.x - m.x) < 12);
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
    g.bag = 0;
    g.events.push('empty');
  }
}

function updateBunnies(g) {
  for (const b of g.world.bunnies) {
    const p = g.player;
    b.hop = (b.hop + 1) % 60;
    // skittish: drift away from the vacuum
    if (b.floor === p.floor && Math.abs(b.x - p.x) < 46 && !g.sucking) b.vx = Math.abs(b.vx) * (b.x < p.x ? -1 : 1);
    b.x += b.vx;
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
    if (h.type === 'puddle' && v.wet && g.bag < v.bag && (touching(g, h.floor, h.x, 10, 6) || inSuction(g, h.floor, h.x))) {
      list.splice(i, 1);
      collect(g, 40, h.x, FLOORS[h.floor]);
      continue;
    }
    // shrink the hit box a little so that near misses count as misses
    if (!touching(g, h.floor, h.x, HAZARD_HALF[h.type] - 4, 8)) continue;
    if (h.type === 'puddle' && v.wet) continue;
    if (h.type === 'sock') {
      list.splice(i, 1);
      g.clog = 300;
      g.popups.push({ text: 'SOCK CLOG!', x: h.x, y: FLOORS[h.floor] - 30, life: 60 });
      g.events.push('clog');
    } else if (g.invulnerable === 0) {
      if (h.type === 'poop' || h.type === 'lego') list.splice(i, 1);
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
  const speed = g.world.d.monsterSpeed * (m.stun > 0 ? 0.25 : 1);

  if (m.climb) {
    m.y += m.climb * speed;
    const goal = FLOORS[m.floor + m.climb];
    if ((m.y - goal) * m.climb >= 0) {
      m.floor += m.climb;
      m.y = goal;
      m.climb = 0;
    }
  } else {
    let targetX = p.x;
    if (m.floor !== p.floor) {
      const dir = Math.sign(p.floor - m.floor);
      const top = dir < 0 ? m.floor - 1 : m.floor;
      const ladders = g.world.ladders.filter((l) => l.top === top);
      ladders.sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x));
      targetX = ladders[0].x;
      if (Math.abs(targetX - m.x) <= speed) {
        m.x = targetX;
        m.climb = dir;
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
      Object.assign(m, { floor: p.floor < 2 ? 4 : 0, wait: 360, climb: 0, x: m.x < W / 2 ? W - 40 : 40 });
      m.y = FLOORS[m.floor];
    } else {
      hit(g, 'monster');
    }
  }
}

function updatePets(g) {
  const { dog, cat, hazards } = g.world;
  if (dog) {
    dog.x += dog.vx;
    if ((dog.x < -OFFSTAGE && dog.vx < 0) || (dog.x > W + OFFSTAGE && dog.vx > 0)) {
      dog.vx = -dog.vx;
      // out of sight, so it can come back on another floor
      if (g.random() < 0.5) dog.floor = Math.floor(g.random() * 4);
    }
    if (--dog.drop <= 0) {
      dog.drop = Math.max(260, 700 - g.level * 60);
      const roomy = !hazards.some((h) => h.floor === dog.floor && Math.abs(h.x - dog.x) < 76);
      const offLadder = !g.world.ladders.some((l) => (l.top === dog.floor || l.top === dog.floor - 1) && Math.abs(l.x - dog.x) < 30);
      const fair = !(dog.floor === g.player.floor && Math.abs(g.player.x - dog.x) < 70);
      const indoors = dog.x > LEFT + 10 && dog.x < RIGHT - 10;
      if (indoors && roomy && offLadder && fair && hazards.length < 14) {
        hazards.push({ type: 'poop', floor: dog.floor, x: Math.round(dog.x) });
        g.events.push('woof');
      }
    }
    if (touching(g, dog.floor, dog.x, 8, 14)) hit(g, 'dog');
  }
  if (cat && g.mode === 'play') {
    if (cat.nap > 0) {
      if (--cat.nap === 0) {
        cat.vx = (g.random() < 0.5 ? -1 : 1) * Math.min(2.4, 1.5 + g.level * 0.1);
        cat.run = 70 + Math.floor(g.random() * 60);
        g.events.push('meow');
      }
    } else {
      cat.x += cat.vx;
      if (cat.x < LEFT + 8 || cat.x > RIGHT - 8) cat.vx = -cat.vx;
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

function play(g, input, jumpPressed) {
  g.ticks++;
  for (const key of ['turbo', 'clog', 'invulnerable', 'comboTimer']) if (g[key] > 0) g[key]--;
  useSuction(g, input);
  movePlayer(g, input, jumpPressed);
  updateBunnies(g);
  updateMess(g);
  updatePowerups(g);
  updateHazards(g);
  if (g.mode === 'play') updatePets(g);
  for (const m of g.world.monsters) if (g.mode === 'play') updateMonster(g, m);
  if (g.mode === 'play' && g.world.mess.length === 0 && g.world.bunnies.length === 0) {
    g.bonus = 500 * g.level + Math.max(0, 1000 - Math.floor(g.ticks / 12)) + g.bag * 5;
    addScore(g, g.bonus);
    g.mode = 'clear';
    g.timer = 240;
    g.sucking = false;
    g.events.push('clear');
  }
}

export function step(g, input) {
  g.events.length = 0;
  const pressed = (k) => !!input[k] && !g.prev[k];
  const go = pressed('start') || pressed('jump');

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
      if (go) newGame(g);
      break;
    case 'intro':
      if (--g.timer <= 0 || pressed('start')) {
        g.mode = 'play';
        g.ticks = 0;
      }
      break;
    case 'play':
      if (pressed('pause')) g.mode = 'paused';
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
        } else {
          respawn(g);
          for (const [i, m] of g.world.monsters.entries()) {
            Object.assign(m, { floor: 0, y: FLOORS[0], climb: 0, wait: 120 + i * 180, x: i ? W - 40 : 40 });
          }
          g.mode = 'play';
        }
      }
      break;
    case 'clear':
      if (--g.timer <= 0) startLevel(g, g.level + 1);
      break;
    case 'over':
      if (g.timer > 0) g.timer--;
      else if (go) g.mode = 'select';
      break;
  }
  g.prev = { ...input };
}
