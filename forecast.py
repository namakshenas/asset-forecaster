"""Range forecast: an ETS centre line with 80% and 95% price bands.

The centre is an exponential-smoothing (ETS) model on log prices. The bands come from recent
volatility, scaled so that they would have held the right share of past moves for that asset.
"""

import numpy as np
import pandas as pd
import yfinance as yf
from statsforecast.models import AutoETS

# steps_per_week / steps_per_month count trading days: crypto trades daily, futures on weekdays.
_DAILY = {"freq": "D", "week": 7, "month": 30}
_WEEKDAYS = {"freq": "B", "week": 5, "month": 21}
ASSETS = {
    "BTC": {"symbol": "BTC-USD", **_DAILY},
    "ETH": {"symbol": "ETH-USD", **_DAILY},
    "GOLD": {"symbol": "GC=F", **_WEEKDAYS},
    "SILVER": {"symbol": "SI=F", **_WEEKDAYS},
    "BRENT": {"symbol": "BZ=F", **_WEEKDAYS},
}
LEVELS = (80, 95)
START_DATE = "2018-01-01"
WINDOW = 504  # trading days used for the centre line and the long-run volatility


def load_close(symbol):
    """Daily closing prices, completed days only."""
    close = yf.download(symbol, start=START_DATE, progress=False, auto_adjust=True)["Close"]
    if isinstance(close, pd.DataFrame):
        close = close.iloc[:, 0]
    close = close.dropna()
    today = pd.Timestamp.now(tz="UTC").tz_localize(None).normalize()
    close = close[close.index < today]
    if len(close) < 2 * WINDOW:
        raise RuntimeError(f"Only {len(close)} prices returned for {symbol}")
    return close


def volatility(log_price):
    """Daily volatility on each date: half recent (weighted to the last month or so), half long-run."""
    squared = log_price.diff() ** 2
    recent = squared.ewm(alpha=0.03, min_periods=60).mean()
    long_run = squared.rolling(WINDOW, min_periods=WINDOW // 2).mean()
    return np.sqrt((recent + long_run) / 2)


def band_widths(log_price, steps):
    """Half-width of each band in log price, for 1..steps days ahead: {level: array}."""
    vol = volatility(log_price)
    widths = {level: np.empty(steps) for level in LEVELS}
    for h in range(1, steps + 1):
        # Past h-day moves, measured in units of what volatility suggested at the time.
        moves = ((log_price.shift(-h) - log_price).abs() / (vol * np.sqrt(h))).dropna()
        for level in LEVELS:
            widths[level][h - 1] = moves.quantile(level / 100) * vol.iloc[-1] * np.sqrt(h)
    return {level: np.maximum.accumulate(w) for level, w in widths.items()}


def forecast(close, steps, freq):
    """DataFrame indexed by future date with columns center, lo80, hi80, lo95, hi95."""
    log_price = np.log(close)
    center = AutoETS(model="ZZN").forecast(log_price.to_numpy()[-WINDOW:], steps)["mean"]
    out = {"center": np.exp(center)}
    for level, width in band_widths(log_price, steps).items():
        out[f"lo{level}"] = np.exp(center - width)
        out[f"hi{level}"] = np.exp(center + width)
    dates = pd.date_range(close.index[-1], periods=steps + 1, freq=freq)[-steps:]
    return pd.DataFrame(out, index=dates)
