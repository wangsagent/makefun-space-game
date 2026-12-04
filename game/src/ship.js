// The survey ship Kestrel: thrust physics, drift, boost and mouse autopilot.
// Flying is Newtonian-lite: thrust accelerates, drag is light, so every burn is a commitment.

import { SHIP_TUNING, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** A fresh ship parked beside Helios Gate. */
export function createShip() {
  return {
    x: 700,
    y: 1300,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    thrusting: false,
    boosting: false,
    autopilot: null, // {x, y} target the ship steers itself toward, or null
    trail: [], // engine exhaust particles, newest last
  };
}

/** Steer the ship for one frame. Returns fuel burned this frame. */
export function updateShip(ship, input, dt) {
  const t = SHIP_TUNING;
  let burn = 0;
  ship.thrusting = false;
  ship.boosting = false;

  let ax = 0;
  let ay = 0;
  const boost = input.keys.has('shift');
  const accel = boost ? t.boostAccel : t.accel;

  if (input.keys.has('arrowup') || input.keys.has('w')) { ay -= accel; ship.thrusting = true; }
  if (input.keys.has('arrowdown') || input.keys.has('s')) { ay += accel; ship.thrusting = true; }
  if (input.keys.has('arrowleft') || input.keys.has('a')) { ax -= accel; ship.thrusting = true; }
  if (input.keys.has('arrowright') || input.keys.has('d')) { ax += accel; ship.thrusting = true; }

  // Mouse autopilot: the ship turns toward the clicked point and burns until it arrives.
  if (ship.autopilot && !ship.thrusting) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 46 && speed < 30) {
      ship.autopilot = null; // arrived: cut thrust and drift to a stop
    } else {
      const want = Math.min(1, dist / 260);
      ax += (dx / dist) * accel * want;
      ay += (dy / dist) * accel * want;
      ship.thrusting = true;
    }
  }

  if (ship.thrusting) {
    ship.boosting = boost;
    burn = (boost ? t.boostBurn : t.thrustBurn) * dt;
    // Face the thrust: the nose follows the burn direction.
    if (ax !== 0 || ay !== 0) ship.angle = Math.atan2(ay, ax) + Math.PI / 2;
  }

  // Light drag keeps drift readable without killing momentum.
  const dragFactor = Math.max(0, 1 - t.drag * dt);
  ship.vx = (ship.vx + ax * dt) * dragFactor;
  ship.vy = (ship.vy + ay * dt) * dragFactor;

  const cap = boost ? t.boostMaxSpeed : t.maxSpeed;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge: bounce off the Reach's border instead of leaving the map.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Exhaust particles trail the engine while thrusting.
  if (ship.thrusting) {
    const bx = ship.x - Math.sin(ship.angle) * 18;
    const by = ship.y + Math.cos(ship.angle) * 18;
    ship.trail.push({
      x: bx, y: by,
      vx: -ship.vx * 0.15 + (Math.random() - 0.5) * 30,
      vy: -ship.vy * 0.15 + (Math.random() - 0.5) * 30,
      life: 0.45,
      max: 0.45,
      boost,
    });
  }
  for (const p of ship.trail) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.trail = ship.trail.filter((p) => p.life > 0);
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);

  return burn;
}

/** Cancel autopilot the moment the pilot grabs the stick. */
export function cancelAutopilotOnManualInput(ship, input) {
  if (ship.autopilot && (input.keys.has('w') || input.keys.has('a') || input.keys.has('s') || input.keys.has('d')
    || input.keys.has('arrowup') || input.keys.has('arrowdown') || input.keys.has('arrowleft') || input.keys.has('arrowright'))) {
    ship.autopilot = null;
  }
}
