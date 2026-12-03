// render.js — draws the whole valley on the canvas: tiles, pines and
// boulders, farm soil in three growth stages, buildings with distinct
// silhouettes, settlers with name labels, floating harvest numbers, and the
// light of the hour (dusk, night, and the pale wash of winter).

import { COLS, ROWS, TILE, BUILDINGS, WINTER_START_DAY } from './config.js';
import { T, buildingAt } from './world.js';

function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawWorld(ctx, state, view) {
  const winter = state.day >= WINTER_START_DAY;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawTile(ctx, state, x, y, winter);
    }
  }
  // Campfire at the heart of camp.
  drawCampfire(ctx, state);

  for (const b of state.buildings) drawBuilding(ctx, state, b, winter);

  // Designation marks on player-marked trees and boulders.
  for (const t of state.tasks) {
    if (t.kind === 'chop' || t.kind === 'mine') {
      const cx = t.x * TILE + TILE / 2, cy = t.y * TILE + TILE / 2;
      ctx.strokeStyle = '#e33f2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
      ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
      ctx.stroke();
    }
  }

  // Placement ghost.
  if (view.placing && view.hover) {
    const def = BUILDINGS[view.placing];
    const { x, y } = view.hover;
    ctx.fillStyle = view.canPlace ? 'rgba(80,200,90,.45)' : 'rgba(220,60,50,.45)';
    ctx.fillRect(x * TILE, y * TILE, def.size * TILE, def.size * TILE);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x * TILE + 1, y * TILE + 1, def.size * TILE - 2, def.size * TILE - 2);
  } else if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.hover.x * TILE + 1, view.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }

  for (const s of state.settlers) drawSettler(ctx, state, s, view);

  // Floating harvest numbers.
  for (const f of state.floats) {
    const rise = f.t * 22;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.font = 'bold 15px Georgia';
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(40,25,10,.8)';
    ctx.lineWidth = 3;
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 6 - rise;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }

  drawLight(ctx, state, winter);
}

