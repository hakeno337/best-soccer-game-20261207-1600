# HARBOUR ROAR

[![HARBOUR ROAR on make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/hakeno337/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/hakeno337/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**HARBOUR ROAR: score to raise the lights — completed passes and pressing tackles charge the Roar; a full Roar turns your next shot into a Thunderstrike the keeper cannot hold — 8 named harbour clubs, 7 named players a side, a 7-matchday season, 6 dockside upgrades, 24 cabinet trophies, a golden-boot race**

A 7-a-side football game for the [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) "Make the best soccer game" bounty. Pelabuhan Arus FC play a 7-matchday Harbour League season under the dockside floodlights. Every completed pass and won pressing tackle charges the Roar; at full Roar the next shot is a Thunderstrike the keeper cannot hold.

## Play

Serve `game/` locally and open it in a desktop browser — no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

- **Move** — WASD or arrow keys (you control the ringed player)
- **Pass** — J or Z, or click a teammate
- **Shoot** — K or X, hold to charge, release to fire
- **Switch player** — L or C
- **Sprint** — hold Shift (drains stamina)

A match is two 90-second halves with a half-time break (substitutions + one quick upgrade buy) and a full-time screen with scorers, the league table, the trophy cabinet, the golden-boot race and the season log. Matchday 7 level at full time goes to golden goal.

## Structure

- `game/index.html` — page shell
- `game/src/main.js` — boot + fixed 60 Hz step loop + screen state machine
- `game/src/input.js` — keyboard + mouse → semantic actions
- `game/src/pitch.js` — pitch geometry + markings render
- `game/src/ball.js` — ball physics (friction, posts, swept goal-line check)
- `game/src/players.js` — player entities, stamina, kit rendering
- `game/src/ai.js` — role FSMs + priority-truncated steering
- `game/src/match.js` — match state: halves, clock, score, kickoff, whistle
- `game/src/roar.js` — Roar meter, Thunderstrike, crowd + floodlight reaction
- `game/src/season.js` — league table, fixtures, grudge flags, localStorage save
- `game/src/upgrades.js` — the 6 dockside upgrades, coins, shop tiles
- `game/src/cabinet.js` — 24 trophies, golden-boot race, season log
- `game/src/screens.js` — title / hub / half-time / full-time / cabinet screens
- `game/src/audio.js` — WebAudio whistle, kick, crowd (generated, no files)
- `game/src/shots.js` — screenshot staging behind `?shot=roar|thunderstrike|hub|fulltime`
- `game/src/data.js` — the Harbour League world: clubs, players, upgrades, trophies
- `main.ts` — the make.fun hand-in (Node 22 stdlib only): copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny local static server for play-testing

All clubs, players and places are invented. No commercial game's names, characters, art, music or levels are used.

## License

MIT — see [LICENSE](LICENSE).
