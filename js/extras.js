// Upgrades, achievements and effects. Game rules only, no DOM.

// between houses you pick one of three of these
export const UPGRADES = [
  { id: 'nozzle', name: 'Wide Nozzle', text: 'Suction reaches further', max: 3 },
  { id: 'bag', name: 'Bigger Bag', text: 'Holds 8 more', max: 3 },
  { id: 'motor', name: 'Turbo Motor', text: 'Rolls 8% faster', max: 3 },
  { id: 'vents', name: 'Cooling Vents', text: 'Suction heats slower', max: 2 },
  { id: 'springs', name: 'Spring Wheels', text: 'Jump a bit higher', max: 2 },
  { id: 'double', name: 'Air Puff', text: 'Jump again in mid-air', max: 1 },
  { id: 'grip', name: 'Rubber Treads', text: 'Gunk wears off twice as fast', max: 1 },
  { id: 'magnet', name: 'Static Charge', text: 'Nearby mess drifts to you', max: 1 },
  { id: 'filter', name: 'HEPA Filter', text: 'A shield in every house', max: 1 },
  { id: 'spare', name: 'Spare Vacuum', text: 'One extra life', max: 99 },
];

export function offerUpgrades(owned, random) {
  const pool = UPGRADES.filter((u) => (owned[u.id] || 0) < u.max);
  const offer = [];
  while (offer.length < 3 && pool.length) offer.push(pool.splice(Math.floor(random() * pool.length), 1)[0].id);
  return offer;
}

export const ACHIEVEMENTS = {
  tidy: 'Tidy Up: clean a house',
  spotless: 'Spotless: earn 3 stars',
  combo: 'On a Roll: x5 combo',
  hop: 'Close Call: jump a dog poop',
  bin: 'Bin There: empty a full bag',
  eater: 'Table Turned: eat a monster',
  boss: 'Hairball Handler: beat a boss',
  streak: 'Deep Clean: reach house 5',
  rich: 'Big Spender: score 10,000',
  daily: 'Daily Duster: finish a Daily Clean',
};

export function unlock(g, id) {
  if (g.achievements.includes(id)) return;
  g.achievements.push(id);
  g.popups.push({ text: `★ ${ACHIEVEMENTS[id]}`, x: g.W / 2, y: 52, life: 150 });
  g.events.push('life');
}

export function burst(g, x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = g.random() * Math.PI * 2, force = 0.5 + g.random() * 2;
    g.particles.push({ x, y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force - 1, life: 20 + Math.floor(g.random() * 20), color });
  }
  if (g.particles.length > 160) g.particles.splice(0, g.particles.length - 160);
}

export function updateParticles(g) {
  for (const p of g.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.life--;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  if (g.shake > 0) g.shake--;
}
