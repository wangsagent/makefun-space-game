// Aurelia Drift — the game itself: state machine, scanning, surveying, docking, win/lose.
// The charter: chart every world and signal, earn 300 credits, bring it home to Helios Gate.

import { FUEL_MAX, HULL_MAX, MISSION_SECONDS, PRICES, SHIP_TUNING, WIN_CREDITS } from './config.js';
import { buildWorld, chartedCount, nearestSite, totalSites } from './world.js';
import { cancelAutopilotOnManualInput, createShip, updateShip } from './ship.js';
import { addLogLine, createHud, formatTime, setPrompt, showScreen, showToast, statsLine, updateHud } from './hud.js';
import { alarmBuzz, collectChime, createSound, dockClunk, ensureAudio, scanPing, setThrustHum, toggleMute, winFanfare } from './audio.js';
import { cameraFor, renderScene } from './render.js';
import { consumeFrameInput, wasPressed } from './input.js';

/** A fresh game in its title state. */
export function createGame() {
  const world = buildWorld();
  return {
    phase: 'title', // title | playing | paused | won | lost
    world,
    ship: createShip(),
    resources: { fuel: FUEL_MAX, hull: HULL_MAX, credits: 40, ore: 0, rareOre: 0, data: 0 },
    fuelMax: FUEL_MAX,
    hullMax: HULL_MAX,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    score: 0,
    charted: 0,
    totalSites: totalSites(world),
    log: [],
    scanPulses: [],
    survey: null, // {planet, progress}
    objectiveText: 'Chart the Reach — scan every world and signal.',
    loseReason: '',
    sound: createSound(),
    dockCooldown: 0,
    asteroidCooldown: 0,
  };
}

/** Score: credits plus a bonus for every charted site and data unit. */
export function computeScore(game) {
  return game.resources.credits + game.charted * 25 + game.resources.data * 15 + game.resources.ore * 4 + game.resources.rareOre * 10;
}

/** One frame of the whole game: input, physics, rules, HUD. */
export function updateGame(game, input, hud, dt) {
  dt = Math.min(dt, 0.05);

  if (game.phase === 'title') {
    if (wasPressed(input, 'enter') || input.click) {
      ensureAudio(game.sound);
      startRun(game, hud);
    }
    consumeFrameInput(input);
    return;
  }

  if (game.phase === 'paused') {
    if (wasPressed(input, 'p') || wasPressed(input, 'escape')) resumeGame(game, hud);
    consumeFrameInput(input);
    return;
  }

  if (game.phase === 'won' || game.phase === 'lost') {
    if (wasPressed(input, 'r') || wasPressed(input, 'enter')) restartGame(game, hud);
    consumeFrameInput(input);
    return;
  }

  // ---- playing ----
  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.dockCooldown > 0) game.dockCooldown -= dt;
  if (game.asteroidCooldown > 0) game.asteroidCooldown -= dt;

  if (wasPressed(input, 'p') || wasPressed(input, 'escape')) {
    game.phase = 'paused';
    showScreen(hud, 'pause');
    consumeFrameInput(input);
    return;
  }
  if (wasPressed(input, 'm')) {
    const muted = toggleMute(game.sound);
    addLogLine(hud, game, muted ? 'Audio muted.' : 'Audio on.', 'info');
  }

  cancelAutopilotOnManualInput(game.ship, input);
  handleClick(game, input, hud);

  const burn = updateShip(game.ship, input, dt);
  game.resources.fuel = Math.max(0, game.resources.fuel - burn);
  setThrustHum(game.sound, game.ship.thrusting, game.ship.boosting);

  updateAsteroids(game, dt, hud);
  updateScanPulses(game, dt);
  handleScan(game, input, hud);
  handleSurvey(game, input, hud, dt);
  handleDocking(game, hud);
  updateObjective(game);
  game.score = computeScore(game);

  // ---- lose conditions ----
  if (game.resources.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 12) {
    endGame(game, hud, 'lost', 'STRANDED — the Kestrel drifted to a stop with empty tanks.');
  } else if (game.resources.hull <= 0) {
    endGame(game, hud, 'lost', 'HULL LOST — the Kestrel broke apart on the rocks.');
  } else if (game.timeLeft <= 0) {
    endGame(game, hud, 'lost', 'MISSION WINDOW CLOSED — the charter ship left without your maps.');
  }

  updateHud(hud, game);
  consumeFrameInput(input);
}

