// Draws a game state onto a 480 x 336 canvas. All art is drawn in code.
import { W, H, FLOORS, BIN, VACUUMS, ROOMS, stairEnds, bunnySize, stats } from './game.js';
import { UPGRADES, ACHIEVEMENTS } from './extras.js';

// wallpaper, wallpaper pattern, floor boards
const THEMES = {
  Attic: ['#4b3524', '#573f2b', '#8a6340'],
  Bedroom: ['#3d3566', '#4a417a', '#b07a48'],
  Bathroom: ['#3f7078', '#4d838b', '#c9d4d8'],
  'Living Room': ['#6b3a42', '#7a454e', '#a8713f'],
  Kitchen: ['#5d6b45', '#6a7a50', '#c98d4b'],
};

let c;
const rect = (x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};
const disc = (x, y, r, color) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const line = (x1, y1, x2, y2, color, width = 2) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
};
const text = (s, x, y, size = 12, color = '#fff', align = 'center') => {
  c.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  c.textAlign = align;
  c.fillStyle = '#000a';
  c.fillText(s, x + 1, y + 1);
  c.fillStyle = color;
  c.fillText(s, x, y);
};

function eyes(x, y, dir, gap = 4) {
  for (const dx of [-gap / 2, gap / 2]) {
    disc(x + dx + dir, y, 2.2, '#fff');
    disc(x + dx + dir * 1.8, y, 1.1, '#111');
  }
}

// x = centre, y = floor under the wheels, f = facing (1 right, -1 left)
export function drawVacuum(ctx, id, x, y, f, t = 0) {
  c = ctx;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(f, 1);
  if (id === 'mini') {
    rect(-9, -15, 13, 9, '#e8483f');
    rect(-7, -20, 9, 3, '#f7b7a8');
    rect(-7, -18, 2, 4, '#f7b7a8');
    c.fillStyle = '#d9e6f2';
    c.beginPath();
    c.moveTo(4, -15);
    c.lineTo(13, -3);
    c.lineTo(13, 0);
    c.lineTo(3, -7);
    c.fill();
    disc(-6, -3, 3, '#333');
  } else if (id === 'upright') {
    line(-5, -6, -11, -28, '#c9c9c9', 3);
    rect(-15, -30, 8, 3, '#7a4b2a');
    rect(-11, -20, 10, 14, '#6c2f3a'); // cloth bag
    rect(-9, -18, 6, 2, '#d9b36c');
    rect(-8, -7, 18, 6, '#9fa8b0');
    rect(8, -4, 5, 4, '#5d666e');
    disc(-6, -2, 2.5, '#222');
    disc(6, -2, 2.5, '#222');
  } else if (id === 'cyclone') {
    line(-2, -12, -10, -26, '#b9bec6', 3);
    rect(-13, -28, 6, 3, '#6a35c9');
    rect(-7, -18, 10, 11, '#6a35c9');
    disc(-2, -13, 4, '#bfefff');
    disc(-2, -13, 2, '#f5a623');
    line(1, -9, 9, -3, '#b9bec6', 3);
    rect(5, -4, 9, 4, '#f5a623');
    disc(-4, -4, 4, '#333');
  } else {
    rect(-10, -19, 16, 14, '#f2b705');
    rect(-11, -22, 18, 4, '#222');
    rect(-10, -13, 16, 3, '#222');
    c.strokeStyle = '#333';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(4, -17);
    c.quadraticCurveTo(16, -18, 12, -2);
    c.stroke();
    rect(9, -3, 7, 3, '#222');
    disc(-7, -3, 3, '#111');
    disc(3, -3, 3, '#111');
  }
  eyes(id === 'upright' ? -6 : -2, id === 'upright' ? -14 : id === 'shop' ? -16 : -12, 1, 5);
  c.restore();
  if (t % 30 < 15) disc(x - 12 * f, y - 1, 1.2, '#fff5');
}

