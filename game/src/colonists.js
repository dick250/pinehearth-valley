// colonists.js — the settlers themselves: bodies that walk the grid (BFS
// pathfinding), needs that drain (hunger, energy, morale), and hands that do
// the work — chopping, mining, building, harvesting, cooking and sawing.

import { COLS, ROWS, TASK_JOBS, SETTLER_NAMES, SHIRT_COLORS, BUILDINGS } from './config.js';
import {
  T, walkable, buildingAt, addStock, logLine, floatText, mulberry32,
} from './world.js';
import {
  HUNGER_PER_HOUR, ENERGY_PER_HOUR, MEAL_VALUE, GRAIN_VALUE,
  SLEEP_PER_HOUR, GROUND_SLEEP_PER_HOUR,
} from './config.js';

const WALK_SPEED = 7;          // tiles per game hour
const CHOP_HIT = 0.45;         // hours of work per axe swing
const MINE_HIT = 0.5;
const BUILD_HOURS = 2.2;       // hours to raise one building
const HARVEST_HOURS = 0.4;
const KITCHEN_CYCLE = 0.35;    // hours per batch of meals
const WORKSHOP_CYCLE = 0.4;    // hours per plank

export function createSettlers(state, count = 6) {
  const { x: cx, y: cy } = state.campfire;
  const rnd = mulberry32((state.seed ^ 0x9e37) >>> 0);
  const spots = [
    [cx, cy], [cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1], [cx - 1, cy - 1],
    [cx + 1, cy + 1], [cx - 1, cy + 1], [cx + 1, cy - 1], [cx - 2, cy], [cx + 2, cy], [cx, cy - 2],
  ];
  for (let i = 0; i < count; i++) {
    const [x, y] = spots[i % spots.length];
    state.settlers.push({
      id: state.nextId++,
      name: SETTLER_NAMES[i % SETTLER_NAMES.length],
      color: SHIRT_COLORS[i % SHIRT_COLORS.length],
      x: x + 0.5, y: y + 0.5,
      job: 'any',
      // Needs start jittered and drain at a personal pace, so the valley
      // does not eat and sleep in lockstep like a parade.
      hunger: 66 + rnd() * 24, energy: 76 + rnd() * 18, morale: 75, health: 100,
      pace: 0.9 + rnd() * 0.2,
      mode: 'idle',            // idle | work | eat | sleep
      task: null, path: [], workT: 0, actT: 0, thinkT: rnd() * 0.3,
      dead: false, bedBuilding: null,
    });
  }
}

export function aliveSettlers(state) {
  return state.settlers.filter((s) => !s.dead);
}

// Breadth-first path over walkable tiles; returns a list of tile coords or null.
export function findPath(state, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const key = (x, y) => y * COLS + x;
  const prev = new Map();
  const seen = new Set([key(sx, sy)]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      if (!walkable(state, nx, ny) && !(nx === tx && ny === ty)) continue;
      seen.add(k); prev.set(k, [x, y]);
      if (nx === tx && ny === ty) {
        const path = [];
        let cur = [tx, ty];
        while (!(cur[0] === sx && cur[1] === sy)) {
          path.unshift(cur);
          cur = prev.get(key(cur[0], cur[1]));
        }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

// A walkable tile next to (x, y) — or next to a building's footprint — that
// the settler can reach; returns {x, y, path} or null.
function standNear(state, s, x, y, size = 1) {
  const fromX = Math.floor(s.x), fromY = Math.floor(s.y);
  const candidates = [];
  for (let dy = -1; dy <= size; dy++) {
    for (let dx = -1; dx <= size; dx++) {
      const onFootprint = dx >= 0 && dx < size && dy >= 0 && dy < size;
      if (onFootprint) continue;
      const nx = x + dx, ny = y + dy;
      if (walkable(state, nx, ny)) candidates.push([nx, ny]);
    }
  }
  let best = null;
  for (const [nx, ny] of candidates) {
    const path = findPath(state, fromX, fromY, nx, ny);
    if (path && (!best || path.length < best.path.length)) best = { x: nx, y: ny, path };
  }
  return best;
}

function moveAlong(s, dt) {
  if (!s.path || s.path.length === 0) return true;
  let budget = WALK_SPEED * dt * (0.75 + s.morale / 200);
  while (budget > 0 && s.path.length) {
    const [tx, ty] = s.path[0];
    const gx = tx + 0.5, gy = ty + 0.5;
    const dx = gx - s.x, dy = gy - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.03) { s.path.shift(); continue; }
    const step = Math.min(dist, budget);
    s.x += (dx / dist) * step;
    s.y += (dy / dist) * step;
    budget -= step;
  }
  return s.path.length === 0;
}

function releaseTask(state, s) {
  if (s.task) {
    s.task.claimedBy = null;
    s.task = null;
  }
}

function claimTask(state, s) {
  const mine = state.tasks.filter(
    (t) => !t.claimedBy && TASK_JOBS[t.kind].includes(s.job),
  );
  mine.sort((a, b) => {
    const prio = { build: 0, harvest: 1, chop: 2, mine: 3 };
    if (prio[a.kind] !== prio[b.kind]) return prio[a.kind] - prio[b.kind];
    const da = Math.abs(a.x - s.x) + Math.abs(a.y - s.y);
    const db = Math.abs(b.x - s.x) + Math.abs(b.y - s.y);
    return da - db;
  });
  for (const t of mine.slice(0, 6)) {
    const size = t.building ? BUILDINGS[t.building.kind].size : 1;
    // task x,y marks the footprint's far corner for buildings; the target
    // tile itself for chop/mine/harvest.
    const ox = t.building ? t.x - (size - 1) : t.x;
    const oy = t.building ? t.y - (size - 1) : t.y;
    const chosen = standNear(state, s, ox, oy, size);
    if (chosen) {
      t.claimedBy = s.id;
      s.task = t;
      s.path = chosen.path;
      s.workT = 0;
      return true;
    }
    // A marked tree deep inside a forest cluster has no tile to stand on
    // yet: cut a way in by working the nearest reachable tree that touches
    // it. The same goes for boulders in a rock pile.
    if (t.kind === 'chop' || t.kind === 'mine') {
      const want = t.kind === 'chop' ? 1 : 2; // T.TREE / T.ROCK
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = t.x + dx, ny = t.y + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          if (state.grid[ny * COLS + nx] !== want) continue;
          const stepSpot = standNear(state, s, nx, ny, 1);
          if (!stepSpot) continue;
          let step = state.tasks.find((o) => o.kind === t.kind && o.x === nx && o.y === ny);
          if (!step) {
            step = { id: state.nextId++, kind: t.kind, x: nx, y: ny, claimedBy: null };
            state.tasks.push(step);
          }
          if (step.claimedBy) continue;
          step.claimedBy = s.id;
          s.task = step;
          s.path = stepSpot.path;
          s.workT = 0;
          return true;
        }
      }
    }
  }
  return false;
}

