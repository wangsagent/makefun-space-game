// Canvas rendering: the Reach itself — nebulae, planets, stations, the Kestrel, and the minimap.
// Everything on screen is drawn from the world state each frame; there are no image assets.

import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** Camera follows the ship, clamped so it never shows outside the map. */
export function cameraFor(ship) {
  const x = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, ship.x - VIEW_WIDTH / 2));
  const y = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, ship.y - VIEW_HEIGHT / 2));
  return { x, y };
}

/** Draw the whole scene for the current game state. */
export function renderScene(ctx, game, time) {
  const { world, ship } = game;
  const cam = cameraFor(ship);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  drawBackdrop(ctx, world, cam, time);
  drawAnomalies(ctx, world, cam, time);
  drawStations(ctx, world, cam, time);
  drawPlanets(ctx, world, cam, time);
  drawAsteroids(ctx, world, cam, time);
  drawScanPulses(ctx, game, cam);
  drawAutopilot(ctx, game, cam);
  drawShip(ctx, ship, cam);
  drawSurveyRing(ctx, game, cam);
  drawOffscreenMarkers(ctx, game, cam);
  drawMinimap(ctx, game);
  drawWorldBorder(ctx, cam);
  ctx.restore();
}

function drawBackdrop(ctx, world, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a1026');
  grad.addColorStop(1, '#0d0a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Soft nebula blobs, parallaxed slowly.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x * 0.35;
    const sy = n.y - cam.y * 0.35;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.color}, 0.20)`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }

  // Parallax starfield, twinkling.
  for (const s of world.stars) {
    const sx = (s.x - cam.x * s.layer + WORLD_WIDTH) % WORLD_WIDTH;
    const sy = (s.y - cam.y * s.layer + WORLD_HEIGHT) % WORLD_HEIGHT;
    if (sx < -4 || sx > VIEW_WIDTH + 4 || sy < -4 || sy > VIEW_HEIGHT + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanets(ctx, world, cam, time) {
  for (const p of world.planets) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -p.radius - 160 || sx > VIEW_WIDTH + p.radius + 160 || sy < -p.radius - 160 || sy > VIEW_HEIGHT + p.radius + 160) continue;

    // Atmosphere glow.
    const glow = ctx.createRadialGradient(sx, sy, p.radius * 0.8, sx, sy, p.radius * 1.45);
    glow.addColorStop(0, hexA(p.accent, 0.16));
    glow.addColorStop(1, hexA(p.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Rings for the ringed worlds, drawn behind and in front for depth.
    if (p.ring) drawRing(ctx, sx, sy, p.radius, -0.22);

    // The sphere: lit from the top-left.
    const body = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.4, p.radius * 0.1, sx, sy, p.radius);
    body.addColorStop(0, p.accent);
    body.addColorStop(0.45, p.base);
    body.addColorStop(1, p.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // Craters and surface marks.
    ctx.fillStyle = hexA(p.dark, 0.5);
    for (const c of p.craters) {
      const cx = sx + Math.cos(c.angle) * c.dist * p.radius;
      const cy = sy + Math.sin(c.angle) * c.dist * p.radius;
      ctx.beginPath();
      ctx.arc(cx, cy, c.r * p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (p.ring) drawRing(ctx, sx, sy, p.radius, 0.22);

    // Charted badge: a small gold tick once the world is on the map.
    if (p.charted) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✓', sx + p.radius * 0.75, sy - p.radius * 0.75);
    }

    drawSiteLabel(ctx, sx, sy + p.radius + 20, p.name, p.charted, p.surveyed);
  }
}

function drawRing(ctx, sx, sy, radius, tilt) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(tilt);
  ctx.strokeStyle = 'rgba(220, 210, 190, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.55, radius * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 210, 190, 0.28)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.8, radius * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSiteLabel(ctx, x, y, name, charted, surveyed) {
  // A label whose anchor is off-screen would bleed half a word in from the edge; skip it.
  if (x < 0 || x > VIEW_WIDTH || y < 0 || y > VIEW_HEIGHT) return;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(name).width + 16;
  ctx.fillStyle = charted ? 'rgba(20, 40, 26, 0.85)' : 'rgba(8, 14, 30, 0.85)';
  ctx.strokeStyle = charted ? '#7fd8a0' : '#5a7ba8';
  ctx.lineWidth = 1;
  roundRect(ctx, x - w / 2, y - 10, w, 19, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = charted ? '#b8f0c8' : '#cfe0ff';
  ctx.fillText(name + (surveyed ? ' ★' : ''), x, y + 4);
}

function drawStations(ctx, world, cam, time) {
  for (const s of world.stations) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -140 || sx > VIEW_WIDTH + 140 || sy < -140 || sy > VIEW_HEIGHT + 140) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.25 + s.spin);
    ctx.strokeStyle = s.home ? '#ffd76a' : '#8ad8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1a2438';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = s.home ? '#ffd76a' : '#8ad8ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -s.radius);
      ctx.lineTo(0, -s.radius - 12);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    drawSiteLabel(ctx, sx, sy + s.radius + 26, s.name, true, false);
  }
}

function drawAnomalies(ctx, world, cam, time) {
  for (const a of world.anomalies) {
    const sx = a.x - cam.x;
    const sy = a.y - cam.y;
    if (sx < -90 || sx > VIEW_WIDTH + 90 || sy < -90 || sy > VIEW_HEIGHT + 90) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + a.phase);
    const r = 16 + pulse * 7;
    ctx.strokeStyle = a.charted ? 'rgba(150, 220, 255, 0.5)' : `rgba(190, 140, 255, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.6 + a.phase);
    ctx.fillStyle = a.charted ? '#9adcff' : '#c9a0ff';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawSiteLabel(ctx, sx, sy + r + 26, a.name, a.charted, false);
  }
}

