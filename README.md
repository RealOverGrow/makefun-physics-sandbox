# makefun-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/RealOverGrow/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/RealOverGrow/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumble Yard** — a 2D physics sandbox game. Build it. Break it. Build it better.

Drop balls, crates, planks, wheels and dominoes into a gravity yard, grab and fling anything with the mouse, and knock the golden stars off their perches to score. A verlet physics engine (particles + distance constraints, no library) drives it all: towers wobble and collapse, plank bridges sag and sway, domino runs topple, and a catapult preset flings balls across the yard.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is plain static files under `game/`, no build step, no network request.

## Play

- **Tools (keys 1–9):** Grab, Ball, Box, Plank, Wheel, Domino, Star, Bomb, Eraser
- **Gravity slider:** from zero-g float to double-weight slam
- **Presets:** Tower, Bridge, Domino run, Catapult — one click, then break them
- **Score:** knock a ⭐ star hard to pop it for 100 points; your best is saved in the browser
- **Space** pauses, **C** clears the yard

## Files

- `game/index.html` — the page and toolbar
- `game/src/config.js` — tuning numbers, palette, seeded RNG
- `game/src/physics.js` — the verlet engine: particles, constraints, collisions
- `game/src/world.js` — spawning, presets, scoring
- `game/src/input.js` — mouse grab and keyboard shortcuts
- `game/src/render.js` — canvas drawing
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=1..4`)
- `game/src/audio.js` — synthesized WebAudio blips, no assets
- `game/src/main.js` — game loop and UI wiring
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

## Why it plays well

The fun is in the materials behaving differently: balls bounce and roll, planks bend a bridge until it snaps, wheels pick up speed down a ramp, dominoes fall one after another. Nothing is scripted — every collapse is the engine working it out live, so the same tower falls a different way each time you knock it down.

---

<sub>Entered on [make.fun](https://make.fun/?ref=eter&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
