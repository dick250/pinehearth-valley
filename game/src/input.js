// input.js — the player's hands: mouse clicks that mark trees and boulders,
// place buildings from the build menu and select settlers, plus the keyboard
// time controls. All placement rules (clear ground, enough stock) live here.

import { COLS, ROWS, TILE, BUILDINGS } from './config.js';
import { T, placeBuilding, buildingAt, logLine } from './world.js';

export function canPlaceAt(state, kind, x, y) {
  const size = BUILDINGS[kind].size;
  if (x < 0 || y < 0 || x + size > COLS || y + size > ROWS) return false;
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      const t = state.grid[(y + dy) * COLS + (x + dx)];
      if (t !== T.GRASS && t !== T.STUMP) return false;
      if (buildingAt(state, x + dx, y + dy)) return false;
    }
  }
  return true;
}

export function afford(state, kind) {
  return Object.entries(BUILDINGS[kind].cost).every(([r, n]) => state.stock[r] >= n);
}

function pay(state, kind) {
  for (const [r, n] of Object.entries(BUILDINGS[kind].cost)) state.stock[r] -= n;
}

export function attachInput(canvas, state, sim, view) {
  const toTile = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
    return { x, y };
  };

  canvas.addEventListener('mousemove', (e) => {
    view.hover = toTile(e);
    if (view.placing) {
      const size = BUILDINGS[view.placing].size;
      view.hover = {
        x: Math.min(view.hover.x, COLS - size),
        y: Math.min(view.hover.y, ROWS - size),
      };
      view.canPlace = canPlaceAt(state, view.placing, view.hover.x, view.hover.y) && afford(state, view.placing);
    }
  });
  canvas.addEventListener('mouseleave', () => { view.hover = null; });

  canvas.addEventListener('click', (e) => {
    const { x, y } = toTile(e);
    if (view.placing) {
      const size = BUILDINGS[view.placing].size;
      const px = Math.min(x, COLS - size), py = Math.min(y, ROWS - size);
      if (!canPlaceAt(state, view.placing, px, py)) {
        logLine(state, '⚠️ That ground is not clear — buildings need open grass.');
        return;
      }
      if (!afford(state, view.placing)) {
        logLine(state, `⚠️ Not enough stock to build a ${BUILDINGS[view.placing].name}.`);
        return;
      }
      pay(state, view.placing);
      placeBuilding(state, view.placing, px, py, false);
      logLine(state, `🔨 Construction started: ${BUILDINGS[view.placing].name}.`);
      if (!e.shiftKey) {
        view.placing = null;
        for (const c of document.querySelectorAll('.bcard')) c.classList.remove('sel');
      }
      return;
    }

    // Select a settler standing near the click.
    const settler = state.settlers.find(
      (s) => !s.dead && Math.abs(s.x - (x + 0.5)) < 0.7 && Math.abs(s.y - (y + 0.5)) < 0.7,
    );
    if (settler) { view.selected = settler; return; }

    const t = state.grid[y * COLS + x];
    if (t === T.TREE || t === T.ROCK) {
      const kind = t === T.TREE ? 'chop' : 'mine';
      const existing = state.tasks.find((o) => o.kind === kind && o.x === x && o.y === y);
      if (existing) {
        if (existing.claimedBy) {
          const worker = state.settlers.find((s) => s.id === existing.claimedBy);
          if (worker) worker.task = null;
        }
        state.tasks = state.tasks.filter((o) => o !== existing);
      } else {
        state.tasks.push({ id: state.nextId++, kind, x, y, claimedBy: null });
      }
      return;
    }
    view.selected = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      view.setSpeed(sim.speed === 0 ? 1 : 0);
    } else if (e.key === '1') view.setSpeed(1);
    else if (e.key === '2') view.setSpeed(2);
    else if (e.key === '3') view.setSpeed(4);
    else if (e.key === 'Escape') {
      view.placing = null;
      view.selected = null;
      for (const c of document.querySelectorAll('.bcard')) c.classList.remove('sel');
    } else if (e.key === 'b' || e.key === 'B') {
      document.getElementById('buildtoggle').click();
    }
  });
}
