// config.js — every number and name that defines Pinehearth Valley lives here:
// map size, seasons, resources, building catalogue, settler names and jobs.

export const COLS = 30;
export const ROWS = 19;
export const TILE = 40;               // pixels per tile; canvas is 1200 x 760
export const DAY_HOURS = 24;          // one game day, in game hours
export const HOUR_SECONDS = 2;        // real seconds per game hour at speed x1

export const SEASONS = [
  { name: 'Spring', icon: '🌸', days: 10 },
  { name: 'Summer', icon: '☀️', days: 10 },
  { name: 'Autumn', icon: '🍂', days: 10 },
  { name: 'Winter', icon: '❄️', days: 10 },
];
export const WINTER_START_DAY = 31;   // first winter morning
export const SURVIVE_DAY = 41;        // dawn of this day = the colony made it

export const RESOURCES = ['wood', 'stone', 'grain', 'planks', 'meals'];
export const BASE_CAPACITY = 250;     // per-resource storage before warehouses

export const START_STOCK = { wood: 60, stone: 10, grain: 30, planks: 0, meals: 6 };

// Building catalogue. size is in tiles (square). work = what a staffed
// building does; housing = settler beds; capacity = storage bonus.
export const BUILDINGS = {
  cabin: {
    name: 'Log Cabin', icon: '🛖', size: 2, cost: { wood: 20 },
    desc: 'A warm bed for 2 settlers. Tired settlers sleep here and recover fast.',
    housing: 2,
  },
  farm: {
    name: 'Wheat Farm', icon: '🌾', size: 2, cost: { wood: 5 },
    desc: 'A farmer sows, tends and harvests wheat: +6 grain a crop. Nothing grows in winter.',
    work: 'farm',
  },
  workshop: {
    name: 'Saw Workshop', icon: '🪚', size: 2, cost: { wood: 30, stone: 10 },
    desc: 'A crafter saws 2 wood into 1 plank. Kitchens and warehouses need planks.',
    work: 'workshop',
  },
  kitchen: {
    name: 'Field Kitchen', icon: '🍲', size: 2, cost: { wood: 15, planks: 8 },
    desc: 'A cook turns 2 grain into 3 hot meals. Meals fill bellies twice as well as raw grain.',
    work: 'kitchen',
  },
  warehouse: {
    name: 'Warehouse', icon: '🏚️', size: 2, cost: { wood: 25, planks: 5 },
    desc: '+200 storage for every resource. Full stores are wasted work — build before you overflow.',
    capacity: 200,
  },
  well: {
    name: 'Stone Well', icon: '⛲', size: 1, cost: { stone: 15 },
    desc: 'Fresh water lifts the whole valley’s spirits: morale slowly rises near a well.',
    morale: true,
  },
};
export const BUILD_ORDER = ['cabin', 'farm', 'workshop', 'kitchen', 'warehouse', 'well'];

// Jobs a settler can be given from their panel. 'any' takes every task.
export const JOBS = [
  { id: 'any',      name: 'Any job',   icon: '🧑‍🌾' },
  { id: 'builder',  name: 'Builder',   icon: '🔨' },
  { id: 'woodcutter', name: 'Woodcutter', icon: '🪓' },
  { id: 'farmer',   name: 'Farmer',    icon: '🌾' },
  { id: 'cook',     name: 'Cook',      icon: '🍲' },
  { id: 'crafter',  name: 'Crafter',   icon: '🪚' },
];

// Which jobs may take which task kind.
export const TASK_JOBS = {
  build: ['builder', 'any'],
  chop: ['woodcutter', 'any'],
  mine: ['woodcutter', 'any'],
  farm: ['farmer', 'any'],
  harvest: ['farmer', 'any'],
  kitchen: ['cook', 'any'],
  workshop: ['crafter', 'any'],
};

export const SETTLER_NAMES = [
  'Ash', 'Bram', 'Clover', 'Dain', 'Elba', 'Finn',
  'Garnet', 'Hollis', 'Ivy', 'Jasper', 'Kira', 'Lark',
];
export const SHIRT_COLORS = [
  '#b3541e', '#3e7d3a', '#3366a3', '#8a4b8f', '#a3821e', '#2e7d74',
  '#96424a', '#5d6d2e', '#704214', '#46648c', '#7d3a5c', '#4a6741',
];

// Need tuning: needs are 0..100, higher is better.
export const HUNGER_PER_HOUR = 1.6;        // belly drain (x1.35 in winter)
export const ENERGY_PER_HOUR = 1.15;       // tiredness while awake
export const MEAL_VALUE = 72;              // hunger restored by one meal
export const GRAIN_VALUE = 34;             // hunger restored by raw grain
export const SLEEP_PER_HOUR = 9;           // energy regained in a cabin bed
export const GROUND_SLEEP_PER_HOUR = 4.5;  // energy regained sleeping rough
