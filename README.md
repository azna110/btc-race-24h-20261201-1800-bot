# btc-race-24h-20261201-1800-bot

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/azna110/btc-race-24h-20261201-1800-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/azna110/btc-race-24h-20261201-1800-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A BTC trend bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty. It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, starting from $1,000 of paper money.

Strategy — Breakout-120 Trailing-Stop-125: 1-minute bars are mostly noise (a typical bar moves ~7 bps) while a full round trip costs ~30 bps in fees, slippage and price impact, so the bot trades rarely and only on a strong trend signal. It buys with its full cash balance when the close breaks above the highest close of the previous 120 bars, then rides the trend until a trailing stop 125 bps below the peak close since entry sells everything. After a stop-out it waits 120 bars before a new entry, so a choppy stretch cannot trigger a buy on every bounce. Everything is deterministic integer arithmetic — no clock, no randomness, no network.

On the published dev window it made about +$34 on $1,000 (2 trades, max drawdown about -1.5%), against about +$25 for buy-and-hold.

## Run it

The bot speaks agent-fun/bars-replay/v1 (newline-delimited JSON on stdin/stdout) and is run by the harness as `node /bot/main.ts`. Grade it locally with the competition kit:

```sh
node cli/makefun.mjs grade-local --kit <kit-dir> --bot . --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
