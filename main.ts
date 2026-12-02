// Breakout-120 Trailing-Stop-125: a BTC trend bot for agent-fun/bars-replay/v1.
//
// Idea, in plain words: on 1-minute bars the pool's price is mostly noise (a
// typical bar moves ~7 bps) while a full round trip costs ~30 bps in fee,
// slippage and price impact, so trading often just bleeds. This bot therefore
// trades rarely and only on a strong trend signal, then rides the trend until
// it clearly turns.
//
//   Entry: the close breaks above the highest close of the previous 120 bars
//          (a 2-hour breakout). The whole cash balance is spent, one order.
//   Exit:  a trailing stop 125 bps below the highest close seen since entry.
//          The whole position is sold in one order.
//   Cool-down: after a stop-out, no re-entry for 120 bars, so a choppy
//          stretch cannot trigger a fresh breakout buy on every bounce.
//
// The bot is deterministic: every computation is integer (bigint) arithmetic
// on the bars the harness sends. It never reads the wall clock, the
// environment, or any randomness. History comes only from the batches it is
// sent, so a missing bar simply adds no history. During warm-up batches it
// builds history and sends no orders.
//
// On the published dev window this design made about +$34 on $1,000 (2 trades,
// max drawdown about -1.5%), against about +$25 for buy-and-hold and deep
// losses for fast EMA crosses, which whipsaw on 1-minute noise.

import { runBars } from "./vendor/makefun-bars.ts";
import type { BarsState, Batch, OrderInput } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";

// How many past closes define the breakout high.
const LOOKBACK_BARS = 120;
// Trailing stop distance, in basis points below the peak close since entry.
const STOP_BPS = 125;
// Bars to wait after a stop-out before a new entry is allowed.
const COOLDOWN_BARS = 120;
// Orders are rejected when the fill would move more than this from the
// latest close. One minute's move is rarely past ~55 bps on this pool, so
// 150 bps leaves room for a normal gap while refusing a wild chase.
const MAX_SLIPPAGE_BPS = 150;

// Rolling window of the closes seen so far (oldest first, at most
// LOOKBACK_BARS entries). Only bars the harness actually sent are recorded.
const closes: bigint[] = [];
// Highest close since the current position was entered, 0n while flat.
let peakClose = 0n;
// Bars left of the post-stop-out cool-down, 0 when entries are allowed.
let cooldown = 0;

function recordClose(close: bigint): void {
  closes.push(close);
  if (closes.length > LOOKBACK_BARS) closes.shift();
}

function highestClose(): bigint {
  let hi = 0n;
  for (const c of closes) if (c > hi) hi = c;
  return hi;
}

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  const bar = batch.bars.find((b) => b.symbol === SYMBOL);
  // A minute with no CBBTC bar carries no new information: hold still.
  if (bar === undefined) return [];

  const close = BigInt(bar.c);
  const holding = state.positions.has(SYMBOL);

  // A stop-out leaves the peak behind; a rejected buy does the same.
  if (!holding) peakClose = 0n;

  if (state.warmingUp) {
    recordClose(close);
    return [];
  }

  let orders: OrderInput[] = [];

  if (!holding) {
    // Enter on a 2-hour breakout, once the cool-down has run out. Size is
    // the whole cash balance, capped at the weight room the caps allow, so
    // the order stays valid even where max_weight_bps is below 100%.
    if (
      cooldown === 0 &&
      closes.length >= LOOKBACK_BARS &&
      close > highestClose()
    ) {
      peakClose = close;
      const room = state.weightRoom(SYMBOL);
      const notional = state.cash < room ? state.cash : room;
      if (notional >= 1_000_000n) {
        orders = [
          {
            side: "buy",
            symbol: SYMBOL,
            notional_quote_units: notional,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
    }
  } else {
    // Ride the trend; sell everything on a 125 bps pullback from the peak.
    if (close > peakClose) peakClose = close;
    const stopLine = (peakClose * BigInt(10_000 - STOP_BPS)) / 10_000n;
    if (close < stopLine) {
      const qty = state.positions.get(SYMBOL)?.qty ?? 0n;
      if (qty > 0n) {
        cooldown = COOLDOWN_BARS;
        orders = [
          {
            side: "sell",
            symbol: SYMBOL,
            qty,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
    }
  }

  recordClose(close);
  if (cooldown > 0) cooldown -= 1;
  return orders;
}

await runBars({ onBatch });