// Staffed production buildings (kitchen / workshop / farm tending) are not in
// the task list; an idle settler with the right job walks there and works.
function staffBuilding(state, s) {
  const want = { kitchen: 'kitchen', workshop: 'workshop' };
  for (const b of state.buildings) {
    if (b.built < 1 || !want[b.kind]) continue;
    if (!TASK_JOBS[b.kind].includes(s.job)) continue;
    if (state.settlers.some((o) => o !== s && !o.dead && o.staffId === b.id)) continue;
    if (b.kind === 'kitchen' && state.stock.grain < 2) continue;
    if (b.kind === 'workshop' && state.stock.wood < 2) continue;
    const spot = standNear(state, s, b.x, b.y, BUILDINGS[b.kind].size);
    if (!spot) continue;
    s.staffId = b.id;
    s.path = spot.path;
    s.workT = 0;
    return true;
  }
  return false;
}

function goEat(state, s) {
  const { x, y } = state.campfire;
  const path = findPath(state, Math.floor(s.x), Math.floor(s.y), x, y);
  if (!path) return false;
  releaseTask(state, s);
  s.staffId = null;
  s.mode = 'eat';
  s.path = path;
  s.actT = 0;
  return true;
}

function goSleep(state, s) {
  releaseTask(state, s);
  s.staffId = null;
  const cabin = state.buildings.find((b) => b.kind === 'cabin' && b.built >= 1);
  if (cabin) {
    const spot = standNear(state, s, cabin.x, cabin.y, BUILDINGS.cabin.size);
    if (spot) {
      s.mode = 'sleep';
      s.path = spot.path;
      s.bedBuilding = cabin;
      s.actT = 0;
      return true;
    }
  }
  const { x, y } = state.campfire;
  const path = findPath(state, Math.floor(s.x), Math.floor(s.y), x, y);
  if (!path) return false;
  s.mode = 'sleep';
  s.path = path;
  s.bedBuilding = null;
  s.actT = 0;
  return true;
}

