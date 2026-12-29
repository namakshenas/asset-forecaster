# One-month price forecasts

Daily one-month forecasts for Bitcoin, Ethereum, gold, silver and Brent crude from five fast statistical methods, one line each. GitHub Actions updates them every day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/btc-dark.svg">
  <img alt="Bitcoin closing price and one-month forecasts" src="predictions/btc-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/eth-dark.svg">
  <img alt="Ethereum closing price and one-month forecasts" src="predictions/eth-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/gold-dark.svg">
  <img alt="Gold closing price and one-month forecasts" src="predictions/gold-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/silver-dark.svg">
  <img alt="Silver closing price and one-month forecasts" src="predictions/silver-light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="predictions/brent-dark.svg">
  <img alt="Brent crude closing price and one-month forecasts" src="predictions/brent-light.svg">
</picture>

## Which line should I trust?

None of them on its own. This is how far each method was from the real price over four years of weekly forecasts (October 2022 to November 2026), each made using only the prices known at the time:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="backtests/methods-dark.svg">
  <img alt="Average miss of each method, one week and one month ahead" src="backtests/methods-light.svg">
</picture>

The methods are about equally accurate, and none beat "No change", which just assumes the price stays at the last close. They called the direction right 50% to 55% of the time, close to a coin flip. Full results are in [backtests](backtests).

## The methods

- **ETS**: exponential smoothing, which weights recent prices most. Often close to flat.
- **Theta**: combines a long-run trend with exponential smoothing.
- **ARIMA**: projects from the pattern in recent daily moves.
- **CES**: complex exponential smoothing, a more flexible version of ETS that can follow trends.
- **Trend**: carries on a quarter of the average daily move of the last three months.

The first four come from [statsforecast](https://github.com/Nixtla/statsforecast). Each is fitted to the last 504 trading days. Bitcoin and Ethereum are forecast for every day, the others for weekdays. Prices come from Yahoo Finance, and only completed days are used.

This project used to train five neural networks per asset. In a 52-week test their one-week price errors were 41% to 65% larger than assuming no change ([results](backtests/backtest_2026-06-21_21-08-04.csv)), so they were replaced.

This is not financial advice.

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
