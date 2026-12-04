// Aurelia Drift — boot: canvas, animation loop, and staged screenshot states.
// ?shot=title|flight|survey|scan stages a real running state for screenshots:
// the game itself is playing (ship drifting, pulses expanding) in every one of them.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createGame, renderGame, startRun, updateGame } from './game.js';
import { addLogLine, createHud, showScreen } from './hud.js';
import { bindInput, createInput } from './input.js';
import { chartedCount } from './world.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const game = createGame();
const hud = createHud();
const input = bindInput(canvas, createInput());
window.__game = game; // for playtesting from the console

// Stage a screenshot state from ?shot=, using the game's own state and log.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && shot !== 'title') stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  updateGame(game, input, hud, dt);
  renderGame(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function stageShot(name) {
  startRun(game, hud);
  const r = game.resources;
  if (name === 'flight') {
    // Mid-flight off THREN's shoulder: the desert world fills the frame, engines lit.
    game.ship.x = 1400;
    game.ship.y = 900;
    game.ship.vx = 90;
    game.ship.vy = -40;
    game.ship.angle = -0.9;
    game.ship.thrusting = true;
    r.fuel = 72;
    r.credits = 86;
    r.ore = 6;
    r.data = 2;
    r.hull = 88;
    game.elapsed = 214;
    game.timeLeft = 506;
    chartPlanet('thren', 'Charted THREN — Desert world. Dune seas hide shallow ore veins.');
    chartPlanet('kael', 'Charted KAEL — Ice world. Fuel ice can be cut straight from the glaciers.');
    chartPlanet('sable', 'Charted SABLE — Ringed rock. Old mining claims, still rich in ore.');
    addLogLine(hud, game, 'Surveyed THREN — +3 ORE.', 'good');
    addLogLine(hud, game, 'Docked at WAYPOINT K-7: sold 4 ORE for 48 CR; refuelled +20 FUEL for 10 CR.', 'good');
    addLogLine(hud, game, 'Autopilot set — THREN.', 'info');
    game.ship.autopilot = { x: 1250, y: 700 };
  } else if (name === 'survey') {
    // Parked at THREN, survey ring half full, log full of finds.
    game.ship.x = 1250 + 64 + 52;
    game.ship.y = 700 + 30;
    game.ship.vx = 4;
    game.ship.vy = 0;
    game.ship.angle = Math.PI;
    r.fuel = 61;
    r.credits = 124;
    r.ore = 9;
    r.rareOre = 2;
    r.data = 3;
    game.elapsed = 342;
    game.timeLeft = 378;
    chartPlanet('thren', 'Charted THREN — Desert world. Dune seas hide shallow ore veins.');
    chartPlanet('kael', 'Charted KAEL — Ice world. Fuel ice can be cut straight from the glaciers.');
    chartPlanet('ostrum', 'Charted OSTRUM — Volcanic world. Rare metals pool in the lava flats.');
    chartPlanet('pell', 'Charted PELL — Ocean world. Bioluminescent tides — priceless survey data.');
    addLogLine(hud, game, 'Surveyed KAEL — +30 FUEL.', 'good');
    addLogLine(hud, game, 'Surveyed OSTRUM — +2 RARE ORE.', 'good');
    addLogLine(hud, game, 'Signal decoded — SIGNAL A-1: A repeating pulse from deep space. (+1 DATA)', 'good');
    addLogLine(hud, game, 'Docked at HELIOS GATE: sold 6 ORE for 72 CR; refuelled +25 FUEL for 13 CR.', 'good');
    const thren = game.world.planets.find((p) => p.id === 'thren');
    game.survey = { planet: thren, progress: 0.55 };
    game.stageSurvey = true; // freeze the ring mid-survey for the screenshot
  } else if (name === 'scan') {
    // A scan pulse blooming over SIGNAL B-2, deep in the Reach.
    game.ship.x = 2620;
    game.ship.y = 2180;
    game.ship.vx = 40;
    game.ship.vy = 20;
    game.ship.angle = 0.4;
    r.fuel = 48;
    r.credits = 210;
    r.ore = 4;
    r.rareOre = 4;
    r.data = 5;
    game.elapsed = 486;
    game.timeLeft = 234;
    chartPlanet('thren', 'Charted THREN — Desert world. Dune seas hide shallow ore veins.');
    chartPlanet('kael', 'Charted KAEL — Ice world. Fuel ice can be cut straight from the glaciers.');
    chartPlanet('ostrum', 'Charted OSTRUM — Volcanic world. Rare metals pool in the lava flats.');
    chartPlanet('pell', 'Charted PELL — Ocean world. Bioluminescent tides — priceless survey data.');
    chartPlanet('ivo', 'Charted IVO — Gas giant. Scoop fuel from the cloud tops — mind the storms.');
    chartPlanet('sable', 'Charted SABLE — Ringed rock. Old mining claims, still rich in ore.');
    chartPlanet('mire', 'Charted MIRE — Swamp world. Spore clouds carry strange, sellable data.');
    addLogLine(hud, game, 'Surveyed IVO — +40 FUEL, −6 HULL.', 'good');
    addLogLine(hud, game, 'Surveyed MIRE — +2 DATA.', 'good');
    addLogLine(hud, game, 'Signal decoded — SIGNAL B-2: A whisper in the static. (+1 DATA)', 'good');
    game.scanPulses.push({ x: 2750, y: 2300, age: 0.2, life: 3.2 });
    const sig = game.world.anomalies.find((a) => a.id === 'sig-b');
    sig.charted = true;
    game.charted = chartedCount(game.world);
  }
  game.score = game.resources.credits + game.charted * 25 + game.resources.data * 15
    + game.resources.ore * 4 + game.resources.rareOre * 10;
}

function chartPlanet(id, logText) {
  const p = game.world.planets.find((pl) => pl.id === id);
  if (p && !p.charted) {
    p.charted = true;
    game.charted = chartedCount(game.world);
    addLogLine(hud, game, logText, 'good');
  }
}

// Keep the title screen visible until the player launches.
if (!shot || shot === 'title') showScreen(hud, 'title');