function doWork(state, s, dt) {
  const t = s.task;
  if (t) {
    if (!moveAlong(s, dt)) return;
    s.workT += dt * (0.75 + s.morale / 200);
    if (t.kind === 'chop' || t.kind === 'mine') {
      const need = t.kind === 'chop' ? CHOP_HIT : MINE_HIT;
      if (s.workT >= need) {
        s.workT = 0;
        const idx = t.y * COLS + t.x;
        state.hp[idx] -= 1;
        if (state.hp[idx] <= 0) {
          if (t.kind === 'chop') {
            state.grid[idx] = 4; // stump
            const got = addStock(state, 'wood', 3);
            floatText(state, t.x, t.y, `+${got} Wood`, '#ffe9a8');
          } else {
            state.grid[idx] = 0;
            const got = addStock(state, 'stone', 4);
            floatText(state, t.x, t.y, `+${got} Stone`, '#dfe6ee');
          }
          state.tasks = state.tasks.filter((o) => o !== t);
          s.task = null;
          s.mode = 'idle';
        }
      }
    } else if (t.kind === 'build') {
      const b = t.building;
      b.built = Math.min(1, b.built + dt / BUILD_HOURS);
      if (b.built >= 1) {
        logLine(state, `${BUILDINGS[b.kind].name} finished building.`);
        state.tasks = state.tasks.filter((o) => o !== t);
        s.task = null;
        s.mode = 'idle';
      }
    } else if (t.kind === 'harvest') {
      if (s.workT >= HARVEST_HOURS) {
        const b = t.building;
        b.crop = 0.05;
        const got = addStock(state, 'grain', 6);
        floatText(state, b.x, b.y, `+${got} Grain`, '#ffe9a8');
        state.tasks = state.tasks.filter((o) => o !== t);
        s.task = null;
        s.mode = 'idle';
      }
    }
    return;
  }
  if (s.staffId) {
    const b = state.buildings.find((o) => o.id === s.staffId);
    if (!b || b.built < 1) { s.staffId = null; s.mode = 'idle'; return; }
    if (!moveAlong(s, dt)) return;
    s.workT += dt * (0.75 + s.morale / 200);
    if (b.kind === 'kitchen' && s.workT >= KITCHEN_CYCLE) {
      s.workT = 0;
      if (state.stock.grain >= 2 && state.stock.meals < 9999) {
        state.stock.grain -= 2;
        const got = addStock(state, 'meals', 3);
        if (got > 0) floatText(state, b.x, b.y, `+${got} Meals`, '#ffd2a8');
      }
    }
    if (b.kind === 'workshop' && s.workT >= WORKSHOP_CYCLE) {
      s.workT = 0;
      if (state.stock.wood >= 2) {
        state.stock.wood -= 2;
        const got = addStock(state, 'planks', 1);
        if (got > 0) floatText(state, b.x, b.y, `+${got} Plank`, '#ffe9a8');
      }
    }
    return;
  }
  s.mode = 'idle';
}

export function updateSettler(state, s, dt) {
  if (s.dead) return;
  const winter = state.day >= 31;
  const pace = s.pace ?? 1;
  s.hunger = Math.max(0, s.hunger - HUNGER_PER_HOUR * pace * dt * (winter ? 1.35 : 1));
  if (s.mode !== 'sleep') s.energy = Math.max(0, s.energy - ENERGY_PER_HOUR * pace * dt);
  if (s.hunger <= 0) {
    s.health -= dt * 2.2;
    if (s.health <= 0) {
      s.dead = true;
      releaseTask(state, s);
      logLine(state, `💀 ${s.name} starved. The valley keeps their tools.`);
      return;
    }
  } else if (s.health < 100) {
    s.health = Math.min(100, s.health + dt * 0.8);
  }
  const hasWell = state.buildings.some((b) => b.kind === 'well' && b.built >= 1);
  const targetMorale = (s.hunger + s.energy) / 2 + (hasWell ? 8 : 0);
  s.morale += (Math.max(0, Math.min(100, targetMorale)) - s.morale) * Math.min(1, dt * 0.5);

  // Sleeping through: stay in bed until rested (or dawn, if fairly rested).
  if (s.mode === 'sleep' && s.path.length === 0) {
    const rate = s.bedBuilding ? SLEEP_PER_HOUR : GROUND_SLEEP_PER_HOUR;
    s.energy = Math.min(100, s.energy + rate * dt);
    if (s.energy >= 99 || (s.energy > 62 && state.hour >= 6 && state.hour < 20)) {
      s.mode = 'idle';
      s.bedBuilding = null;
    }
    return;
  }
  if (s.mode === 'sleep') { moveAlong(s, dt); return; }

  // Eating: walk to the campfire, then actually eat.
  if (s.mode === 'eat') {
    if (!moveAlong(s, dt)) return;
    s.actT += dt;
    if (s.actT > 0.3) {
      if (state.stock.meals > 0) { state.stock.meals -= 1; s.hunger = Math.min(100, s.hunger + MEAL_VALUE); }
      else if (state.stock.grain > 0) { state.stock.grain -= 1; s.hunger = Math.min(100, s.hunger + GRAIN_VALUE); }
      s.mode = 'idle';
      s.actT = 0;
    }
    return;
  }

  // Needs interrupt work.
  const nightTime = state.hour >= 21 || state.hour < 5;
  if (s.energy < 16 || (nightTime && s.energy < 45)) { goSleep(state, s); return; }
  if (s.hunger < 42 && (state.stock.meals > 0 || state.stock.grain > 0)) { goEat(state, s); return; }

  if (s.task || s.staffId) { doWork(state, s, dt); return; }
  // Looking for work is the expensive decision (pathfinding per candidate),
  // so an idle settler only reconsiders a few times per game hour.
  s.thinkT = (s.thinkT ?? 0) - dt;
  if (s.thinkT <= 0) {
    s.thinkT = 0.3;
    if (claimTask(state, s) || staffBuilding(state, s)) {
      doWork(state, s, dt);
      return;
    }
  }
  // Nothing to do: drift back toward the campfire and idle there.
  const { x, y } = state.campfire;
  if (Math.floor(s.x) !== x || Math.floor(s.y) !== y) {
    if (s.path.length === 0) {
      const p = findPath(state, Math.floor(s.x), Math.floor(s.y), x, y);
      if (p) s.path = p;
    }
    moveAlong(s, dt);
  }
}
