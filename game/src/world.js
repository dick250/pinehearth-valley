// world.js — creates the valley: the tile grid, the starting camp, the stock
// pile and the task list. Also the small shared helpers every other module
// uses to read the map (season lookup, walkability, storage capacity).

import {
  COLS, ROWS, SEASONS, RESOURCES, BASE_CAPACITY, START_STOCK, BUILDINGS,
} from './config.js';

// Tile kinds stored in the grid. Buildings sit on top of grass tiles and are
// tracked separately in state.buildings; farm plots replace their tiles.
export const T = {
  GRASS: 0, TREE: 1, ROCK: 2, WATER: 3, STUMP: 4, FARM: 5,
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seasonOf(day) {
  let left = day;
  for (const s of SEASONS) {
    if (left <= s.days) return s;
    left -= s.days;
  }
  return SEASONS[SEASONS.length - 1];
}

export function createWorld(seed = 1) {
  const rnd = mulberry32(seed);
  const grid = new Uint8Array(COLS * ROWS);
  const hp = new Int16Array(COLS * ROWS);       // work points left on trees/rocks
  const farmStage = new Float32Array(COLS * ROWS); // 0..1 growth on FARM tiles

  const at = (x, y) => grid[y * COLS + x];
  const set = (x, y, v) => { grid[y * COLS + x] = v; };

  // A pond in the south-west corner: pure scenery, blocks walking.
  for (let y = ROWS - 4; y < ROWS; y++) {
    for (let x = 0; x < 6; x++) {
      if ((x - 2) ** 2 + (y - (ROWS - 2)) ** 2 < 9) set(x, y, T.WATER);
    }
  }
  // Pine forest in loose clusters, kept out of the camp clearing.
  const campX = 13, campY = 8;
  let trees = 0;
  while (trees < 110) {
    const cx = Math.floor(rnd() * COLS), cy = Math.floor(rnd() * ROWS);
    const n = 3 + Math.floor(rnd() * 6);
    for (let i = 0; i < n && trees < 110; i++) {
      const x = cx + Math.floor(rnd() * 5) - 2, y = cy + Math.floor(rnd() * 5) - 2;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (Math.abs(x - campX) < 4 && Math.abs(y - campY) < 4) continue;
      if (at(x, y) !== T.GRASS) continue;
      set(x, y, T.TREE); hp[y * COLS + x] = 3; trees++;
    }
  }
  // Boulders scattered singly.
  let rocks = 0;
  while (rocks < 26) {
    const x = Math.floor(rnd() * COLS), y = Math.floor(rnd() * ROWS);
    if (Math.abs(x - campX) < 3 && Math.abs(y - campY) < 3) continue;
    if (at(x, y) !== T.GRASS) continue;
    set(x, y, T.ROCK); hp[y * COLS + x] = 5; rocks++;
  }

  const state = {
    seed, grid, hp, farmStage,
    hour: 8,               // the valley wakes at 08:00 on day 1
    day: 1,
    stock: { ...START_STOCK },
    buildings: [],         // {id, kind, x, y, built:0..1, crop:0..1 on farms}
    tasks: [],             // {id, kind, x, y, claimedBy}
    settlers: [],          // filled by colonists.js
    log: [],
    floats: [],            // floating "+3 Wood" texts, drawn by render.js
    over: null,            // 'won' | 'lost' once the story ends
    eventsFired: new Set(),
    nextId: 1,
  };

  // The starting camp: two cabins, one farm, one kitchen around a campfire.
  placeBuilding(state, 'cabin', campX - 3, campY - 3, true);
  placeBuilding(state, 'cabin', campX + 2, campY - 3, true);
  placeBuilding(state, 'farm', campX - 3, campY + 1, true);
  placeBuilding(state, 'kitchen', campX + 2, campY + 1, true);
  state.campfire = { x: campX, y: campY };
  return state;
}

// Adds a building (or a construction site when instant is false).
export function placeBuilding(state, kind, x, y, instant = false) {
  const def = BUILDINGS[kind];
  const b = {
    id: state.nextId++, kind, x, y,
    built: instant ? 1 : 0,
    crop: kind === 'farm' ? 0.15 : 0,   // farms start freshly sown
    workT: 0,
  };
  state.buildings.push(b);
  if (kind === 'farm') {
    for (let dy = 0; dy < def.size; dy++)
      for (let dx = 0; dx < def.size; dx++)
        state.grid[(y + dy) * COLS + (x + dx)] = T.FARM;
  }
  if (!instant) {
    state.tasks.push({ id: state.nextId++, kind: 'build', x: x + def.size - 1, y: y + def.size - 1, building: b, claimedBy: null });
  }
  return b;
}

export function buildingAt(state, x, y) {
  for (const b of state.buildings) {
    const s = BUILDINGS[b.kind].size;
    if (x >= b.x && x < b.x + s && y >= b.y && y < b.y + s) return b;
  }
  return null;
}

// A tile a settler may stand on: grass or stump, not occupied by a building
// footprint (farm soil is worked from its edge, buildings from theirs).
export function walkable(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const t = state.grid[y * COLS + x];
  if (t === T.WATER || t === T.TREE || t === T.ROCK || t === T.FARM) return false;
  if (buildingAt(state, x, y)) return false;
  return true;
}

export function capacity(state) {
  let cap = BASE_CAPACITY;
  for (const b of state.buildings) {
    if (b.built >= 1 && BUILDINGS[b.kind].capacity) cap += BUILDINGS[b.kind].capacity;
  }
  return cap;
}

export function housing(state) {
  let beds = 0;
  for (const b of state.buildings) {
    if (b.built >= 1 && BUILDINGS[b.kind].housing) beds += BUILDINGS[b.kind].housing;
  }
  return beds;
}

// Adds to the stockpile, clamped at capacity; returns what actually fit.
export function addStock(state, res, n) {
  const room = capacity(state) - state.stock[res];
  const add = Math.max(0, Math.min(room, n));
  state.stock[res] += add;
  return add;
}

export function logLine(state, text) {
  state.log.unshift(`Day ${state.day} — ${text}`);
  if (state.log.length > 40) state.log.pop();
}

export function floatText(state, x, y, text, color = '#fff7dd') {
  state.floats.push({ x, y, text, color, t: 0 });
  if (state.floats.length > 24) state.floats.shift();
}

export { RESOURCES };