function drawTile(ctx, state, x, y, winter) {
  const t = state.grid[y * COLS + x];
  const px = x * TILE, py = y * TILE;
  const v = tileHash(x, y);
  if (t === T.WATER) {
    ctx.fillStyle = winter ? '#bcd8e8' : (v > 0.5 ? '#4d86b8' : '#4680b4');
    ctx.fillRect(px, py, TILE, TILE);
    if (!winter) {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(px + 6 + v * 14, py + 10 + v * 12, 12, 2.5);
    }
    return;
  }
  if (t === T.FARM) {
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#75552f';
    for (let r = 0; r < 3; r++) ctx.fillRect(px + 3, py + 7 + r * 12, TILE - 6, 3);
    return;
  }
  // Grass base with a whisper of checkerboard and seasonal colour.
  const base = winter
    ? (v > 0.5 ? '#dde4da' : '#d2dcd2')
    : ((x + y) % 2 === 0 ? '#7fae5f' : '#76a557');
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  if (winter) {
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(px + v * 24, py + v * 20, 8, 3);
  }
  if (t === T.TREE) {
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(px + 17, py + 26, 6, 10);
    ctx.fillStyle = winter ? '#3f6d4e' : '#2e6b34';
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 1);
    ctx.lineTo(px + 34, py + 24);
    ctx.lineTo(px + 6, py + 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = winter ? '#4d8260' : '#38803d';
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 8);
    ctx.lineTo(px + 31, py + 29);
    ctx.lineTo(px + 9, py + 29);
    ctx.closePath(); ctx.fill();
    if (winter) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(px + 17, py + 2, 6, 4); }
  } else if (t === T.ROCK) {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 32);
    ctx.lineTo(px + 12, py + 14);
    ctx.lineTo(px + 24, py + 8);
    ctx.lineTo(px + 34, py + 20);
    ctx.lineTo(px + 35, py + 32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8adb5';
    ctx.beginPath();
    ctx.moveTo(px + 12, py + 14);
    ctx.lineTo(px + 24, py + 8);
    ctx.lineTo(px + 27, py + 18);
    ctx.lineTo(px + 16, py + 22);
    ctx.closePath(); ctx.fill();
  } else if (t === T.STUMP) {
    ctx.fillStyle = '#9a7648';
    ctx.beginPath(); ctx.ellipse(px + 20, py + 27, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c4a06a';
    ctx.beginPath(); ctx.ellipse(px + 20, py + 25, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCampfire(ctx, state) {
  const { x, y } = state.campfire;
  const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
  ctx.fillStyle = '#5d4a33';
  ctx.beginPath(); ctx.ellipse(cx, cy + 8, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
  const flick = Math.sin(performance.now() / 130) * 2;
  ctx.fillStyle = '#e8762c';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 7);
  ctx.quadraticCurveTo(cx, cy - 12 - flick, cx + 8, cy + 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7b733';
  ctx.beginPath();
  ctx.moveTo(cx - 4.5, cy + 7);
  ctx.quadraticCurveTo(cx, cy - 5 - flick, cx + 4.5, cy + 7);
  ctx.closePath(); ctx.fill();
}

// Farm growth is drawn from the building's crop value over its soil tiles.
function drawCrops(ctx, b) {
  const stage = b.crop;
  if (stage <= 0.03) return;
  const rows = 3, colsPer = 3;
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const px = (b.x + tx) * TILE, py = (b.y + ty) * TILE;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsPer; c++) {
          const gx = px + 8 + c * 12, gy = py + 10 + r * 11;
          const h = 4 + stage * 13;
          ctx.strokeStyle = stage > 0.85 ? '#d9a441' : '#57a047';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(gx, gy + 6);
          ctx.quadraticCurveTo(gx + 2, gy + 6 - h, gx + (c % 2 ? 4 : -3), gy + 4 - h);
          ctx.stroke();
          if (stage > 0.85) {
            ctx.fillStyle = '#eec25e';
            ctx.beginPath(); ctx.ellipse(gx, gy + 2 - h, 2.6, 4.2, 0.4, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
  }
}

function drawBuilding(ctx, state, b, winter) {
  const def = BUILDINGS[b.kind];
  if (b.kind === 'farm') {
    drawCrops(ctx, b);
    if (b.built < 1) drawBuildProgress(ctx, b);
    return;
  }
  const px = b.x * TILE, py = b.y * TILE, w = def.size * TILE, h = def.size * TILE;
  ctx.save();
  if (b.built < 1) ctx.globalAlpha = 0.55;
  if (b.kind === 'cabin') {
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(px + 8, py + 30, w - 16, h - 36);
    ctx.fillStyle = '#6d4c2f';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 8, py + 40 + i * 12, w - 16, 2.5);
    ctx.fillStyle = winter ? '#e8eef2' : '#a33f2a';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 34);
    ctx.lineTo(px + w / 2, py + 8);
    ctx.lineTo(px + w - 2, py + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(px + w / 2 - 6, py + 52, 12, h - 58);
    ctx.fillStyle = '#ffd977';
    ctx.fillRect(px + 14, py + 44, 9, 9);
  } else if (b.kind === 'workshop') {
    ctx.fillStyle = '#7d6a4f';
    ctx.fillRect(px + 6, py + 34, w - 12, h - 40);
    ctx.fillStyle = '#54432c';
    ctx.beginPath();
    ctx.moveTo(px + 1, py + 38);
    ctx.lineTo(px + w / 2, py + 12);
    ctx.lineTo(px + w - 1, py + 38);
    ctx.closePath(); ctx.fill();
    // the saw blade: a bright disc on the front wall
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath(); ctx.arc(px + w / 2, py + 56, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d6a4f';
    ctx.beginPath(); ctx.arc(px + w / 2, py + 56, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a7648';
    ctx.fillRect(px + 10, py + h - 14, 26, 6); // a plank waiting on the bench
  } else if (b.kind === 'kitchen') {
    ctx.fillStyle = '#96755a';
    ctx.fillRect(px + 8, py + 32, w - 16, h - 38);
    ctx.fillStyle = '#33526e';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 36);
    ctx.lineTo(px + w / 2, py + 10);
    ctx.lineTo(px + w - 2, py + 36);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d4a33';
    ctx.fillRect(px + w - 22, py + 8, 8, 18); // chimney
    ctx.fillStyle = 'rgba(240,240,240,.65)';
    const puff = (performance.now() / 700) % 1;
    ctx.beginPath(); ctx.arc(px + w - 18, py + 2 - puff * 10, 3.5 + puff * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2a26';
    ctx.beginPath(); ctx.ellipse(px + 24, py + 58, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); // the pot
    ctx.fillStyle = '#e8762c';
    ctx.fillRect(px + 19, py + 62, 10, 3);
  } else if (b.kind === 'warehouse') {
    ctx.fillStyle = '#6e5a41';
    ctx.fillRect(px + 5, py + 26, w - 10, h - 30);
    ctx.fillStyle = '#4c3a26';
    ctx.beginPath();
    ctx.moveTo(px, py + 30);
    ctx.lineTo(px + w / 2, py + 6);
    ctx.lineTo(px + w, py + 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#54432c';
    ctx.fillRect(px + w / 2 - 11, py + 44, 22, h - 48);
    ctx.strokeStyle = '#33270f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + w / 2, py + 44); ctx.lineTo(px + w / 2, py + h - 4); ctx.stroke();
    // crates stacked outside
    ctx.fillStyle = '#9a7648';
    ctx.fillRect(px + 8, py + h - 16, 13, 12);
    ctx.fillRect(px + 22, py + h - 13, 11, 9);
  } else if (b.kind === 'well') {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath(); ctx.ellipse(px + 20, py + 26, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f6d8f';
    ctx.beginPath(); ctx.ellipse(px + 20, py + 24, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(px + 6, py + 6, 3.5, 16);
    ctx.fillRect(px + 31, py + 6, 3.5, 16);
    ctx.fillStyle = '#a33f2a';
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 8); ctx.lineTo(px + 20, py); ctx.lineTo(px + 37, py + 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (b.built < 1) drawBuildProgress(ctx, b);
}

function drawBuildProgress(ctx, b) {
  const def = BUILDINGS[b.kind];
  const px = b.x * TILE, py = b.y * TILE, w = def.size * TILE;
  ctx.fillStyle = 'rgba(30,20,10,.55)';
  ctx.fillRect(px + 4, py + 2, w - 8, 9);
  ctx.fillStyle = '#ffc94d';
  ctx.fillRect(px + 5, py + 3, (w - 10) * b.built, 7);
  ctx.font = '11px Georgia';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText('🔨 building…', px + w / 2, py + 24);
}

function drawSettler(ctx, state, s, view) {
  const cx = s.x * TILE, cy = s.y * TILE;
  if (s.dead) {
    ctx.fillStyle = 'rgba(60,50,45,.8)';
    ctx.font = '15px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText('✝', cx, cy + 5);
    return;
  }
  // shadow
  ctx.fillStyle = 'rgba(30,40,20,.25)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 11, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // body (shirt) and head
  const working = s.task || s.staffId;
  const bob = working && s.path.length === 0 ? Math.sin(performance.now() / 160) * 1.6 : 0;
  ctx.fillStyle = s.color;
  ctx.beginPath(); ctx.arc(cx, cy + 3 + bob * 0.3, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(cx, cy - 7 + bob * 0.3, 5.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.arc(cx, cy - 9.5 + bob * 0.3, 5.6, Math.PI, Math.PI * 2); ctx.fill();
  // tool glyph while working
  if (working && s.path.length === 0) {
    ctx.font = '13px Georgia';
    ctx.textAlign = 'center';
    const tool = s.task ? { chop: '🪓', mine: '⛏️', build: '🔨', harvest: '🌾' }[s.task.kind] || '🛠️'
      : (state.buildings.find((b) => b.id === s.staffId)?.kind === 'kitchen' ? '🍲' : '🪚');
    ctx.fillText(tool, cx + 13, cy - 4 + bob);
  }
  if (s.mode === 'sleep' && s.path.length === 0) {
    ctx.font = 'bold 12px Georgia';
    ctx.fillStyle = '#cfe4ff';
    ctx.textAlign = 'center';
    ctx.fillText('Z z', cx + 12, cy - 12);
  }
  if (s.hunger < 25) {
    ctx.font = '12px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText('🍽️', cx - 13, cy - 6);
  }
  // name label: always for the selected settler, small for everyone
  const selected = view.selected === s;
  ctx.font = selected ? 'bold 13px Georgia' : '11px Georgia';
  ctx.textAlign = 'center';
  ctx.fillStyle = selected ? '#ffe9a8' : 'rgba(255,250,235,.92)';
  ctx.strokeStyle = 'rgba(40,25,10,.75)';
  ctx.lineWidth = 3;
  const label = selected ? `${s.name} · ${s.task ? s.task.kind : s.mode}` : s.name;
  ctx.strokeText(label, cx, cy - 17);
  ctx.fillText(label, cx, cy - 17);
  if (selected) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawLight(ctx, state, winter) {
  const h = state.hour;
  let dark = 0;
  if (h >= 20) dark = Math.min(0.42, (h - 20) * 0.14);
  else if (h < 5) dark = 0.42;
  else if (h < 8) dark = 0.42 - (h - 5) * 0.14;
  if (dark > 0) {
    ctx.fillStyle = `rgba(16,20,48,${dark})`;
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
    // the campfire glows through the dark
    const { x, y } = state.campfire;
    const g = ctx.createRadialGradient(
      x * TILE + 20, y * TILE + 20, 6, x * TILE + 20, y * TILE + 20, 90,
    );
    g.addColorStop(0, 'rgba(255,170,60,.35)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
  if (winter) {
    ctx.fillStyle = 'rgba(210,228,245,.10)';
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
}
