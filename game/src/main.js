// main.js — boots Pinehearth Valley: builds the world, wakes the settlers,
// wires the UI and the mouse, stages a screenshot scene when ?shot= is in
// the URL, and runs the frame loop (simulate, draw, refresh the panels).

import { createWorld, logLine } from './world.js';
import { createSettlers } from './colonists.js';
import { createSimulation, advance } from './simulation.js';
import { drawWorld } from './render.js';
import { buildStaticUI, refreshUI } from './ui.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

const state = createWorld(seed);
createSettlers(state, 6);
const sim = createSimulation(seed);
const view = { hover: null, placing: null, canPlace: false, selected: null, buildOpen: false };

logLine(state, 'Six settlers, one valley, and winter only a month away.');
logLine(state, 'Mark trees for chopping, raise a workshop, and stockpile meals.');

if (shot) {
  stageShot(state, view, shot);
  sim.speed = 0; // a staged scene holds still for its portrait
}

buildStaticUI(state, sim, view);
const canvas = document.getElementById('map');
attachInput(canvas, state, sim, view);
const ctx = canvas.getContext('2d');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  advance(state, sim, dt);
  drawWorld(ctx, state, view);
  refreshUI(state, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
