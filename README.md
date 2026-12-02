# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Zentium-404/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Zentium-404/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token-radar analyzes sealed DefiLlama snapshots to score pre-token protocols using a comparable-valuation model. The scoring engine considers TVL base, 7-day growth, age maturity, category weight, and chain spread, applying a median mcap/TVL ratio derived from token-bearing peers within the same category.

The tool generates a ranked `board.json` and a comprehensive `dossier.json`. These power a dense dark dashboard featuring advanced filters, per-protocol detail views, and strategic farm plans. The entire process is fully deterministic.

## Run it
```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

## Files
- `main.ts`: Core scoring logic and processing engine.
- `board.json`: Ranked list of protocols.
- `dossier.json`: Detailed protocol analysis.
- `out/data.js`: Data source read by the dashboard.

<sub>Entered on [make.fun](https://make.fun/?ref=token-radar&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