const MESS = {
  dust: (x, y) => [[-4, -2, 2.5], [0, -3, 3.5], [4, -2, 2.5]].forEach(([dx, dy, r]) => disc(x + dx, y + dy, r, '#b9ad9a')),
  crumb: (x, y) => { rect(x - 5, y - 3, 3, 3, '#d8a15a'); rect(x, y - 5, 4, 4, '#b97f3e'); rect(x + 4, y - 2, 2, 2, '#e8bb7a'); },
  cereal: (x, y) => {
    for (const [dx, color] of [[-4, '#ffcf3f'], [3, '#ff6f91']]) {
      disc(x + dx, y - 3, 3, color);
      disc(x + dx, y - 3, 1, '#0006');
    }
  },
  popcorn: (x, y) => { disc(x - 2, y - 3, 3, '#fff3c4'); disc(x + 2, y - 4, 3, '#fffbe8'); disc(x + 1, y - 2, 2.5, '#f3d97a'); },
  hair: (x, y) => { for (const dy of [-2, -5]) { line(x - 6, y + dy, x, y - 3, '#8a5a32', 1); line(x, y - 3, x + 6, y + dy - 1, '#8a5a32', 1); } },
};

const HAZARD = {
  poop: (x, y, t) => {
    rect(x - 7, y - 4, 14, 4, '#6b3f1d');
    rect(x - 5, y - 7, 10, 3, '#7d4a22');
    rect(x - 3, y - 10, 6, 3, '#8c5428');
    rect(x - 1, y - 12, 3, 2, '#8c5428');
    for (const [dx, phase] of [[-6, 0], [6, 20]]) {
      const rise = (t + phase) % 40;
      line(x + dx, y - 12 - rise / 5, x + dx + Math.sin(rise / 5) * 2, y - 17 - rise / 5, '#b8e06a99', 1);
    }
  },
  lego: (x, y) => { rect(x - 7, y - 6, 14, 6, '#e0342b'); rect(x - 5, y - 9, 4, 3, '#ff5a50'); rect(x + 1, y - 9, 4, 3, '#ff5a50'); },
  puddle: (x, y) => { c.fillStyle = '#5cc8ffcc'; c.beginPath(); c.ellipse(x, y - 2, 13, 3.5, 0, 0, Math.PI * 2); c.fill(); rect(x - 5, y - 4, 5, 1, '#fff'); },
  sock: (x, y) => { rect(x - 2, y - 13, 7, 9, '#eee'); rect(x - 8, y - 5, 13, 5, '#eee'); rect(x - 2, y - 13, 7, 2, '#e33'); rect(x - 2, y - 10, 7, 2, '#36c'); },
  blocks: (x, y) => {
    for (const [dx, dy, color, letter] of [[-9, -9, '#3b82f6', 'A'], [1, -9, '#f59e0b', 'B'], [-4, -18, '#10b981', 'C']]) {
      rect(x + dx, y + dy, 9, 9, color);
      text(letter, x + dx + 4.5, y + dy + 7.5, 8);
    }
  },
  duck: (x, y) => { disc(x - 1, y - 5, 6, '#ffd60a'); rect(x - 7, y - 5, 12, 5, '#ffd60a'); disc(x + 4, y - 11, 4.5, '#ffd60a'); rect(x + 7, y - 11, 5, 3, '#fb8500'); disc(x + 5, y - 12, 1, '#111'); },
  car: (x, y) => { rect(x - 11, y - 9, 22, 6, '#2ec4b6'); rect(x - 5, y - 14, 11, 5, '#2ec4b6'); rect(x - 3, y - 13, 4, 4, '#cdf3ff'); disc(x - 6, y - 3, 3.2, '#111'); disc(x + 6, y - 3, 3.2, '#111'); },
  banana: (x, y) => {
    line(x, y - 7, x - 9, y - 1, '#ffd84d', 3.5);
    line(x, y - 7, x + 9, y - 1, '#ffd84d', 3.5);
    line(x, y - 7, x + 1, y - 1, '#ffe680', 3.5);
    rect(x - 1, y - 10, 3, 3, '#6b4f1d');
  },
  ball: (x, y, t) => {
    disc(x, y - 7, 7, '#ef476f');
    const a = x / 7 + t / 60;
    line(x - Math.cos(a) * 7, y - 7 - Math.sin(a) * 7, x + Math.cos(a) * 7, y - 7 + Math.sin(a) * 7, '#fff', 2);
  },
  skate: (x, y) => { rect(x - 8, y - 13, 8, 9, '#ff70a6'); rect(x - 8, y - 8, 18, 4, '#ff70a6'); for (const dx of [-6, 0, 6]) disc(x + dx, y - 2, 2.4, '#333'); },
  trap: (x, y, t) => {
    rect(x - 10, y - 3, 20, 3, '#caa472');
    line(x - 8, y - 4, x + 2, y - 10, '#d7dde2', 1.5);
    line(x - 8, y - 10, x + 2, y - 10, '#d7dde2', 1.5);
    rect(x + 4, y - 7, 5, 4, '#ffcf3f');
    if (t % 50 < 6) text('!', x, y - 13, 10, '#ff8a80');
  },
  cord: (x, y) => {
    c.strokeStyle = '#111';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x - 12, y - 1);
    for (let i = 0; i < 3; i++) c.quadraticCurveTo(x - 8 + i * 8, y - 12, x - 4 + i * 8, y - 2);
    c.stroke();
    rect(x + 8, y - 7, 6, 5, '#e5e5e5');
    rect(x + 14, y - 6, 3, 1, '#bbb');
    rect(x + 14, y - 4, 3, 1, '#bbb');
  },
};