/** Begin a run from the title screen. */
export function startRun(game, hud) {
  game.phase = 'playing';
  showScreen(hud, null);
  addLogLine(hud, game, 'Kestrel launched from Helios Gate. The Reach is yours, cartographer.', 'info');
  addLogLine(hud, game, 'Chart every world and signal, earn 300 CR, bring it home.', 'info');
  addLogLine(hud, game, 'WASD thrust · SHIFT boost · E scan · hold SPACE to survey · click to fly.', 'info');
  updateHud(hud, game);
}

/** Back to the title with a fresh map. */
export function restartGame(game, hud) {
  const fresh = createGame();
  Object.assign(game, fresh);
  game.phase = 'title';
  hud.logList.innerHTML = '';
  hud.logCount.textContent = '0';
  showScreen(hud, 'title');
}

function resumeGame(game, hud) {
  game.phase = 'playing';
  showScreen(hud, null);
}

/** A click either scans a site in range or sets an autopilot destination. */
function handleClick(game, input, hud) {
  if (!input.click) return;
  const cam = cameraFor(game.ship);
  const wx = input.click.x + cam.x;
  const wy = input.click.y + cam.y;
  const site = nearestSite(game.world, wx, wy);
  if (site && site.dist < 70) {
    // Clicked on a site: scan it if close enough, otherwise fly to it.
    const shipDist = Math.hypot(site.site.x - game.ship.x, site.site.y - game.ship.y);
    if (shipDist <= SHIP_TUNING.scanRange) scanSite(game, hud, site);
    else {
      game.ship.autopilot = { x: site.site.x, y: site.site.y };
      addLogLine(hud, game, `Autopilot set — ${site.site.name}.`, 'info');
    }
    return;
  }
  game.ship.autopilot = { x: wx, y: wy };
}

function updateAsteroids(game, dt, hud) {
  for (const a of game.world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 60 || a.x > 3540) a.vx *= -1;
    if (a.y < 60 || a.y > 2540) a.vy *= -1;
  }
  if (game.asteroidCooldown > 0) return;
  const ship = game.ship;
  for (const a of game.world.asteroids) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.radius + SHIP_TUNING.radius) {
      game.resources.hull = Math.max(0, game.resources.hull - 12);
      game.asteroidCooldown = 1.2;
      // Bounce the ship away from the rock.
      const nx = (ship.x - a.x) / d;
      const ny = (ship.y - a.y) / d;
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      ship.x = a.x + nx * (a.radius + SHIP_TUNING.radius + 2);
      ship.y = a.y + ny * (a.radius + SHIP_TUNING.radius + 2);
      alarmBuzz(game.sound);
      addLogLine(hud, game, `Asteroid strike! Hull ${Math.ceil(game.resources.hull)}%.`, 'bad');
      showToast(hud, '⚠ ASTEROID STRIKE — HULL -12');
      break;
    }
  }
}

function updateScanPulses(game, dt) {
  for (const p of game.scanPulses) p.age += dt;
  game.scanPulses = game.scanPulses.filter((p) => p.age < p.life);
}

/** E scans the nearest site in range; the scan answers with what the site holds. */
function handleScan(game, input, hud) {
  if (!wasPressed(input, 'e')) return;
  const site = nearestSite(game.world, game.ship.x, game.ship.y);
  if (!site || site.dist > SHIP_TUNING.scanRange) {
    addLogLine(hud, game, 'Scan found nothing in range. Fly closer to a world or a signal.', 'info');
    return;
  }
  scanSite(game, hud, site);
}

