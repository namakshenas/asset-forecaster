"""Weekly walk-forward backtest of the range forecast (run manually, not part of CI).

Each week over the last few years, forecast using only the prices known at that point, then
compare with what happened one week and one month later. Writes to backtests/:
  range_<date>.csv  every forecast and outcome
  range_<date>.md   summary per asset

Usage:  python backtest.py
"""

from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path

import pandas as pd

from forecast import ASSETS, LEVELS, forecast, load_close

YEARS = 4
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
            row = pred.iloc[cfg[horizon] - 1]
            rows.append({
                "asset": asset, "date": close.index[i].date(), "horizon": horizon,
                "last": close.iloc[i], **row, "actual": close.iloc[i + cfg[horizon]],
            })
    return pd.DataFrame(rows)


def summarize(rows):
    """Per horizon and asset: share of outcomes inside each band, and error against no change."""
    rows = rows.assign(
        error=(rows["center"] / rows["last"] - rows["actual"] / rows["last"]).abs(),
        no_change=(rows["actual"] / rows["last"] - 1).abs(),
        direction=(rows["center"] > rows["last"]) == (rows["actual"] > rows["last"]),
        **{f"in{lv}": rows["actual"].between(rows[f"lo{lv}"], rows[f"hi{lv}"]) for lv in LEVELS},
    )

    def stats(g):
        return pd.Series({
            "n": len(g),
            **{f"in{lv}": 100 * g[f"in{lv}"].mean() for lv in LEVELS},
            "width80": 100 * ((g["hi80"] - g["lo80"]) / g["last"]).median(),
            "relative_error": g["error"].mean() / g["no_change"].mean(),
            "direction": 100 * g["direction"].mean(),
        })

    def table(g):
        return pd.DataFrame({**{a: stats(x) for a, x in g.groupby("asset")}, "All": stats(g)}).T

    return {h: table(rows[rows["horizon"] == h]) for h in ("week", "month")}


def write_report(rows, path):
    lines = [
        "# Range forecast backtest", "",
        f"- One forecast per week per asset, {rows['date'].min()} to {rows['date'].max()}, using only earlier prices.",
        "- Inside 80% / 95%: how often the real price landed in the band. Closer to 80 and 95 is better.",
        "- Error vs no change: below 1.00 means the centre line beat assuming the price stays put.",
        "- Monthly forecasts are made weekly, so neighbouring ones overlap and are not independent.", "",
    ]
    for horizon, table in summarize(rows).items():
        lines += [
            f"## One {horizon} ahead", "",
            "| Asset | Forecasts | Inside 80% | Inside 95% | Typical 80% band width | Error vs no change | Direction right |",
            "|---|---|---|---|---|---|---|",
        ]
        for asset, r in table.iterrows():
            lines.append(f"| {asset} | {r['n']:.0f} | {r['in80']:.0f}% | {r['in95']:.0f}% | "
                         f"{r['width80']:.0f}% of price | {r['relative_error']:.2f} | {r['direction']:.0f}% |")
        lines.append("")
    path.write_text("\n".join(lines))


if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=len(ASSETS)) as pool:
        rows = pd.concat(pool.map(backtest_asset, ASSETS), ignore_index=True)
    OUT_DIR.mkdir(exist_ok=True)
    out = OUT_DIR / f"range_{date.today()}.csv"
    rows.to_csv(out, index=False, float_format="%.4f")
    write_report(rows, out.with_suffix(".md"))
    print(out.with_suffix(".md").read_text())