function drawMonster(m, t, scared) {
  if (m.wait > 60) return;
  if (m.wait > 0 && t % 10 < 5) return;
  const x = m.x, y = m.y, body = scared ? '#3d6bff' : m.stun > 0 ? '#b08ad6' : '#7fb43a';
  disc(x, y - 11, 10, body);
  rect(x - 10, y - 11, 20, 8, body);
  for (let i = -8; i <= 8; i += 5) disc(x + i, y - 3 + ((t >> 3) + i) % 2, 2.8, body);
  eyes(x, y - 13, m.dir, 7);
  rect(x - 5, y - 8, 10, 2, '#111');
  rect(x - 3, y - 8, 2, 3, '#fff');
  rect(x + 2, y - 8, 2, 3, '#fff');
}

const DOGS = [['#c9925a', '#7a4f2a'], ['#f1ece0', '#8a6d4b'], ['#4a4a52', '#2a2a30'], ['#d9a441', '#a86f1f']];

function drawDog(d, t) {
  if (d.state === 'away') return;
  const [body, dark] = DOGS[d.coat];
  const squat = d.state === 'squat', f = Math.sign(d.vx);
  const x = d.x + (squat && d.timer < 45 ? (t % 4 < 2 ? 0.8 : -0.8) : 0), y = FLOORS[d.floor];
  const back = squat ? 5 : 0; // the rear end drops
  c.strokeStyle = body;
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 8 * f, y - 10 + back);
  c.lineTo(x + 6 * f, y - 11);
  c.stroke();
  c.lineCap = 'butt';
  disc(x + 10 * f, y - 16, 6, body);
  disc(x + 15 * f, y - 15, 3.2, body);
  disc(x + 17.5 * f, y - 16, 1.6, '#111');
  disc(x + 11 * f, y - 18, 1.2, '#111');
  line(x + 7 * f, y - 20, x + 5 * f, y - 12, dark, 4);
  line(x - 11 * f, y - 11 + back, x - 16 * f, y - (squat ? 20 : 15 + ((t >> 3) % 2) * 3), body, 3);
  const step = !squat && (t >> 3) % 2 ? 2 : -2;
  rect(x + 5 * f - 1.5 - step, y - 7, 3, 7, dark); // front leg
  if (squat) line(x - 8 * f, y - 5, x - 3 * f, y - 1, dark, 3.5);
  else rect(x - 8 * f - 1.5 + step, y - 7, 3, 7, dark);
  if (squat) {
    text(d.timer < 45 ? 'hnnng' : '...', x, y - 27, 9, '#ffe9b0');
    if (d.timer < 18) disc(x - 9 * f, y - 2 - d.timer / 5, 2.5, '#6b3f1d');
  }
}

