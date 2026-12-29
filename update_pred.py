"""Forecast each asset's price range for the next month into predictions/<asset>.json.

Then draw the charts with:  npm --prefix charts run render
"""

import json
from datetime import datetime, timezone
from pathlib import Path

from forecast import ASSETS, forecast, load_close

HISTORY_POINTS = 90  # closing prices shown before the forecast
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
            "forecast": [
                {"date": str(d.date()), **{k: round(float(v), 2) for k, v in row.items()}}
                for d, row in pred.iterrows()
            ],
        }
        (OUT_DIR / f"{asset.lower()}.json").write_text(json.dumps(out) + "\n")
        end = out["forecast"][-1]
        print(f"{asset}: {out['history'][-1][1]} -> {end['date']} 80% range {end['lo80']} to {end['hi80']}")


if __name__ == "__main__":
    main()
