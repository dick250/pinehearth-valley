# Pinehearth Valley

A colony survival sim in a single static web page. Six settlers land in a
pine valley in spring; winter arrives on Day 31 and the farms stop growing.
Mark trees, raise cabins and a saw workshop, cook grain into meals, and keep
every belly full until spring returns on Day 41.

## Play

Open `game/index.html` in a desktop browser (no build step, no network), or
serve the folder with the bundled dev server:

```
node serve.ts          # then open http://localhost:8080
node main.ts           # builds the make.fun dossier into /output
```

- **Click a pine tree** to mark it for chopping, a boulder for mining.
  Woodcutters cut their way into forest clusters on their own.
- **Build menu** (bottom left): Log Cabin, Wheat Farm, Saw Workshop,
  Field Kitchen, Warehouse, Stone Well — each with its cost on the card.
- **Click a settler** to see their hunger, energy and morale, and to give
  them a job: Builder, Woodcutter, Farmer, Cook, Crafter, or Any job.
- **Space / 1 / 2 / 3** pause and speed time. Winter drains bellies 35%
  faster and nothing grows — the valley log warns you on Day 28.

## How it is put together

Plain ES modules under `game/src/`, one job each:

- `config.js` — every number and name: seasons, buildings, jobs, tuning.
- `world.js` — the valley grid, starting camp, stockpile and storage rules.
- `colonists.js` — settlers: BFS pathfinding, needs, task claiming, work.
- `simulation.js` — the clock, wheat growth, story events, win and loss.
- `render.js` — all canvas drawing: tiles, buildings, settlers, light.
- `ui.js` — the DOM around the map: resource bar, settler panel, build menu.
- `input.js` — mouse designation, building placement, keyboard time control.
- `shots.js` — the staged scenes behind the screenshots in `screenshots/`.
- `main.js` — boot and the frame loop.

MIT licensed — see `LICENSE`.
