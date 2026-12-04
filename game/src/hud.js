// HUD: the top bar (fuel, cargo, hull, clock), the discovery log, prompts and the title/win/lose screens.
// The DOM carries the numbers; the canvas carries the world.

/** Cache the HUD's elements once. */
export function createHud() {
  const $ = (id) => document.getElementById(id);
  return {
    fuelFill: $('fuel-fill'),
    fuelText: $('fuel-text'),
    credits: $('hud-credits'),
    ore: $('hud-ore'),
    rareOre: $('hud-rare'),
    data: $('hud-data'),
    hullFill: $('hull-fill'),
    hullText: $('hull-text'),
    clock: $('hud-clock'),
    charted: $('hud-charted'),
    score: $('hud-score'),
    objective: $('hud-objective'),
    logList: $('log-list'),
    prompt: $('prompt'),
    toast: $('toast'),
    titleScreen: $('title-screen'),
    winScreen: $('win-screen'),
    loseScreen: $('lose-screen'),
    pauseScreen: $('pause-screen'),
    winStats: $('win-stats'),
    loseStats: $('lose-stats'),
    loseTitle: $('lose-title'),
    logCount: $('log-count'),
  };
}

/** Refresh every HUD number from the game state. Call each frame; cheap DOM writes only. */
export function updateHud(hud, game) {
  const r = game.resources;
  const fuelPct = Math.max(0, Math.round((r.fuel / game.fuelMax) * 100));
  hud.fuelFill.style.width = `${fuelPct}%`;
  hud.fuelFill.className = 'bar-fill' + (fuelPct < 25 ? ' low' : fuelPct < 50 ? ' mid' : '');
  hud.fuelText.textContent = `${Math.ceil(r.fuel)} / ${game.fuelMax}`;
  hud.credits.textContent = `${r.credits} CR`;
  hud.ore.textContent = `${r.ore}`;
  hud.rareOre.textContent = `${r.rareOre}`;
  hud.data.textContent = `${r.data}`;
  const hullPct = Math.max(0, Math.round((r.hull / game.hullMax) * 100));
  hud.hullFill.style.width = `${hullPct}%`;
  hud.hullFill.className = 'bar-fill hull' + (hullPct < 30 ? ' low' : '');
  hud.hullText.textContent = `${Math.ceil(r.hull)}%`;
  const t = Math.max(0, Math.ceil(game.timeLeft));
  hud.clock.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  hud.clock.classList.toggle('urgent', t <= 60);
  hud.charted.textContent = `${game.charted} / ${game.totalSites}`;
  hud.score.textContent = `${game.score}`;
  hud.objective.textContent = game.objectiveText;
}

/** Append a line to the discovery log panel. */
export function addLogLine(hud, game, text, kind = 'info') {
  const entry = { time: game.elapsed, text, kind };
  game.log.push(entry);
  if (game.log.length > 48) game.log.shift();
  const li = document.createElement('li');
  li.className = `log-${kind}`;
  const mm = String(Math.floor(entry.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(entry.time % 60)).padStart(2, '0');
  li.textContent = `[${mm}:${ss}] ${text}`;
  hud.logList.appendChild(li);
  while (hud.logList.children.length > 10) hud.logList.removeChild(hud.logList.firstChild);
  hud.logList.scrollTop = hud.logList.scrollHeight;
  hud.logCount.textContent = `${game.log.length}`;
}

/** The centre prompt line ("Hold SPACE to survey THREN"). */
export function setPrompt(hud, text) {
  if (hud.prompt.textContent !== text) hud.prompt.textContent = text;
}

/** A short toast under the top bar, e.g. "+3 ORE — THREN SURVEYED". */
let toastTimer = null;
export function showToast(hud, text) {
  hud.toast.textContent = text;
  hud.toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 2600);
}

/** Show exactly one overlay screen; null hides them all. */
export function showScreen(hud, name) {
  const screens = { title: hud.titleScreen, win: hud.winScreen, lose: hud.loseScreen, pause: hud.pauseScreen };
  for (const [key, el] of Object.entries(screens)) {
    el.classList.toggle('hidden', key !== name);
  }
}

export function statsLine(game) {
  return `Score ${game.score}  ·  Credits ${game.resources.credits}  ·  Sites charted ${game.charted}/${game.totalSites}  ·  Ore ${game.resources.ore}  ·  Rare ore ${game.resources.rareOre}  ·  Data ${game.resources.data}  ·  Time ${formatTime(game.elapsed)}`;
}

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
