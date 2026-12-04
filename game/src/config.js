// Aurelia Drift — tuning constants and the star map's fixed layout.
// Every number here is a design decision: fuel burn, prices, ranges, win bar.

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2600;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const MISSION_SECONDS = 720; // 12:00 on the mission clock
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const WIN_CREDITS = 300;
export const SEED = 20261204;

export const PRICES = {
  ore: 12, // credits per unit of common ore
  rareOre: 30, // credits per unit of rare ore
  data: 20, // credits per survey data unit
  fuel: 0.5, // credits per unit of fuel bought at a station
};

export const SHIP_TUNING = {
  accel: 150, // px/s^2 on main thrust
  boostAccel: 310, // px/s^2 while boosting
  maxSpeed: 265,
  boostMaxSpeed: 390,
  drag: 0.12, // gentle velocity decay per second, so drift is visible but controllable
  thrustBurn: 1.15, // fuel per second on main thrust
  boostBurn: 3.4, // fuel per second while boosting
  radius: 14,
  surveyRange: 118, // max distance from a planet centre to survey it
  surveySpeed: 70, // must be slower than this to survey
  surveySeconds: 1.4, // hold SPACE this long to complete a survey
  scanRange: 520, // max distance to scan a site
};

export const SCAN = {
  pulseSpeed: 340, // px/s the scan ring expands
  pulseLife: 1.6, // seconds a scan ring stays visible
};

// Planets of the Aurelia Reach. kind decides what a survey yields:
// ore -> common ore, rare -> rare ore, ice -> fuel, bio -> data, derelict -> one big find,
// gas -> fuel scoop that costs hull (turbulence).
export const PLANETS = [
  { id: 'thren', name: 'THREN', kind: 'ore', x: 1250, y: 700, radius: 64, base: '#c98a4b', dark: '#7a4a22', accent: '#e8b06a', ring: false, blurb: 'Desert world. Dune seas hide shallow ore veins.' },
  { id: 'kael', name: 'KAEL', kind: 'ice', x: 2100, y: 500, radius: 58, base: '#bcd9e8', dark: '#5d8296', accent: '#eaf6ff', ring: false, blurb: 'Ice world. Fuel ice can be cut straight from the glaciers.' },
  { id: 'ostrum', name: 'OSTRUM', kind: 'rare', x: 2900, y: 900, radius: 70, base: '#d95f3c', dark: '#6e2413', accent: '#ffb347', ring: false, blurb: 'Volcanic world. Rare metals pool in the lava flats.' },
  { id: 'pell', name: 'PELL', kind: 'bio', x: 900, y: 1900, radius: 66, base: '#3f8f7a', dark: '#1d4a3c', accent: '#7fd8b0', ring: false, blurb: 'Ocean world. Bioluminescent tides — priceless survey data.' },
  { id: 'ivo', name: 'IVO', kind: 'gas', x: 1800, y: 2100, radius: 112, base: '#d9a05f', dark: '#8a5a28', accent: '#f2d18a', ring: true, blurb: 'Gas giant. Scoop fuel from the cloud tops — mind the storms.' },
  { id: 'sable', name: 'SABLE', kind: 'ore', x: 2600, y: 1700, radius: 52, base: '#8a7f8d', dark: '#4a424e', accent: '#c9b8cc', ring: true, blurb: 'Ringed rock. Old mining claims, still rich in ore.' },
  { id: 'mire', name: 'MIRE', kind: 'bio', x: 3100, y: 2000, radius: 60, base: '#6d8a3f', dark: '#374d1d', accent: '#b8d97a', ring: false, blurb: 'Swamp world. Spore clouds carry strange, sellable data.' },
  { id: 'corvan', name: 'CORVAN', kind: 'derelict', x: 1500, y: 1500, radius: 56, base: '#6a6a72', dark: '#33333a', accent: '#a8b8c8', ring: false, blurb: 'Dead world. A derelict surveyor lies in the dust — one big find.' },
  { id: 'ashen', name: 'ASHEN', kind: 'rare', x: 3300, y: 1300, radius: 62, base: '#9a8a7a', dark: '#4d4034', accent: '#e0c9a8', ring: false, blurb: 'Scorched world. Rare ore glints in the ash fields.' },
];

export const STATIONS = [
  { id: 'helios', name: 'HELIOS GATE', x: 600, y: 1300, radius: 46, home: true, blurb: 'Home station. Sell cargo, refuel, end the charter here.' },
  { id: 'waypoint', name: 'WAYPOINT K-7', x: 2400, y: 1200, radius: 40, home: false, blurb: 'Fuel depot. Refuel and sell cargo far from home.' },
];

export const ANOMALIES = [
  { id: 'sig-a', name: 'SIGNAL A-1', x: 700, y: 560, blurb: 'A repeating pulse from deep space. Decodes to star charts.' },
  { id: 'sig-b', name: 'SIGNAL B-2', x: 2750, y: 2300, blurb: 'A whisper in the static. Old, patient, valuable.' },
  { id: 'sig-c', name: 'SIGNAL C-3', x: 3400, y: 620, blurb: 'A beacon with no sender. The data alone pays well.' },
];

export const ASTEROID_COUNT = 26;
export const STAR_COUNT = 260;
