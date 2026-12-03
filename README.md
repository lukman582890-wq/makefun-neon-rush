[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lukman582890-wq/makefun-neon-rush/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lukman582890-wq/makefun-neon-rush/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Neon Rush — make.fun "Best Racing Game" entry

Neon Rush is a neon night-highway racer that runs entirely in the browser: weave a glowing sports car
through oncoming traffic across a 3-lap synthwave highway, build speed, and graze past cars for
near-miss bonuses — one touch and the run ends in a neon fireball. The longer you survive, the faster
and denser the traffic gets, but the traffic waves are fair by design: they always leave at least one
lane open. It is a single self-contained page with no dependencies and no network requests, so it plays
fully offline.

## How to play

Serve the game and open it in a desktop browser:

```
node serve.ts
```

then visit http://localhost:8080 (or just open `game/index.html` directly).

- **Steer:** ← / → arrow keys or A / D (on touch screens: hold the left or right half of the screen)
- **Speed:** ↑ / ↓ or W / S — floor it, cruise, or brake
- **Pause:** P
- **Start / restart:** Enter, Space, R, click, or tap

Score is distance travelled plus +50 for every near miss. A demo/autopilot mode lives at
`game/index.html?demo=1`: the car steers itself toward the emptiest lane and manages its own throttle.

## Repository layout

- `game/` — the playable game as static files (`index.html` and its modules/assets)
- `screenshots/` — 3–4 PNG/JPEG renders of the game; the first by name is the cover
- `main.ts` — the hand-in program: stages `game/` and `screenshots/` into the output directory and
  writes `dossier.json` with the vendored library
- `vendor/makefun-game.ts` — make.fun's dossier library, vendored unchanged
- `serve.ts` — a tiny local server for trying the game
- `PROMPT.txt` — the single prompt the game was built from

## License

MIT — see `LICENSE`.
