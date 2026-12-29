"""Forecast each asset's price for the next month, one line per method, into predictions/<asset>.json.

Then draw the charts with:  npm --prefix charts run render
"""

import json
from datetime import datetime, timezone
from pathlib import Path

from forecast import ASSETS, forecast, load_close

HISTORY_POINTS = 45  # closing prices shown before the forecast
OUT_DIR = Path(__file__).parent / "predictions"


def main():
    OUT_DIR.mkdir(exist_ok=True)
    for asset, cfg in ASSETS.items():
        close = load_close(cfg["symbol"])
        pred = forecast(close, cfg["month"], cfg["freq"])
        out = {
            "asset": asset,
            "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "history": [[str(d.date()), round(float(p), 2)] for d, p in close.tail(HISTORY_POINTS).items()],
            "forecasts": {
                method: [[str(d.date()), round(float(p), 2)] for d, p in line.items()]
                for method, line in pred.items()
            },
        }
        (OUT_DIR / f"{asset.lower()}.json").write_text(json.dumps(out) + "\n")
        ends = ", ".join(f"{method} {line[-1][1]}" for method, line in out["forecasts"].items())
        print(f"{asset}: {out['history'][-1][1]} -> {ends}")


if __name__ == "__main__":
    main()
