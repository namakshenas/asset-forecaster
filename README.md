# One-month price ranges

Daily forecasts of where Bitcoin, Ethereum, gold, silver and Brent crude are likely to be over the next month. GitHub Actions updates them every day.

Each chart shows a range, not a prediction of direction. The real price should land inside the darker band about 80% of the time, and inside the lighter band about 95% of the time.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/btc-dark.svg">
  <img alt="Bitcoin closing price and one-month forecast range" src="predictions/btc-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/eth-dark.svg">
  <img alt="Ethereum closing price and one-month forecast range" src="predictions/eth-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/gold-dark.svg">
  <img alt="Gold closing price and one-month forecast range" src="predictions/gold-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/silver-dark.svg">
  <img alt="Silver closing price and one-month forecast range" src="predictions/silver-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/brent-dark.svg">
  <img alt="Brent crude closing price and one-month forecast range" src="predictions/brent-light.svg">
</picture>

## How well do the ranges hold?

Tested on four years of weekly forecasts (October 2022 to November 2026), 209 per asset, each made using only the prices known at the time:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="backtests/range-dark.svg">
  <img alt="Share of real prices inside the 80% range, by asset" src="backtests/range-light.svg">
</picture>

| | Inside the 80% range | Inside the 95% range |
|---|---|---|
| One week ahead | 80% | 95% |
| One month ahead | 77% | 95% |

**The blue middle line is not a signal.** It got the direction right about half the time, and its error was about the same as assuming the price stays put. Use the bands to judge how far the price could move.

Full results per asset are in [backtests](backtests).

## How it works

1. **Middle line:** an exponential-smoothing model (ETS, from [statsforecast](https://github.com/Nixtla/statsforecast)) fitted to the last 504 trading days. It is often close to flat, which is what the data supports.
2. **Volatility:** how much the price has been moving each day, averaging a recent estimate with a two-year one.
3. **Band width:** for each number of days ahead, the bands are scaled so they would have held 80% and 95% of that asset's own past moves.

Bitcoin and Ethereum are forecast for every day, the others for weekdays. Prices come from Yahoo Finance, and only completed days are used.

This project used to train five neural networks per asset. In a 52-week test their one-week price errors were 41% to 65% larger than assuming no change ([results](backtests/backtest_2026-06-21_21-08-04.csv)), so they were replaced.

The ranges describe past behaviour and can fail in a crisis. This is not financial advice.

## Running it yourself

You need [uv](https://docs.astral.sh/uv/) and Node.js.

```bash
uv sync
uv run python update_pred.py      # write predictions/*.json
npm --prefix charts ci
npm --prefix charts run render    # draw the charts above
uv run python backtest.py         # optional: repeat the test
```

For the interactive charts, run `python -m http.server` in this folder and open http://localhost:8000.