function scanSite(game, hud, site) {
  const target = site.site;
  game.scanPulses.push({ x: target.x, y: target.y, age: 0, life: 1.6 });
  scanPing(game.sound);
  if (site.kind === 'planet') {
    if (!target.charted) {
      target.charted = true;
      game.charted = chartedCount(game.world);
      addLogLine(hud, game, `Charted ${target.name} — ${target.blurb}`, 'good');
      showToast(hud, `✦ CHARTED ${target.name} (${game.charted}/${game.totalSites})`);
    } else {
      addLogLine(hud, game, `${target.name}: ${target.blurb}`, 'info');
    }
  } else {
    if (!target.charted) {
      target.charted = true;
      game.charted = chartedCount(game.world);
      game.resources.data += 1;
      addLogLine(hud, game, `Signal decoded — ${target.name}: ${target.blurb} (+1 DATA)`, 'good');
      showToast(hud, `✦ SIGNAL DECODED ${target.name} (+1 DATA)`);
    } else {
      addLogLine(hud, game, `${target.name}: already decoded.`, 'info');
    }
  }
  game.score = computeScore(game);
}

/** Hold SPACE near a slow planet to survey it and take its resource. */
function handleSurvey(game, input, hud, dt) {
  // A staged screenshot state keeps its survey ring frozen mid-progress.
  if (game.stageSurvey && game.survey) {
    setPrompt(hud, `Surveying ${game.survey.planet.name}… ${Math.round(game.survey.progress * 100)}% — keep holding SPACE.`);
    return;
  }
  const ship = game.ship;
  let near = null;
  let nearD = Infinity;
  for (const p of game.world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (d < SHIP_TUNING.surveyRange && d < nearD) { nearD = d; near = p; }
  }

  const speed = Math.hypot(ship.vx, ship.vy);
  if (near && !near.surveyed) {
    if (speed > SHIP_TUNING.surveySpeed) {
      setPrompt(hud, `Too fast to survey ${near.name} — slow below ${SHIP_TUNING.surveySpeed} u/s.`);
      game.survey = null;
      return;
    }
    if (input.keys.has(' ')) {
      if (!game.survey || game.survey.planet !== near) game.survey = { planet: near, progress: 0 };
      game.survey.progress += dt / SHIP_TUNING.surveySeconds;
      setPrompt(hud, `Surveying ${near.name}… ${Math.round(game.survey.progress * 100)}% — keep holding SPACE.`);
      if (game.survey.progress >= 1) completeSurvey(game, hud, near);
      return;
    }
    setPrompt(hud, `Hold SPACE to survey ${near.name} — ${surveyYieldText(near)}.`);
    game.survey = null;
    return;
  }
  if (near && near.surveyed) setPrompt(hud, `${near.name} already surveyed. Chart the next world.`);
  else setPrompt(hud, '');
  game.survey = null;
}

function surveyYieldText(p) {
  switch (p.kind) {
    case 'ore': return 'yields +3 ORE';
    case 'rare': return 'yields +2 RARE ORE';
    case 'ice': return 'yields +30 FUEL';
    case 'bio': return 'yields +2 DATA';
    case 'gas': return 'scoop +40 FUEL, costs 6 HULL';
    case 'derelict': return 'one big find: +40 CR, +1 DATA';
    default: return '';
  }
}

function completeSurvey(game, hud, planet) {
  planet.surveyed = true;
  game.survey = null;
  collectChime(game.sound);
  const r = game.resources;
  let text = '';
  switch (planet.kind) {
    case 'ore': r.ore += 3; text = `+3 ORE`; break;
    case 'rare': r.rareOre += 2; text = `+2 RARE ORE`; break;
    case 'ice': r.fuel = Math.min(game.fuelMax, r.fuel + 30); text = `+30 FUEL`; break;
    case 'bio': r.data += 2; text = `+2 DATA`; break;
    case 'gas':
      r.fuel = Math.min(game.fuelMax, r.fuel + 40);
      r.hull = Math.max(0, r.hull - 6);
      text = `+40 FUEL, −6 HULL`;
      break;
    case 'derelict': r.credits += 40; r.data += 1; text = `+40 CR, +1 DATA`; break;
    default: text = '';
  }
  addLogLine(hud, game, `Surveyed ${planet.name} — ${text}.`, 'good');
  showToast(hud, `◆ ${planet.name} SURVEYED — ${text}`);
  game.score = computeScore(game);
}

