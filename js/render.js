// Draws a game state onto a 480 x 336 canvas. All art is drawn in code.
import { W, H, FLOORS, BIN, VACUUMS } from './game.js';

const THEMES = {
  Kitchen: ['#24435c', '#2a4d68', '#c98d4b'],
  'Living Room': ['#4a2e52', '#553761', '#a8713f'],
  "Kid's Room": ['#1f5260', '#266070', '#d69a55'],
  Garage: ['#3b4046', '#454b52', '#8d9299'],
  Basement: ['#232a26', '#2b332e', '#77706a'],
  Attic: ['#4b3524', '#573f2b', '#b98a58'],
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

function drawDog(d, t) {
  const x = d.x, y = FLOORS[d.floor], f = Math.sign(d.vx);
  rect(x - 11, y - 12, 20, 8, '#c9925a');
  disc(x + 10 * f, y - 14, 6, '#c9925a');
  rect(x + 10 * f - 2 - 3 * f, y - 20, 4, 8, '#7a4f2a');
  disc(x + 15 * f, y - 13, 1.8, '#111');
  disc(x + 11 * f, y - 15, 1.2, '#111');
  line(x - 10 * f, y - 10, x - 15 * f, y - 15 - ((t >> 3) % 2) * 3, '#c9925a', 3);
  const leg = (t >> 3) % 2 ? 2 : -2;
  for (const dx of [-7, 5]) rect(x + dx + (dx < 0 ? leg : -leg), y - 5, 3, 5, '#a8733f');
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
  const y = FLOORS[b.floor] - 6 - Math.max(0, Math.sin((b.hop / 60) * Math.PI * 2)) * 4;
  for (const [dx, dy, r] of [[-4, 0, 4], [4, 0, 4], [0, -2, 5.5]]) disc(b.x + dx, y + dy, r, '#c9c4cc');
  line(b.x - 2, y - 6, b.x - 4, y - 12, '#c9c4cc', 2.5);
  line(b.x + 2, y - 6, b.x + 4, y - 12, '#c9c4cc', 2.5);
  eyes(b.x, y - 2, Math.sign(b.vx), 4);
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

function drawRoom(w, t) {
  const [wall, stripe, wood] = THEMES[w.room];
  rect(0, 0, W, H, wall);
  for (let x = 0; x < W; x += 40) rect(x, 30, 18, H, stripe);
  FLOORS.forEach((y) => {
    rect(0, y, W, 7, wood);
    rect(0, y + 5, W, 2, '#0005');
    for (let x = (y % 48); x < W; x += 48) rect(x, y, 1, 7, '#0006');
  });
  for (const l of w.ladders) {
    const top = FLOORS[l.top], bottom = FLOORS[l.top + 1];
    rect(l.x - 9, top - 4, 3, bottom - top + 4, '#f1d5b5');
    rect(l.x + 6, top - 4, 3, bottom - top + 4, '#f1d5b5');
    for (let y = top + 6; y < bottom; y += 10) rect(l.x - 7, y, 14, 2, '#f1d5b5');
  }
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
  text(`${g.level}. ${g.world.room}`, W / 2, 14, 12, '#ffd23f');
  text(`mess left ${g.world.mess.length + g.world.bunnies.length}`, W / 2, 28, 10, '#9fb0c8');
  const bag = g.bag / VACUUMS[g.choice].bag;
  meter(300, 'BAG', bag, '#c89b6d', bag >= 1 && g.ticks % 30 < 15);
  meter(390, 'HEAT', g.heat / 100, '#ffb02e', g.overheated);
  text(`VACS ${g.lives}`, 300, 28, 11, '#fff', 'left');
  const status = [g.shield && 'SHIELD', g.turbo > 0 && 'TURBO', g.clog > 0 && 'CLOGGED', g.combo > 1 && g.comboTimer > 0 && `x${g.combo}`];
  text(status.filter(Boolean).join(' '), 360, 28, 11, '#7fe3ff', 'left');
}

function panel(lines, y = 70, h = 190) {
  rect(30, y, W - 60, h, '#0b0f1aee');
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 2;
  c.strokeRect(30, y, W - 60, h);
  for (const [s, dy, size, color] of lines) text(s, W / 2, y + dy, size, color);
}

const CAUSES = { poop: 'You ran over dog poop. Yuck.', lego: 'A LEGO brick cracked your nozzle.', puddle: 'Water in the motor!', monster: 'The Grime Monster got you.', dog: 'The dog tackled you.', cat: 'The cat attacked.' };

export function render(ctx, g, t) {
  c = ctx;
  if (g.mode === 'title' || g.mode === 'select') {
    rect(0, 0, W, H, '#14213d');
    for (let i = 0; i < 40; i++) disc((i * 97 + t / 3) % W, (i * 53) % H, 1 + (i % 3), '#ffffff18');
    text('V A C U U M', W / 2, 52, 38, '#ffd23f');
    if (g.mode === 'title') {
      text('Clean every room. Mind the dog.', W / 2, 80, 13);
      VACUUMS.forEach((v, i) => drawVacuum(c, v.id, 120 + i * 80, 140, 1, t));
      panel([
        ['ARROWS  move and climb', 24, 12],
        ['SPACE   jump over the nasty stuff', 42, 12],
        ['X or Z  suction (watch the heat)', 60, 12],
        ['P pause     M mute', 78, 12],
        ['Empty a full bag at the BIN', 100, 12, '#7fe3ff'],
        [t % 60 < 40 ? 'PRESS ENTER OR TAP JUMP' : '', 124, 14, '#ffd23f'],
      ], 170, 140);
    } else {
      text('Choose your vacuum', W / 2, 84, 14);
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
  drawRoom(w, t);
  for (const m of w.mess) MESS[m.type](m.x, FLOORS[m.floor]);
  for (const h of w.hazards) HAZARD[h.type](h.x, FLOORS[h.floor], t);
  w.powerups.forEach((u) => drawPowerup(u, t));
  w.bunnies.forEach(drawBunny);
  if (w.dog) drawDog(w.dog, t);
  if (w.cat) drawCat(w.cat, t);
  w.monsters.forEach((m) => drawMonster(m, t, g.turbo > 0));

  if (g.sucking) {
    const reach = VACUUMS[g.choice].reach * (g.turbo > 0 ? 1.4 : 1);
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
  }

  if (w.d.dark && g.mode !== 'clear') {
    const glow = c.createRadialGradient(p.x, p.y - 10, 30, p.x, p.y - 10, 150);
    glow.addColorStop(0, '#0000');
    glow.addColorStop(1, '#000c');
    rect(0, 34, W, H - 34, glow);
  }
  for (const pop of g.popups) text(pop.text, Math.min(W - 70, Math.max(70, pop.x)), pop.y, 11, '#fff7a8');
  hud(g);

  if (g.mode === 'intro') {
    const news = { 2: 'The DOG is home. Watch where it goes.', 3: 'Socks clog you. The CAT is awake.', 4: 'Now there are TWO monsters.', 5: 'The lights are out!' };
    panel([
      [`ROOM ${g.level}: ${w.room.toUpperCase()}`, 34, 20, '#ffd23f'],
      [news[g.level] || 'Suck up every bit of mess.', 62, 12],
    ], 120, 84);
  }
  if (g.mode === 'paused') panel([['PAUSED', 38, 22, '#ffd23f'], ['press P to continue', 62, 12]], 130, 80);
  if (g.mode === 'hurt') panel([[CAUSES[g.cause] || 'Ouch!', 32, 13, '#ff8a80']], 140, 52);
  if (g.mode === 'clear') panel([['ROOM CLEAN!', 36, 24, '#7dff9b'], [`bonus ${g.bonus}`, 64, 14]], 120, 84);
  if (g.mode === 'over') {
    panel([
      ['GAME OVER', 40, 28, '#ff8a80'],
      [`score ${g.score}`, 74, 16],
      [`best ${g.high}   rooms reached ${g.level}`, 98, 12, '#9fb0c8'],
      ['ENTER to play again', 130, 13, '#ffd23f'],
    ], 90, 150);
  }
}