function drawAsteroids(ctx, world, cam, time) {
  ctx.fillStyle = '#8d8578';
  ctx.strokeStyle = '#5a5348';
  ctx.lineWidth = 1.5;
  for (const a of world.asteroids) {
    const sx = a.x - cam.x;
    const sy = a.y - cam.y;
    if (sx < -60 || sx > VIEW_WIDTH + 60 || sy < -60 || sy > VIEW_HEIGHT + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot + time * a.spin);
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const rr = a.radius * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawScanPulses(ctx, game, cam) {
  for (const pulse of game.scanPulses) {
    const age = pulse.age / pulse.life;
    const r = 30 + age * 520;
    ctx.strokeStyle = `rgba(140, 220, 255, ${0.85 * (1 - age)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAutopilot(ctx, game, cam) {
  const ship = game.ship;
  if (!ship.autopilot) return;
  const tx = ship.autopilot.x - cam.x;
  const ty = ship.autopilot.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.6)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - 15, ty);
  ctx.lineTo(tx + 15, ty);
  ctx.moveTo(tx, ty - 15);
  ctx.lineTo(tx, ty + 15);
  ctx.stroke();
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;

  // Exhaust trail.
  for (const p of ship.trail) {
    const a = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.boost ? `rgba(255, 170, 80, ${a * 0.9})` : `rgba(120, 200, 255, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, 2 + a * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = ship.boosting ? '#ff9a3c' : '#7cc8ff';
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(0, 14 + flick);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long-nosed survey ship silhouette.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#8a97ad';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, -8, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-11, 6, 5, 7);
  ctx.fillRect(6, 6, 5, 7);
  ctx.restore();

  // Soft selection ring so the ship reads at a glance.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSurveyRing(ctx, game, cam) {
  if (!game.survey || game.survey.progress <= 0) return;
  const sx = game.survey.planet.x - cam.x;
  const sy = game.survey.planet.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, game.survey.planet.radius + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, game.survey.planet.radius + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.survey.progress);
  ctx.stroke();
}

function drawOffscreenMarkers(ctx, game, cam) {
  // Arrows at the screen edge point at the nearest uncharted site, so the map always answers "where next?".
  const ship = game.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of game.world.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, name: p.name }; }
  }
  for (const a of game.world.anomalies) {
    if (a.charted) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestD) { bestD = d; best = { x: a.x, y: a.y, name: a.name }; }
  }
  if (!best) return;
  const sx = best.x - cam.x;
  const sy = best.y - cam.y;
  if (sx > 0 && sx < VIEW_WIDTH && sy > 0 && sy < VIEW_HEIGHT) return;
  const cx = Math.max(30, Math.min(VIEW_WIDTH - 30, sx));
  let cy = Math.max(30, Math.min(VIEW_HEIGHT - 30, sy));
  // Keep the marker clear of the DOM log panel (top-left corner).
  const clampedX = cy < 400 ? Math.max(cx, 360) : cx;
  const ang = Math.atan2(sy - cy, sx - clampedX);
  ctx.save();
  ctx.translate(clampedX, cy);
  ctx.rotate(ang);
  ctx.fillStyle = '#c9a0ff';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8c8ff';
  const labelX = Math.max(60, Math.min(VIEW_WIDTH - 60, clampedX));
  ctx.fillText(`${best.name} ${Math.round(bestD)}u`, labelX, cy + 24);
}

function drawMinimap(ctx, game) {
  const w = 190;
  const h = 138;
  const x0 = VIEW_WIDTH - w - 14;
  const y0 = VIEW_HEIGHT - h - 14;
  const sx = w / WORLD_WIDTH;
  const sy = h / WORLD_HEIGHT;
  ctx.fillStyle = 'rgba(6, 12, 26, 0.85)';
  ctx.strokeStyle = 'rgba(120, 160, 220, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, x0, y0, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9ab8e0';
  ctx.fillText('STAR MAP', x0 + 8, y0 + 14);
  for (const p of game.world.planets) {
    ctx.fillStyle = p.charted ? '#7fd8a0' : p.base;
    ctx.beginPath();
    ctx.arc(x0 + p.x * sx, y0 + p.y * sy, p.surveyed ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of game.world.stations) {
    ctx.fillStyle = s.home ? '#ffd76a' : '#8ad8ff';
    ctx.fillRect(x0 + s.x * sx - 3, y0 + s.y * sy - 3, 6, 6);
  }
  for (const a of game.world.anomalies) {
    ctx.fillStyle = a.charted ? '#9adcff' : '#c9a0ff';
    ctx.beginPath();
    ctx.arc(x0 + a.x * sx, y0 + a.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Camera viewport rectangle.
  const cam = cameraFor(game.ship);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.strokeRect(x0 + cam.x * sx, y0 + cam.y * sy, VIEW_WIDTH * sx, VIEW_HEIGHT * sy);
  // The ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + game.ship.x * sx, y0 + game.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorldBorder(ctx, cam) {
  ctx.strokeStyle = 'rgba(255, 120, 90, 0.5)';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.strokeRect(-cam.x, -cam.y, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.setLineDash([]);
}

/** '#rrggbb' with an alpha channel. */
function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
