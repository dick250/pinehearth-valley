// shots.js — staged scenes for the entry's screenshots. Each ?shot=<name>
// URL arranges a believable mid-game moment (real state, real rendering,
// sim paused) so the four screenshots show the game as it actually plays:
// the build menu open over a working settlement, a settler close-up at work,
// a dusk meal at the campfire, and the valley under winter snow.

import { COLS } from './config.js';
import { T, placeBuilding, floatText } from './world.js';

function clearFootprint(state, x, y, size) {
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      state.grid[(y + dy) * COLS + (x + dx)] = T.GRASS;
      state.hp[(y + dy) * COLS + (x + dx)] = 0;
    }
  }
}

function forceBuild(state, kind, x, y) {
  clearFootprint(state, x, y, kind === 'well' ? 1 : 2);
  return placeBuilding(state, kind, x, y, true);
}

function put(s, x, y) {
  s.x = x + 0.5; s.y = y + 0.5; s.path = [];
}

function nearestTree(state, fromX, fromY) {
  let best = null, bestD = 1e9;
  for (let y = 0; y < state.grid.length / COLS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (state.grid[y * COLS + x] !== T.TREE) continue;
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d < bestD) { bestD = d; best = { x, y }; }
    }
  }
  return best;
}

function baseScene(state) {
  // A settlement a week and a half in: extra cabin, workshop, warehouse,
  // a well by the fire, and a second wheat field.
  forceBuild(state, 'cabin', 19, 4);
  forceBuild(state, 'workshop', 5, 3);
  forceBuild(state, 'warehouse', 21, 11);
  forceBuild(state, 'well', 15, 7);
  const farm2 = forceBuild(state, 'farm', 5, 12);
  farm2.crop = 0.9;
  const farm1 = state.buildings.find((b) => b.kind === 'farm');
  farm1.crop = 1;
  state.stock = { wood: 145, stone: 38, grain: 52, planks: 9, meals: 11 };
  return { farm1, farm2 };
}

export function stageShot(state, view, name) {
  const S = state.settlers;
  if (name === 'menu') {
    const { farm1 } = baseScene(state);
    state.day = 14; state.hour = 10;
    // A marked tree waiting (red X), a woodcutter mid-chop at another.
    const marked = nearestTree(state, 22, 6);
    state.tasks.push({ id: state.nextId++, kind: 'chop', x: marked.x, y: marked.y, claimedBy: null });
    const chopAt = nearestTree(state, 8, 6);
    const chopTask = { id: state.nextId++, kind: 'chop', x: chopAt.x, y: chopAt.y, claimedBy: S[1].id };
    state.tasks.push(chopTask);
    S[1].task = chopTask; S[1].mode = 'work';
    put(S[1], chopAt.x + 1, chopAt.y);
    // A farmer harvesting the ripe field, a cook at the kitchen.
    const harvest = { id: state.nextId++, kind: 'harvest', x: farm1.x, y: farm1.y, building: farm1, claimedBy: S[2].id };
    state.tasks.push(harvest);
    S[2].task = harvest; S[2].mode = 'work';
    put(S[2], farm1.x - 1, farm1.y);
    const kitchen = state.buildings.find((b) => b.kind === 'kitchen');
    S[3].staffId = kitchen.id; S[3].mode = 'work'; S[3].job = 'cook';
    put(S[3], kitchen.x - 1, kitchen.y + 1);
    put(S[0], 13, 9);
    put(S[4], 17, 10);
    put(S[5], 12, 10);
    S[0].job = 'builder'; S[4].job = 'farmer'; S[5].job = 'crafter';
    floatText(state, chopAt.x, chopAt.y, '+3 Wood', '#ffe9a8');
    view.buildOpen = true;
    view.selected = null;
  } else if (name === 'work') {
    state.day = 9; state.hour = 9;
    state.stock = { wood: 84, stone: 22, grain: 31, planks: 3, meals: 7 };
    const farm1 = state.buildings.find((b) => b.kind === 'farm');
    farm1.crop = 0.62;
    const chopAt = nearestTree(state, 9, 7);
    const chopTask = { id: state.nextId++, kind: 'chop', x: chopAt.x, y: chopAt.y, claimedBy: S[0].id };
    state.tasks.push(chopTask);
    S[0].task = chopTask; S[0].mode = 'work'; S[0].job = 'woodcutter';
    put(S[0], chopAt.x, chopAt.y + 1);
    const f = state.floats;
    f.push({ x: chopAt.x, y: chopAt.y, text: '+3 Wood', color: '#ffe9a8', t: 0.3 });
    put(S[1], farm1.x - 1, farm1.y + 1); S[1].job = 'farmer';
    const kitchen = state.buildings.find((b) => b.kind === 'kitchen');
    S[2].staffId = kitchen.id; S[2].mode = 'work'; S[2].job = 'cook';
    put(S[2], kitchen.x - 1, kitchen.y);
    put(S[3], 16, 6);
    put(S[4], 12, 11);
    put(S[5], 18, 9);
    view.selected = S[0];
    S[0].hunger = 63; S[0].energy = 71; S[0].morale = 68;
  } else if (name === 'evening') {
    baseScene(state);
    state.day = 16; state.hour = 19.4;
    state.stock = { wood: 132, stone: 35, grain: 44, planks: 12, meals: 9 };
    // Everyone home for supper around the fire.
    const spots = [[13, 8], [14, 8], [13, 7], [14, 9], [12, 8], [15, 8]];
    S.forEach((s, i) => {
      put(s, spots[i][0], spots[i][1]);
      s.mode = i % 2 ? 'eat' : 'idle';
      s.hunger = 82; s.energy = 64; s.morale = 88;
    });
    view.selected = null;
  } else if (name === 'winter') {
    baseScene(state);
    state.day = 34; state.hour = 11;
    state.stock = { wood: 96, stone: 21, grain: 4, planks: 6, meals: 2 };
    for (const b of state.buildings) if (b.kind === 'farm') b.crop = 0.1;
    // Settlers huddle near the kitchen and cabins; one still chops firewood.
    const kitchen = state.buildings.find((b) => b.kind === 'kitchen');
    S[0].staffId = kitchen.id; S[0].mode = 'work'; S[0].job = 'cook';
    put(S[0], kitchen.x - 1, kitchen.y);
    const chopAt = nearestTree(state, 10, 4);
    const chopTask = { id: state.nextId++, kind: 'chop', x: chopAt.x, y: chopAt.y, claimedBy: S[1].id };
    state.tasks.push(chopTask);
    S[1].task = chopTask; S[1].mode = 'work'; S[1].job = 'woodcutter';
    put(S[1], chopAt.x + 1, chopAt.y);
    put(S[2], 12, 6); put(S[3], 16, 5); put(S[4], 13, 10); put(S[5], 18, 8);
    S.forEach((s) => { s.hunger = 48; s.energy = 70; });
    state.log.unshift('Day 34 — ❄️ Deep winter. The grain is nearly gone — every meal counts.');
    view.selected = S[1];
  }
}