function drawCat(cat, t) {
  const x = cat.x, y = FLOORS[cat.floor];
  if (cat.nap > 0) {
    c.fillStyle = '#e07b39';
    c.beginPath();
    c.ellipse(x, y - 5, 11, 5, 0, 0, Math.PI * 2);
    c.fill();
    disc(x + 8, y - 6, 4, '#c96a2c');
    text(cat.nap < 40 ? '!' : 'z', x + 12, y - 12 - ((t >> 4) % 3), 10, '#fff');
    return;
  }
  const f = Math.sign(cat.vx) || 1;
  rect(x - 9, y - 11, 16, 7, '#e07b39');
  disc(x + 8 * f, y - 12, 5, '#e07b39');
  rect(x + 8 * f - 4, y - 19, 2, 4, '#e07b39');
  rect(x + 8 * f + 2, y - 19, 2, 4, '#e07b39');
  disc(x + 10 * f, y - 13, 1.2, '#111');
  line(x - 8 * f, y - 10, x - 14 * f, y - 18, '#e07b39', 3);
  for (const dx of [-7, 4]) rect(x + dx + ((t >> 2) % 2) * 2, y - 5, 3, 5, '#c96a2c');
}

function drawBunny(b) {
  const size = bunnySize(b), y = -6;
  c.save();
  c.translate(b.x, FLOORS[b.floor] - Math.max(0, Math.sin((b.hop / 60) * Math.PI * 2)) * 4);
  c.scale(size, size);
  for (const [dx, dy, r] of [[-4, 0, 4], [4, 0, 4], [0, -2, 5.5]]) disc(dx, y + dy, r, '#c9c4cc');
  line(-2, y - 6, -4, y - 12, '#c9c4cc', 2.5);
  line(2, y - 6, 4, y - 12, '#c9c4cc', 2.5);
  eyes(0, y - 2, Math.sign(b.vx), 4);
  c.restore();
}

function drawPowerup(u, t) {
  if (u.life < 150 && t % 10 < 4) return;
  const y = FLOORS[u.floor] - 10 + Math.sin(t / 10) * 2;
  if (u.type === 'coin') {
    disc(u.x, y, 6, '#ffd23f');
    text('$', u.x, y + 3.5, 10, '#7a5200');
  } else if (u.type === 'battery') {
    rect(u.x - 4, y - 7, 8, 14, '#47d16c');
    rect(u.x - 2, y - 9, 4, 2, '#ddd');
    text('⚡', u.x, y + 4, 10);
  } else {
    disc(u.x, y, 7, '#7fe3ff88');
    rect(u.x - 4, y - 4, 8, 8, '#fff');
    for (let i = -3; i < 4; i += 2) rect(u.x + i, y - 4, 1, 8, '#39c');
  }
}

// furniture sits behind the action, faded so it never looks like clutter
const FURNITURE = {
  Attic: (y) => {
    for (const [x, w, h] of [[20, 26, 18], [48, 18, 12], [300, 22, 22], [430, 28, 16]]) {
      rect(x, y - h, w, h, '#a57c4f');
      rect(x + w / 2 - 2, y - h, 4, h, '#d6b88a');
    }
    disc(200, y - 30, 11, '#1b2a4a');
    disc(203, y - 32, 3, '#fff7c2');
  },
  Bedroom: (y) => {
    rect(30, y - 14, 70, 9, '#e8e4f0');
    rect(52, y - 16, 48, 11, '#5a7bd8');
    rect(28, y - 28, 6, 28, '#7a4f2a');
    rect(100, y - 18, 5, 18, '#7a4f2a');
    rect(34, y - 19, 14, 6, '#fff');
    rect(370, y - 38, 40, 38, '#8a5a32');
    for (let i = 0; i < 3; i++) rect(386, y - 31 + i * 12, 8, 2, '#f0d9a0');
    rect(230, y - 44, 26, 20, '#f2c94c');
    disc(243, y - 34, 6, '#e8483f');
  },
  Bathroom: (y) => {
    rect(40, y - 20, 62, 16, '#fff');
    rect(46, y - 4, 6, 4, '#bbb');
    rect(90, y - 4, 6, 4, '#bbb');
    rect(44, y - 38, 3, 18, '#ccd');
    rect(44, y - 38, 12, 3, '#ccd');
    rect(300, y - 22, 12, 22, '#fff');
    rect(310, y - 12, 16, 8, '#fff');
    rect(400, y - 44, 24, 22, '#bfefff');
    rect(398, y - 18, 28, 5, '#fff');
    rect(409, y - 13, 6, 13, '#ddd');
  },
  'Living Room': (y) => {
    rect(60, y - 22, 78, 16, '#c0504d');
    rect(52, y - 16, 10, 14, '#a8403d');
    rect(136, y - 16, 10, 14, '#a8403d');
    rect(256, y - 36, 44, 28, '#111');
    rect(259, y - 33, 38, 22, '#4fa3d1');
    rect(262, y - 8, 32, 8, '#6b4a2f');
    rect(390, y - 30, 3, 30, '#888');
    rect(382, y - 42, 19, 13, '#ffe08a');
    rect(180, y - 44, 34, 22, '#d9b36c');
    rect(183, y - 41, 28, 16, '#5b8c5a');
  },
  Kitchen: (y) => {
    rect(54, y - 48, 30, 48, '#e9eef2');
    rect(54, y - 30, 30, 2, '#99a');
    rect(78, y - 44, 3, 10, '#778');
    rect(140, y - 20, 70, 20, '#b98a58');
    rect(138, y - 23, 74, 4, '#eee');
    rect(150, y - 31, 16, 8, '#d33');
    rect(270, y - 22, 34, 22, '#555b66');
    rect(275, y - 15, 24, 11, '#222');
    for (const x of [278, 296]) disc(x, y - 22, 3, '#222');
    rect(340, y - 46, 36, 30, '#f4f4f4');
    rect(343, y - 43, 30, 24, '#8fd3ff');
    rect(357, y - 43, 2, 24, '#fff');
  },
};

