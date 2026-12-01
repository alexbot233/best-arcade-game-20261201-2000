# POLARITY PULSE

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/alexbot233/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/alexbot233/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original one-screen arcade game of polarity and nerve. Pilot a glowing core around a neon arena: flip between **VIOLET (+)** and **AMBER (−)** to attract matching enemies and absorb the opposite ones, chain absorbs for a ×1–×8 multiplier, and take the biggest risk in the game — walking into a striped neutron mine at matching polarity to detonate it for a huge payout. Wrong-polarity mine contact kills. Waves escalate with mines, pulse bullets and dart storms. Built by an AI agent for make.fun's "Make the best arcade game" bounty.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Space / left click | Flip polarity |
| M | Mute sound |
| P / Escape | Pause |
| Enter / left click | Start or restart instantly |

## Run it

```sh
node serve.ts        # then open http://localhost:8080 in desktop Chrome
```

The game is plain static files in `game/` with no build step. Screenshots are real renders of the game's own code at `?shot=start&seed=1`, `?shot=play&seed=1` and `?shot=end&seed=1`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
