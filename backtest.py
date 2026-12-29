"""Weekly walk-forward backtest of every forecasting method (run manually, not part of CI).

Each week over the last few years, forecast using only the prices known at that point, then
compare with what happened one week and one month later. Writes to backtests/:
  methods_<date>.csv  every forecast and outcome
  methods_<date>.md   summary per asset

Usage:  python backtest.py
"""

from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

import pandas as pd

from forecast import ASSETS, METHODS, forecast, load_close

YEARS = 4
BASELINE = "No change"  # assume the price stays at the last close
FLAT = 0.001  # a forecast moving less than 0.1% is not counted as a direction call
OUT_DIR = Path(__file__).parent / "backtests"


def backtest_asset(asset):
    cfg = ASSETS[asset]
    close = load_close(cfg["symbol"])
    last_origin = len(close) - 1 - cfg["month"]
    first_origin = last_origin - YEARS * 52 * cfg["week"]
    rows = []
    for i in range(first_origin, last_origin + 1, cfg["week"]):
        pred = forecast(close.iloc[: i + 1], cfg["month"], cfg["freq"])
        for horizon in ("week", "month"):
            step = cfg[horizon]
            for method, price in {**pred.iloc[step - 1], BASELINE: close.iloc[i]}.items():
                rows.append({
                    "asset": asset, "date": close.index[i].date(), "horizon": horizon, "method": method,
                    "last": close.iloc[i], "forecast": price, "actual": close.iloc[i + step],
                })
    return pd.DataFrame(rows)


def summarize(rows):
    """Per horizon and method: average miss, error against no change, and direction."""
    move = rows["forecast"] / rows["last"] - 1
    actual = rows["actual"] / rows["last"] - 1
    rows = rows.assign(
        miss=100 * (move - actual).abs(),
        right=((move > 0) == (actual > 0)).where(move.abs() >= FLAT).astype(float),
    )
    out = rows.groupby(["horizon", "method"]).agg(
        n=("miss", "size"), miss=("miss", "mean"), calls=("right", "count"), direction=("right", "mean"))
    # Compare within each asset first, so volatile assets don't dominate.
    by_asset = rows.groupby(["horizon", "method", "asset"])["miss"].mean().unstack("method")
    ratio = by_asset.div(by_asset[BASELINE], axis=0).groupby("horizon").mean().stack()
    out["relative"] = ratio.reindex(out.index)
    return out


def write_report(rows, path):
    lines = [
        "# Forecast method backtest", "",
        f"- One forecast per week per asset, {rows['date'].min()} to {rows['date'].max()}, using only earlier prices.",
        "- Average miss: how far the forecast was from the real price, as a share of the price.",
        "- Error vs no change: below 1.00 beats assuming the price stays at the last close.",
        "- Direction right: only counts forecasts that move at least 0.1%; the number of such calls is in brackets.",
        "- Monthly forecasts are made weekly, so neighbouring ones overlap and are not independent.", "",
    ]
    table = summarize(rows)
    for horizon in ("week", "month"):
        lines += [f"## One {horizon} ahead", "", "| Method | Average miss | Error vs no change | Direction right |", "|---|---|---|---|"]
        for method in [*METHODS, BASELINE]:
            r = table.loc[(horizon, method)]
            direction = f"{100 * r['direction']:.0f}% ({r['calls']:.0f})" if r["calls"] else "-"
            lines.append(f"| {method} | {r['miss']:.1f}% | {r['relative']:.2f} | {direction} |")
        lines.append("")
    path.write_text("\n".join(lines))


if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=len(ASSETS)) as pool:
        rows = pd.concat(pool.map(backtest_asset, ASSETS), ignore_index=True)
    OUT_DIR.mkdir(exist_ok=True)
    out = OUT_DIR / f"methods_{date.today()}.csv"
    rows.to_csv(out, index=False, float_format="%.4f")
    write_report(rows, out.with_suffix(".md"))
    print(out.with_suffix(".md").read_text())