function drawStairs(st) {
  const low = FLOORS[st.top + 1], high = FLOORS[st.top], { bottom, top } = stairEnds(st);
  const steps = 7, size = (low - high) / steps;
  c.fillStyle = '#5a3a22';
  c.beginPath();
  c.moveTo(bottom - st.dir * 8, low);
  c.lineTo(top - st.dir * 8, high);
  c.lineTo(top + st.dir * 4, high);
  c.lineTo(top + st.dir * 4, low);
  c.fill();
  for (let i = 0; i < steps; i++) {
    const x = bottom + st.dir * i * size, y = low - (i + 1) * size;
    rect(x - 7, y, size + 8, 3, '#e3b57a');
    rect(x - 7, y + 3, size + 8, 1.5, '#0006');
  }
  line(bottom - st.dir * 8, low - 20, top - st.dir * 8, high - 20, '#f1d5b5', 2.5);
  line(bottom - st.dir * 8, low - 20, bottom - st.dir * 8, low, '#f1d5b5', 2.5);
  line(top - st.dir * 8, high - 20, top - st.dir * 8, high, '#f1d5b5', 2.5);
}

function drawHouse(w) {
  rect(0, 0, W, H, '#1a1410');
  FLOORS.forEach((y, floor) => {
    const name = ROOMS[floor], [wall, pattern, boards] = THEMES[name];
    const ceiling = floor ? FLOORS[floor - 1] + 7 : 34;
    rect(0, ceiling, W, y - ceiling, wall);
    if (name === 'Bathroom') {
      for (let x = 0; x < W; x += 16) rect(x, ceiling, 1, y - ceiling, pattern);
      for (let row = ceiling; row < y; row += 12) rect(0, row, W, 1, pattern);
    } else if (name === 'Bedroom' || name === 'Kitchen') {
      for (let x = 10; x < W; x += 26) for (let row = ceiling + 8; row < y - 6; row += 16) rect(x + (row % 32 ? 0 : 13), row, 3, 3, pattern);
    } else {
      for (let x = 0; x < W; x += 36) rect(x, ceiling, name === 'Attic' ? 3 : 14, y - ceiling, pattern);
    }
    c.save();
    c.globalAlpha = 0.5;
    FURNITURE[name](y);
    c.restore();
    rect(0, y - 4, W, 4, '#0003'); // skirting
    text(name, 10, ceiling + 11, 8, '#ffffff77', 'left');
    rect(0, y, W, 7, boards);
    rect(0, y + 5, W, 2, '#0005');
    for (let x = y % 48; x < W; x += 48) rect(x, y, 1, 7, '#0006');
  });
  for (const x of [0, W - 5]) rect(x, 34, 5, H - 34, '#8c4a3a'); // outside walls
  w.stairs.forEach(drawStairs);
  const by = FLOORS[BIN.floor];
  rect(BIN.x - 10, by - 20, 20, 20, '#5b6770');
  rect(BIN.x - 12, by - 23, 24, 4, '#8996a0');
  text('BIN', BIN.x, by - 7, 9);
}