/** Docking at a station sells cargo, refuels, and can end the charter at home. */
function handleDocking(game, hud) {
  if (game.dockCooldown > 0) return;
  const ship = game.ship;
  for (const s of game.world.stations) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < s.radius + 40 && Math.hypot(ship.vx, ship.vy) < 90) {
      dockAtStation(game, hud, s);
      game.dockCooldown = 2;
      break;
    }
  }
}

function dockAtStation(game, hud, station) {
  const r = game.resources;
  dockClunk(game.sound);
  const lines = [];
  if (r.ore > 0) { const cr = r.ore * PRICES.ore; r.credits += cr; lines.push(`sold ${r.ore} ORE for ${cr} CR`); r.ore = 0; }
  if (r.rareOre > 0) { const cr = r.rareOre * PRICES.rareOre; r.credits += cr; lines.push(`sold ${r.rareOre} RARE ORE for ${cr} CR`); r.rareOre = 0; }
  if (r.data > 0) { const cr = r.data * PRICES.data; r.credits += cr; lines.push(`sold ${r.data} DATA for ${cr} CR`); r.data = 0; }
  const fuelNeed = game.fuelMax - r.fuel;
  if (fuelNeed > 0.5) {
    const afford = Math.min(fuelNeed, Math.floor(r.credits / PRICES.fuel));
    if (afford > 0) {
      const cost = Math.round(afford * PRICES.fuel);
      r.credits -= cost;
      r.fuel += afford;
      lines.push(`refuelled +${afford} FUEL for ${cost} CR`);
    }
  }
  if (lines.length === 0) lines.push('nothing to trade — tanks already full');
  addLogLine(hud, game, `Docked at ${station.name}: ${lines.join('; ')}.`, 'good');
  showToast(hud, `⬢ DOCKED — ${station.name.toUpperCase()}`);

  // The charter ends at home, once the map is full and the purse is full.
  if (station.home && game.charted >= game.totalSites && r.credits >= WIN_CREDITS) {
    endGame(game, hud, 'won', '');
  } else if (station.home && game.charted >= game.totalSites) {
    addLogLine(hud, game, `Charter mapped! ${WIN_CREDITS - r.credits} CR short of the ${WIN_CREDITS} CR purse — sell more cargo.`, 'info');
  }
}

/** The current objective line, so the player always knows the next decision. */
function updateObjective(game) {
  if (game.charted >= game.totalSites && game.resources.credits >= WIN_CREDITS) {
    game.objectiveText = 'Charter complete — return to HELIOS GATE and dock!';
  } else if (game.charted >= game.totalSites) {
    game.objectiveText = `Map complete — earn ${WIN_CREDITS - game.resources.credits} more CR, then dock at HELIOS GATE.`;
  } else {
    game.objectiveText = `Chart the Reach: ${game.charted}/${game.totalSites} sites · ${WIN_CREDITS} CR purse.`;
  }
}

function endGame(game, hud, phase, reason) {
  game.phase = phase;
  game.score = computeScore(game);
  setThrustHum(game.sound, false, false);
  if (phase === 'won') {
    winFanfare(game.sound);
    addLogLine(hud, game, `CHARTER COMPLETE — the Reach is mapped and the purse is full. Final score ${game.score}.`, 'good');
    hud.winStats.textContent = statsLine(game);
    showScreen(hud, 'win');
  } else {
    alarmBuzz(game.sound);
    game.loseReason = reason;
    hud.loseTitle.textContent = reason.split('—')[0].trim();
    addLogLine(hud, game, `${reason} Final score ${game.score}.`, 'bad');
    hud.loseStats.textContent = statsLine(game);
    showScreen(hud, 'lose');
  }
}

/** Render the current frame (called every animation frame, even on the title screen). */
export function renderGame(ctx, game, time) {
  renderScene(ctx, game, time);
}

/** Human-readable mission clock. */
export function missionClock(game) {
  return formatTime(Math.max(0, game.timeLeft));
}
