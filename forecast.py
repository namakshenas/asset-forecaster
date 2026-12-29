"""One-month price forecasts from five fast statistical methods, one line each.

All of them work on log prices, so a forecast is a percentage move from the last close.
"""

import numpy as np
import pandas as pd
import yfinance as yf
from statsforecast.models import AutoARIMA, AutoCES, AutoETS, AutoTheta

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
START_DATE = "2018-01-01"
WINDOW = 504  # trading days each method is fitted on
TREND_DAYS = 63  # about three months of trading days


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


def _statsforecast(model):
    return lambda log_price, steps: model.forecast(log_price, steps)["mean"]


def _trend(log_price, steps):
    """Carry on a quarter of the average daily move of the last three months."""
    daily = (log_price[-1] - log_price[-1 - TREND_DAYS]) / TREND_DAYS
    return log_price[-1] + 0.25 * daily * np.arange(1, steps + 1)


METHODS = {
    "ETS": _statsforecast(AutoETS(model="ZZN")),
    "Theta": _statsforecast(AutoTheta()),
    "ARIMA": _statsforecast(AutoARIMA(seasonal=False)),
    "CES": _statsforecast(AutoCES(model="N")),
    "Trend": _trend,
}


def forecast(close, steps, freq):
    """DataFrame indexed by future date with one price column per method."""
    log_price = np.log(close.to_numpy(dtype=float))[-WINDOW:]
    dates = pd.date_range(close.index[-1], periods=steps + 1, freq=freq)[-steps:]
    return pd.DataFrame({name: np.exp(method(log_price, steps)) for name, method in METHODS.items()}, index=dates)