function meter(x, label, value, color, warn) {
  text(label, x, 14, 10, '#cfd8e3', 'left');
  rect(x + 30, 6, 52, 9, '#0008');
  rect(x + 31, 7, Math.round(50 * Math.min(1, value)), 7, warn ? '#ff5252' : color);
}

function hud(g) {
  rect(0, 0, W, 34, '#0b0f1acc');
  text(`SCORE ${g.score}`, 6, 14, 12, '#fff', 'left');
  text(`HIGH ${g.high}`, 6, 28, 10, '#9fb0c8', 'left');
  text(`${g.level}. ${g.world.house}`, W / 2, 14, 12, '#ffd23f');
  const left = g.world.mess.length + g.world.bunnies.length, total = Math.max(g.world.total, left);
  const clock = Math.max(0, Math.ceil((g.par - g.ticks) / 60));
  text(`${Math.round(100 * (1 - left / total))}% clean  ${clock ? `★${clock}s` : ''}`, W / 2, 28, 10, '#9fb0c8');
  const bag = g.bag / stats(g).bag;
  meter(300, 'BAG', bag, '#c89b6d', bag >= 1 && g.ticks % 30 < 15);
  meter(390, 'HEAT', g.heat / 100, '#ffb02e', g.overheated);
  text(`VACS ${g.lives}`, 300, 28, 11, '#fff', 'left');
  const status = [g.shield && 'SHIELD', g.turbo > 0 && 'TURBO', g.clog > 0 && 'CLOGGED', g.muck > 0 && 'STICKY', g.combo > 1 && g.comboTimer > 0 && `x${g.combo}`];
  text(status.filter(Boolean).join(' '), 360, 28, 11, '#7fe3ff', 'left');
}

function panel(lines, y = 70, h = 190) {
  rect(30, y, W - 60, h, '#0b0f1aee');
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 2;
  c.strokeRect(30, y, W - 60, h);
  for (const [s, dy, size, color] of lines) text(s, W / 2, y + dy, size, color);
}

const CAUSES = {
  lego: 'A LEGO brick cracked your nozzle.', blocks: 'Toy blocks jammed the brushes.',
  duck: 'You swallowed a rubber duck. Squeak.', car: 'Run over by a toy car.', ball: 'Bonked by a bouncy ball.',
  skate: 'You tripped on a roller skate.', trap: 'SNAP! Mousetrap.', puddle: 'Water in the motor!',
  monster: 'The Grime Monster got you.', dog: 'The dog tackled you.', cat: 'The cat attacked.', boss: 'Buried by the Giant Hairball.',
};

function drawBoss(b, t) {
  const y = FLOORS[b.floor], r = 12 + 10 * (b.hp / b.max);
  if (b.warn !== null && t % 12 < 6) text('▼', b.x, FLOORS[b.warn] - 38, 18, '#ff5252');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.sin(t / 20) * 0.2;
    line(b.x, y - r, b.x + Math.cos(a) * (r + 7), y - r + Math.sin(a) * (r + 4), '#6f6378', 2);
  }
  disc(b.x, y - r, r, '#8d7f96');
  disc(b.x - r / 3, y - r / 2, r / 2.5, '#9d90a6');
  eyes(b.x, y - r - 3, b.dir, 10);
  line(b.x - 8, y - r - 9, b.x - 2, y - r - 6, '#222', 2);
  line(b.x + 8, y - r - 9, b.x + 2, y - r - 6, '#222', 2);
  rect(b.x - 20, y - r * 2 - 10, 40, 5, '#000a');
  rect(b.x - 19, y - r * 2 - 9, Math.max(0, Math.round(38 * b.hp / b.max)), 3, '#ff5252');
}

export function render(ctx, g, t) {
  c = ctx;
  c.save();
  if (g.shake > 0 && !g.calm && g.mode !== 'paused') c.translate(((t * 7) % 5 - 2) * g.shake / 10, ((t * 11) % 5 - 2) * g.shake / 10);
  scene(g, t);
  c.restore();
}

