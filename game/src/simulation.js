// simulation.js — the valley's clock and fate: advancing hours and seasons,
// growing wheat, firing the story events (a wanderer, the autumn storm, the
// coming of winter) and deciding whether the colony survives.

import { DAY_HOURS, HOUR_SECONDS, WINTER_START_DAY, SURVIVE_DAY, SETTLER_NAMES } from './config.js';
import { T, logLine, seasonOf } from './world.js';
import { updateSettler, aliveSettlers, createSettlers } from './colonists.js';

const FARM_GROW_HOURS = 26;   // hours from sowing to a ripe crop

export function createSimulation(seed = 1) {
  return { speed: 1, acc: 0 };
}

// Advances the whole world by dtGameHours.
export function stepSimulation(state, dt) {
  const prevDay = state.day;
  state.hour += dt;
  while (state.hour >= DAY_HOURS) {
    state.hour -= DAY_HOURS;
    state.day += 1;
  }
  if (state.day !== prevDay) onNewDay(state);

  // Wheat grows except in winter; a tended field (farmer nearby) grows faster.
  const winter = state.day >= WINTER_START_DAY;
  for (const b of state.buildings) {
    if (b.kind !== 'farm' || b.built < 1) continue;
    if (!winter && b.crop < 1) {
      const tended = state.settlers.some(
        (s) => !s.dead && Math.abs(s.x - b.x) < 3 && Math.abs(s.y - b.y) < 3 && (s.job === 'farmer' || s.job === 'any'),
      );
      b.crop = Math.min(1, b.crop + (dt / FARM_GROW_HOURS) * (tended ? 1.5 : 1));
    }
    if (b.crop >= 1 && !state.tasks.some((t) => t.kind === 'harvest' && t.building === b)) {
      state.tasks.push({ id: state.nextId++, kind: 'harvest', x: b.x, y: b.y, building: b, claimedBy: null });
    }
  }

  for (const s of state.settlers) updateSettler(state, s, dt);
  for (const f of state.floats) f.t += dt;
  state.floats = state.floats.filter((f) => f.t < 1.4);

  if (!state.over) {
    if (aliveSettlers(state).length === 0) {
      state.over = 'lost';
      logLine(state, 'The last fire has gone out in Pinehearth Valley.');
    } else if (state.day >= SURVIVE_DAY) {
      state.over = 'won';
      logLine(state, 'Spring returns. Pinehearth Valley survived the winter!');
    }
  }
}

function onNewDay(state) {
  const season = seasonOf(state.day);
  logLine(state, `— ${season.icon} Day ${state.day}, ${season.name} —`);
  fireEvent(state, `day-${state.day}`);
  if (state.day === 3) logLine(state, 'Tip: click pine trees to mark them for chopping, then build a Saw Workshop.');
  if (state.day === 12) logLine(state, 'The wheat is in. A Field Kitchen turns grain into meals that fill bellies twice as well.');
  if (state.day === 28) logLine(state, '⚠️ Frost on the grass. Winter arrives on Day 31 — stockpile meals now!');
  if (state.day === WINTER_START_DAY) logLine(state, '❄️ Winter is here. Farms sleep under snow; bellies empty faster.');
}

function fireEvent(state, key) {
  if (state.eventsFired.has(key)) return;
  if (key === 'day-8') {
    state.eventsFired.add(key);
    const food = state.stock.grain + state.stock.meals;
    const beds = state.buildings.filter((b) => b.kind === 'cabin' && b.built >= 1).length * 2;
    if (food >= 25 && beds > aliveSettlers(state).length) {
      const idx = state.settlers.length % SETTLER_NAMES.length;
      state.settlers.push({
        id: state.nextId++, name: SETTLER_NAMES[idx], color: '#7a4b2a',
        x: state.campfire.x + 0.5, y: state.campfire.y + 0.5,
        job: 'any', hunger: 70, energy: 80, morale: 70, health: 100, pace: 1,
        mode: 'idle', task: null, path: [], workT: 0, actT: 0, thinkT: 0, dead: false, bedBuilding: null,
      });
      logLine(state, `🚶 A wanderer, ${SETTLER_NAMES[idx]}, followed the smoke and joined the valley.`);
    } else {
      logLine(state, '🚶 A wanderer passed by the valley… but saw too little food and shelter, and walked on.');
    }
  }
  if (key === 'day-22') {
    state.eventsFired.add(key);
    let ruined = 0;
    for (const b of state.buildings) {
      if (b.kind === 'farm' && b.crop > 0.3 && ruined < 2) { b.crop = 0.05; ruined++; }
    }
    logLine(state, ruined
      ? `⛈️ An autumn storm flattened ${ruined} wheat crop${ruined > 1 ? 's' : ''}. Re-sow and carry on.`
      : '⛈️ An autumn storm rattled the cabins all night, but the crops held.');
  }
}

// Converts real elapsed seconds into game hours at the current speed and
// steps the world. Called every animation frame from main.js.
export function advance(state, sim, realSeconds) {
  if (sim.speed === 0 || state.over) return;
  sim.acc += (realSeconds / HOUR_SECONDS) * sim.speed;
  const step = 0.05; // game hours per sub-step: keeps walking smooth
  while (sim.acc >= step) {
    stepSimulation(state, step);
    sim.acc -= step;
  }
}

export { seasonOf };
