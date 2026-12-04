// Seeded world generation: the Aurelia Reach star map.
// One deterministic layout so every playthrough (and every screenshot) shares the same map.

import { ANOMALIES, ASTEROID_COUNT, PLANETS, SEED, STAR_COUNT, STATIONS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** mulberry32: a tiny deterministic PRNG, seeded so the map never changes. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build the whole map: planets, stations, anomalies, asteroids and background stars. */
export function buildWorld() {
  const rand = mulberry32(SEED);

  const planets = PLANETS.map((p) => ({
    ...p,
    charted: false,
    surveyed: false,
    craters: Array.from({ length: 7 }, () => ({
      angle: rand() * Math.PI * 2,
      dist: rand() * 0.62,
      r: 0.08 + rand() * 0.14,
    })),
  }));

  const stations = STATIONS.map((s) => ({ ...s, spin: rand() * Math.PI * 2 }));
  const anomalies = ANOMALIES.map((a) => ({ ...a, charted: false, phase: rand() * Math.PI * 2 }));

  // Asteroids drift in a loose belt; keep clear of planets and stations so no spawn traps the ship.
  const asteroids = [];
  let guard = 0;
  while (asteroids.length < ASTEROID_COUNT && guard < 800) {
    guard++;
    const x = 900 + rand() * (WORLD_WIDTH - 1800);
    const y = 800 + rand() * (WORLD_HEIGHT - 1600);
    const clear = [...planets, ...stations].every((b) => Math.hypot(b.x - x, b.y - y) > b.radius + 190);
    if (!clear) continue;
    asteroids.push({
      x, y,
      radius: 12 + rand() * 22,
      vx: (rand() - 0.5) * 14,
      vy: (rand() - 0.5) * 14,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.5,
      verts: Array.from({ length: 8 }, (_, i) => 0.72 + rand() * 0.45),
    });
  }

  // Three parallax star layers, plus a few soft nebula blobs baked into the backdrop.
  const stars = Array.from({ length: STAR_COUNT }, () => ({
    x: rand() * WORLD_WIDTH,
    y: rand() * WORLD_HEIGHT,
    layer: rand() < 0.55 ? 0.25 : rand() < 0.8 ? 0.5 : 1,
    size: 0.6 + rand() * 1.7,
    twinkle: rand() * Math.PI * 2,
  }));
  const nebulae = [
    { x: 900, y: 600, r: 520, color: '56, 89, 160' },
    { x: 2800, y: 1900, r: 640, color: '110, 60, 130' },
    { x: 1900, y: 1100, r: 420, color: '30, 110, 105' },
    { x: 3200, y: 600, r: 380, color: '150, 70, 60' },
  ];

  return { planets, stations, anomalies, asteroids, stars, nebulae };
}

/** Total chartable sites: every planet plus every anomaly signal. */
export function totalSites(world) {
  return world.planets.length + world.anomalies.length;
}

/** How many sites have been charted so far. */
export function chartedCount(world) {
  return world.planets.filter((p) => p.charted).length + world.anomalies.filter((a) => a.charted).length;
}

/** The nearest chartable site to a point, with its distance. */
export function nearestSite(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'planet', site: p, dist: d }; }
  }
  for (const a of world.anomalies) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'anomaly', site: a, dist: d }; }
  }
  return best;
}
