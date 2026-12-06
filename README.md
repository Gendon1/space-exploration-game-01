# Starlight Salvage

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gendon1/space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Gendon1/space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Entry for [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

**Starlight Salvage** — fly the survey skiff *Kestrel* through the Veyra Reach,
a bright, unmapped star system. Thrust with WASD or the arrow keys (the ship
drifts — fly it, don't point it), scan with E to reveal what hides out there,
and survey six sites — four worlds, a lost freighter, a singing rift — to
collect 12 Starshards before the ion storm arrives in five minutes. Fuel is
limited: dock at Haven Ring to refuel, and mind the asteroids.

## How it plays

- **Thrust and drift** — eight-way thrust with inertia; the nose turns toward
  the velocity, and the exhaust tells you the engines are lit.
- **Fuel is a route decision** — every burn costs fuel, the station refuels
  you, and running dry strands the ship. The five-minute storm clock makes
  every detour cost something.
- **Scan that answers** — E (or the SCAN button) sends a pulse out; the
  nearest hidden sites answer with their name, distance and story in the
  ship's log.
- **Discoveries change the next move** — surveying a site pays Starshards,
  and the log keeps the whole survey: what you found, where, and when.
- **A map that rewards going further** — the richest sites sit farthest from
  the station, past the asteroid belts, with the storm closing in.

## Files

- `game/src/config.js` — tuning, palette, the six sites and the station.
- `game/src/random.js` — the seeded random source (one seed, one sky).
- `game/src/input.js` — keyboard thrust, one-shot actions, mouse clicks.
- `game/src/ship.js` — the skiff: thrust, drag, drift, exhaust.
- `game/src/planets.js` — the sites and the slow work of surveying one.
- `game/src/scan.js` — the long-range scan and its recharge.
- `game/src/world.js` — the rules: fuel, hull, asteroids, storm, win and lose.
- `game/src/render.js` — all drawing: sky, planets, ship, HUD, log, minimap.
- `game/src/audio.js` — synthesized WebAudio: thrust hum, pings, chimes.
- `game/src/shots.js` — the autopilot that stages the screenshots.
- `game/src/main.js` — boot, the fixed-step loop, the four screens.

## Play it

Serve `game/` with any static server and open `index.html` in a desktop
browser. No network requests, no build step, no files but the ones here.

## Screenshots

Four real renders of the game's own code (`shots.json` lists the scenes):
`1-cover.jpg` is a mid-survey flight — the scan answering over Verdant, the
ship, HUD resources and log in one frame; `2-start.jpg` the title screen;
`3-play.jpg` the flight toward The Choir; `4-end.jpg` the Reach charted.
