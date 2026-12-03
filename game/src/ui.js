// ui.js — everything outside the canvas: the resource top bar, the settler
// list and detail panel (with job buttons), the build menu cards, the valley
// log and the end-of-story banner. The map itself never carries UI text that
// matters; all of it lives out here where it can be read at a glance.

import { BUILDINGS, BUILD_ORDER, JOBS, RESOURCES } from './config.js';
import { seasonOf, capacity, housing } from './world.js';
import { aliveSettlers } from './colonists.js';

const $ = (id) => document.getElementById(id);

function costText(cost) {
  const icons = { wood: '🪵', stone: '🪨', grain: '🌾', planks: '🪚', meals: '🍲' };
  return Object.entries(cost).map(([r, n]) => `${icons[r]} ${n}`).join(' · ');
}

export function buildStaticUI(state, sim, view) {
  // Speed buttons.
  for (const btn of document.querySelectorAll('#speedbox button')) {
    btn.addEventListener('click', () => {
      sim.speed = Number(btn.dataset.speed);
      for (const b of document.querySelectorAll('#speedbox button')) {
        b.classList.toggle('on', b === btn);
      }
    });
  }
  view.setSpeed = (n) => {
    sim.speed = n;
    for (const b of document.querySelectorAll('#speedbox button')) {
      b.classList.toggle('on', Number(b.dataset.speed) === n);
    }
  };

  // Build menu toggle + cards.
  $('buildtoggle').addEventListener('click', () => {
    view.buildOpen = !view.buildOpen;
    $('buildmenu').classList.toggle('open', view.buildOpen);
  });
  const menu = $('buildmenu');
  for (const kind of BUILD_ORDER) {
    const def = BUILDINGS[kind];
    const card = document.createElement('div');
    card.className = 'bcard';
    card.dataset.kind = kind;
    card.innerHTML = `<div class="bn">${def.icon} ${def.name}</div>
      <div class="cost">${costText(def.cost)}</div>
      <div class="bd">${def.desc}</div>`;
    card.addEventListener('click', () => {
      view.placing = view.placing === kind ? null : kind;
      for (const c of menu.children) c.classList.toggle('sel', c.dataset.kind === view.placing);
    });
    menu.appendChild(card);
  }
  if (view.buildOpen) menu.classList.add('open');
}

function barHTML(label, value, color) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return `<div style="display:flex;justify-content:space-between"><span>${label}</span><span>${v}</span></div>
    <div class="bar"><i style="width:${v}%;background:${color}"></i></div>`;
}

let lastListRender = 0;

export function refreshUI(state, view) {
  const cap = capacity(state);
  for (const res of RESOURCES) {
    const chip = $(`chip-${res}`);
    if (chip) {
      chip.querySelector('b').textContent = `${Math.floor(state.stock[res])}/${cap}`;
      chip.classList.toggle('low', res === 'grain' || res === 'meals'
        ? state.stock.grain + state.stock.meals < aliveSettlers(state).length * 2
        : state.stock[res] >= cap);
    }
  }
  $('chip-folk').querySelector('b').textContent =
    `${aliveSettlers(state).length} (beds ${housing(state)})`;
  const season = seasonOf(state.day);
  $('clock').textContent = `${season.icon} Day ${state.day} · ${season.name} · ${String(Math.floor(state.hour)).padStart(2, '0')}:00`;

  // The settler list re-renders a few times a second, not every frame.
  const now = performance.now();
  if (now - lastListRender > 250) {
    lastListRender = now;
    renderSettlerList(state, view);
    renderDetail(state, view);
    $('log').innerHTML = state.log.slice(0, 14).map((l) => `<div>${l}</div>`).join('');
  }

  if (state.over) {
    const banner = $('banner');
    banner.style.display = 'flex';
    if (state.over === 'won') {
      $('banner-title').textContent = '🌸 The Valley Survived!';
      $('banner-text').textContent =
        `Spring returns to Pinehearth Valley. ${aliveSettlers(state).length} settlers made it through the winter — fed by their farms, warmed by their cabins, kept in planks by the saw workshop. A colony that plans ahead is a colony that lasts.`;
    } else {
      $('banner-title').textContent = '❄️ The Valley Falls Silent';
      $('banner-text').textContent =
        'The last settler is gone. Next time: mark trees early, raise the kitchen before autumn, and never let the meal count reach zero in winter.';
    }
  }
}

function renderSettlerList(state, view) {
  const list = $('colonist-list');
  list.innerHTML = '';
  for (const s of state.settlers) {
    const row = document.createElement('div');
    row.className = 'crow' + (view.selected === s ? ' sel' : '');
    const doing = s.dead ? '💀 gone'
      : s.mode === 'sleep' ? '😴 sleeping'
      : s.mode === 'eat' ? '🍲 eating'
      : s.task ? `working: ${s.task.kind}`
      : s.staffId ? 'working: production'
      : 'idle';
    row.innerHTML = `<span class="nm">${s.name}</span> <span class="job">${JOBS.find((j) => j.id === s.job).icon} ${JOBS.find((j) => j.id === s.job).name} · ${doing}</span>
      <div class="bar"><i style="width:${Math.round(s.hunger)}%;background:#d9903f"></i></div>
      <div class="bar"><i style="width:${Math.round(s.energy)}%;background:#4d7dc9"></i></div>`;
    row.addEventListener('click', () => { view.selected = s; });
    list.appendChild(row);
  }
}

function renderDetail(state, view) {
  const box = $('detail');
  const s = view.selected;
  if (!s) {
    box.innerHTML = '<span style="color:#6d5b3f">Click a settler on the map or in the list to see their needs and set their job.</span>';
    return;
  }
  const jobButtons = JOBS.map((j) =>
    `<button data-job="${j.id}" class="${s.job === j.id ? 'on' : ''}">${j.icon} ${j.name}</button>`).join('');
  box.innerHTML = `<div class="nm">${s.name}</div>
    <div>${s.dead ? '💀 This settler has died.' : `Health ${Math.round(s.health)} · Morale ${Math.round(s.morale)}`}</div>
    ${barHTML('🍽️ Hunger', s.hunger, '#d9903f')}
    ${barHTML('🔋 Energy', s.energy, '#4d7dc9')}
    ${barHTML('😊 Morale', s.morale, '#3e7d3a')}
    <div style="margin-top:5px"><b>Job:</b><br>${jobButtons}</div>`;
  for (const btn of box.querySelectorAll('button[data-job]')) {
    btn.addEventListener('click', () => {
      if (s.task) { s.task.claimedBy = null; s.task = null; }
      s.staffId = null;
      if (s.mode === 'work') s.mode = 'idle';
      s.job = btn.dataset.job;
      renderDetail(state, view);
    });
  }
}