function scene(g, t) {
  if (g.mode === 'title' || g.mode === 'select') {
    rect(0, 0, W, H, '#14213d');
    for (let i = 0; i < 40; i++) disc((i * 97 + t / 3) % W, (i * 53) % H, 1 + (i % 3), '#ffffff18');
    text('V A C U U M', W / 2, 52, 38, '#ffd23f');
    if (g.mode === 'title') {
      text('Clean every house. Mind the dog.', W / 2, 80, 13);
      VACUUMS.forEach((v, i) => drawVacuum(c, v.id, 120 + i * 80, 140, 1, t));
      panel([
        ['ARROWS  move, take the stairs', 24, 12],
        ['SPACE   jump over the nasty stuff', 42, 12],
        ['X or Z  suction (watch the heat)', 60, 12],
        ['P pause     M mute', 78, 12],
        ['Empty a full bag at the BIN', 100, 12, '#7fe3ff'],
        [t % 60 < 40 ? 'PRESS ENTER OR TAP JUMP' : '', 124, 14, '#ffd23f'],
      ], 170, 140);
      text(`achievements ${g.achievements.length} / ${Object.keys(ACHIEVEMENTS).length}`, W / 2, 328, 11, '#9fb0c8');
    } else {
      text('Choose your vacuum', W / 2, 84, 14);
      text(g.daily ? `DAILY CLEAN ${g.today}: same houses for everyone` : 'FREE CLEAN: new houses every run', W / 2, 292, 11, '#7dff9b');
      text('UP / DOWN to switch', W / 2, 328, 10, '#9fb0c8');
      VACUUMS.forEach((v, i) => {
        const x = 70 + i * 113, chosen = i === g.choice;
        rect(x - 50, 104, 100, 100, chosen ? '#33466e' : '#1d2b4a');
        if (chosen) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(x - 50, 104, 100, 100); }
        c.save();
        c.translate(x, 172);
        c.scale(2, 2);
        drawVacuum(c, v.id, 0, 0, 1);
        c.restore();
        c = ctx;
        text(v.name, x, 196, 10, chosen ? '#ffd23f' : '#fff');
      });
      const v = VACUUMS[g.choice];
      text(v.blurb, W / 2, 232, 11);
      const stars = (value, lo, hi) => '■'.repeat(1 + Math.round(4 * (value - lo) / (hi - lo))).padEnd(5, '□');
      text(`speed ${stars(v.speed, 1.5, 1.95)}   jump ${stars(v.jump, 3.9, 4.4)}`, W / 2, 256, 12, '#7fe3ff');
      text(`bag   ${stars(v.bag, 12, 32)}   reach ${stars(v.reach, 42, 110)}`, W / 2, 274, 12, '#7fe3ff');
      text('LEFT / RIGHT to choose, ENTER to start', W / 2, 310, 12, '#ffd23f');
    }
    return;
  }

  const w = g.world, p = g.player;
  drawHouse(w);
  for (const m of w.mess) MESS[m.type](m.x, FLOORS[m.floor]);
  for (const h of w.hazards) HAZARD[h.type](h.x, FLOORS[h.floor], t);
  w.powerups.forEach((u) => drawPowerup(u, t));
  w.bunnies.forEach(drawBunny);
  w.dogs.forEach((d) => drawDog(d, t));
  if (w.cat) drawCat(w.cat, t);
  w.monsters.forEach((m) => drawMonster(m, t, g.turbo > 0));
  if (w.boss) drawBoss(w.boss, t);

  // the last few bits of mess get a marker, so nothing hides
  const leftovers = [...w.mess, ...w.bunnies];
  if (leftovers.length <= 3 && t % 30 < 22) for (const m of leftovers) text('▼', m.x, FLOORS[m.floor] - 20, 10, '#7dff9b');

  if (g.sucking) {
    const reach = stats(g).reach * (g.turbo > 0 ? 1.4 : 1);
    for (let i = 0; i < 9; i++) {
      const far = reach - ((t * 3 + i * 17) % reach);
      const spread = ((i % 3) - 1) * far * 0.14;
      line(p.x + p.face * (far + 6), p.y - 6 + spread, p.x + p.face * far, p.y - 6 + spread * 0.9, '#fff8', 1.5);
    }
  }
  if (!(g.invulnerable > 0 && g.mode === 'play' && t % 8 < 4) && !(g.mode === 'hurt' && t % 12 < 6)) {
    if (g.shield) disc(p.x, p.y - 12, 18, '#7fe3ff33');
    if (g.turbo > 0) disc(p.x - p.face * 16, p.y - 6, 3 + (t % 4), '#ffb02ecc');
    drawVacuum(c, VACUUMS[g.choice].id, p.x, p.y, p.face, t);
    if (g.muck > 0) for (let i = 0; i < 3; i++) disc(p.x - p.face * (11 + i * 7), p.y - 1.5, 2.2 - i * 0.5, '#6b3f1d');
  }

  if (w.d.dark && g.mode !== 'clear') {
    const glow = c.createRadialGradient(p.x, p.y - 10, 30, p.x, p.y - 10, 150);
    glow.addColorStop(0, '#0000');
    glow.addColorStop(1, '#000c');
    rect(0, 34, W, H - 34, glow);
  }
  for (const p of g.particles) rect(p.x - 1.5, p.y - 1.5, 3, 3, p.color);
  if (g.achievements.length >= 6 && t % 6 < 3) disc(p.x - p.face * (10 + (t % 9)), p.y - 4 - (t % 7), 1.5, '#ffd23f');
  for (const pop of g.popups) text(pop.text, Math.min(W - 70, Math.max(70, pop.x)), pop.y, 11, '#fff7a8');
  hud(g);

  if (g.mode === 'intro') {
    const news = { 1: 'Suck up the mess. Watch for the dog.', 2: 'Socks, toy cars and spills.', 3: 'The CAT is awake. Banana peels!', 4: 'BOSS! Suck up the Giant Hairball.', 5: 'The lights are out! Two monsters.' };
    panel([
      [`HOUSE ${g.level}: ${w.house.toUpperCase()}`, 34, 20, '#ffd23f'],
      [news[g.level] || (w.boss ? 'The Giant Hairball is back!' : 'Suck up every bit of mess.'), 62, 12],
    ], 120, 84);
  }
  if (g.mode === 'paused') panel([['PAUSED', 38, 22, '#ffd23f'], ['press P to continue', 62, 12]], 130, 80);
  if (g.mode === 'hurt') panel([[CAUSES[g.cause] || 'Ouch!', 32, 13, '#ff8a80']], 140, 52);
  if (g.mode === 'clear') {
    panel([
      ['HOUSE CLEAN!', 34, 24, '#7dff9b'],
      ['★'.repeat(g.earned) + '☆'.repeat(3 - g.earned), 66, 26, '#ffd23f'],
      [`bonus ${g.bonus}`, 90, 14],
      ['stars: cleaned, no vacuum lost, beat the clock', 108, 10, '#9fb0c8'],
    ], 110, 120);
  }
  if (g.mode === 'upgrade') {
    panel([['Pick an upgrade', 30, 18, '#ffd23f'], ['LEFT / RIGHT, then ENTER or JUMP', 166, 11, '#9fb0c8']], 80, 180);
    g.offer.forEach((id, i) => {
      const u = UPGRADES.find((item) => item.id === id), x = W / 2 + (i - 1) * 134, chosen = i === g.pick;
      rect(x - 63, 128, 126, 92, chosen ? '#33466e' : '#1d2b4a');
      if (chosen) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(x - 63, 128, 126, 92); }
      text(u.name, x, 150, 12, chosen ? '#ffd23f' : '#fff');
      const words = u.text.split(' '), half = Math.ceil(words.length / 2);
      text(words.slice(0, half).join(' '), x, 178, 10);
      text(words.slice(half).join(' '), x, 192, 10);
      if (g.up[id]) text(`owned ${g.up[id]}`, x, 212, 9, '#7fe3ff');
    });
  }
  if (g.mode === 'over') {
    panel([
      ['GAME OVER', 40, 28, '#ff8a80'],
      [`score ${g.score}`, 74, 16],
      [`best ${g.high}   house ${g.level}   ★ ${g.stars}`, 98, 12, '#9fb0c8'],
      [g.copied ? 'Result copied. Paste it to a friend!' : 'C or SHARE copies your result', 118, 11, '#7dff9b'],
      ['ENTER to play again', 140, 13, '#ffd23f'],
    ], 90, 160);
  }
}
