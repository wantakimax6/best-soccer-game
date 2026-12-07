[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/wantakimax6/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/wantakimax6/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# SENJA LEAGUE

**SENJA LEAGUE — 5v5 street football under the Jakarta dusk: passes build Flow, full Flow unlocks The Zone, a slowed-time super strike.**

## The Hook

- **FLOW:** Every completed pass without losing possession builds the **Flow** meter. Losing the ball drains Flow.
- **THE ZONE:** At 100% Flow, the ball carrier enters **The Zone** — time slows down, screen edges ignite, and pressing `Space` or `C` unleashes a blazing curved **Super Strike**.

## Features

- **Jakarta Dusk ("Senja") Street Pitch:** Deep indigo sky, dusk orange horizon, skyline silhouettes, glowing Warung stalls (`KOPI SENJA`, `SATE BARA`, `BAKSO 5V5`, `ES JERUK`), string lights, parked motorbikes, reactive crowd, wet asphalt neon reflections, 2nd-half rain, and floodlights.
- **Complete 5v5 Rules:** Two 2-minute halves, kickoff, fence throw-ins, corners, goal kicks, fouls/free kicks, goal celebrations, and Golden Goal Extra Time if drawn in the Final.
- **SENJA CUP Tournament:** 4-team knockout bracket (`SENJA FC`, `RIVAL UNITED`, `BATAVIA SPARK`, `KOTA KINGS`) across 3 escalating AI tiers.
- **Broadcast HUD:** Top-left score bug with possession bar & match clock, top-right Flow meter + team stamina + fouls, bottom-center player card + controls, bottom-right 10-player mini pitch radar, crowd noise equalizer, and live commentary ticker + 3-event log.
- **Synthesized Web Audio:** Dynamic crowd swell, referee whistle, kicks, post clangs, goal roar, Zone shimmer, and rain ambience — zero external assets.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | `WASD` / `Arrow Keys` | Virtual Joystick |
| Pass | `X` / `J` | `PASS` |
| Shoot (hold to charge) | `C` / `K` | `SHOOT` |
| Tackle / Press | `V` / `L` | `TACKLE` |
| Sprint | `Shift` | `SPRINT` |
| The Zone Super Strike | `Space` | `THE ZONE` |
| Switch Player | `Q` / `Tab` | Auto-switch |
| Pause / Mute | `P` / `M` | `II` / `SFX` |

## Running Locally

```bash
node serve.ts
# Open http://localhost:8080
```

To build the competition dossier output:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](./LICENSE).
