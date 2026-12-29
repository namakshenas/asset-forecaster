// Chart definitions shared by the interactive page (index.html) and the static SVGs (render.js).

// No quotes in here: ECharts copies this into SVG attributes unescaped, and a quote breaks the file.
const FONT = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';

export const ASSETS = [
  { id: 'btc', name: 'Bitcoin' },
  { id: 'eth', name: 'Ethereum' },
  { id: 'gold', name: 'Gold' },
  { id: 'silver', name: 'Silver' },
  { id: 'brent', name: 'Brent crude' },
];

export const THEMES = {
  light: { surface: '#ffffff', ink: '#191919', muted: '#666666', grid: '#ececec', wash: 'rgba(25,25,25,0.035)' },
  dark: { surface: '#191919', ink: '#efefef', muted: '#9c9c9c', grid: '#303030', wash: 'rgba(255,255,255,0.045)' },
};

// One hue for the forecast; the second is only used to tell the two backtest horizons apart.
const BLUE = { light: '#257de0', dark: '#338ced' };
const ORANGE = { light: '#f47230', dark: '#e76624' };
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

export function money(value) {
  const digits = Math.abs(value) < 1000 ? 2 : 0;
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const axisMoney = (v) => (v >= 10000 ? `$${+(v / 1000).toFixed(1)}K` : `$${v.toLocaleString('en-US')}`);
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const range = (row, level) => `${money(row[`lo${level}`])} to ${money(row[`hi${level}`])}`;

function tooltip(data, theme, blue) {
  const actual = new Map(data.history);
  const forecast = new Map(data.forecast.map((row) => [row.date, row]));
  return {
    trigger: 'axis',
    backgroundColor: theme.surface,
    borderColor: theme.grid,
    textStyle: { color: theme.ink, fontFamily: FONT, fontSize: 13 },
    axisPointer: { type: 'line', lineStyle: { color: theme.muted, width: 1, type: 'solid' } },
    formatter(params) {
      const date = params[0].value[0];
      const row = forecast.get(date);
      const lines = row
        ? [[blue, 2, money(row.center), 'middle'], [alpha(blue, 0.45), 8, range(row, 80), '80% range'], [alpha(blue, 0.2), 8, range(row, 95), '95% range']]
        : [[theme.ink, 2, money(actual.get(date)), 'close']];
      const box = document.createElement('div');
      const title = box.appendChild(document.createElement('div'));
      title.textContent = day(date);
      title.style.cssText = `color:${theme.muted};margin-bottom:4px`;
      for (const [color, height, text, label] of lines) {
        const line = box.appendChild(document.createElement('div'));
        line.style.cssText = 'display:flex;align-items:center;gap:8px;line-height:1.6';
        line.appendChild(document.createElement('span')).style.cssText = `width:14px;height:${height}px;border-radius:1px;background:${color}`;
        const value = line.appendChild(document.createElement('strong'));
        value.textContent = text;
        value.style.cssText = 'font-weight:600;font-variant-numeric:tabular-nums';
        const name = line.appendChild(document.createElement('span'));
        name.textContent = label;
        name.style.color = theme.muted;
      }
      return box;
    },
  };
}

// A band is two stacked lines: an invisible one at the bottom edge and a filled one for the height.
function band(name, rows, level, color) {
  const base = {
    name, type: 'line', stack: name, stackStrategy: 'all', showSymbol: false, silent: true,
    color, lineStyle: { opacity: 0 }, emphasis: { disabled: true },
  };
  return [
    { ...base, data: rows.map((r) => [r.date, r[`lo${level}`]]) },
    { ...base, data: rows.map((r) => [r.date, r[`hi${level}`] - r[`lo${level}`]]), areaStyle: { color, opacity: 1 } },
  ];
}

export function forecastOption(data, name, mode, { interactive = false } = {}) {
  const theme = THEMES[mode];
  const blue = BLUE[mode];
  const [lastDate, last] = data.history.at(-1);
  const end = data.forecast.at(-1);
  // Start the fan at the last close so it opens out from the known price.
  const rows = [{ date: lastDate, center: last, lo80: last, hi80: last, lo95: last, hi95: last }, ...data.forecast];
  const LINE_KEY = 'path://M0,0L18,0L18,2L0,2Z';

  return {
    animation: interactive,
    backgroundColor: theme.surface,
    textStyle: { fontFamily: FONT },
    title: {
      text: name,
      subtext: `Last close ${money(last)} on ${day(lastDate)}. 80% range for ${day(end.date)}: ${range(end, 80)}.`,
      left: 20, top: 16, itemGap: 6,
      textStyle: { color: theme.ink, fontSize: 20, fontWeight: 600 },
      subtextStyle: { color: theme.muted, fontSize: 13 },
    },
    legend: {
      data: [
        { name: 'Close', icon: LINE_KEY }, { name: 'Middle of forecast', icon: LINE_KEY },
        { name: '80% range', icon: 'roundRect', itemStyle: { color: alpha(blue, 0.38) } }, { name: '95% range', icon: 'roundRect' },
      ],
      left: 16, top: 76, itemWidth: 18, itemHeight: 10, itemGap: 20,
      textStyle: { color: theme.ink, fontSize: 13 },
      inactiveColor: theme.muted,
    },
    grid: { left: 24, right: 28, top: 124, bottom: interactive ? 72 : 24, containLabel: true },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: theme.grid } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        color: theme.muted, fontSize: 12, hideOverlap: true,
        formatter: { year: '{MMM} {d}', month: '{MMM} {d}', day: '{MMM} {d}' },
      },
    },
    yAxis: {
      type: 'value', scale: true,
      axisLabel: { color: theme.muted, fontSize: 12, formatter: axisMoney },
      splitLine: { lineStyle: { color: theme.grid, width: 1 } },
    },
    ...(interactive && {
      tooltip: tooltip(data, theme, blue),
      dataZoom: [
        { type: 'inside', filterMode: 'none' },
        {
          type: 'slider', filterMode: 'none', height: 22, bottom: 20, borderColor: 'transparent', brushSelect: false,
          backgroundColor: theme.wash, fillerColor: theme.wash,
          dataBackground: { lineStyle: { color: theme.muted, opacity: 0.4 }, areaStyle: { opacity: 0 } },
          selectedDataBackground: { lineStyle: { color: theme.muted }, areaStyle: { opacity: 0 } },
          handleStyle: { color: theme.surface, borderColor: theme.muted },
          moveHandleStyle: { color: theme.muted, opacity: 0.3 },
          textStyle: { color: theme.muted },
          labelFormatter: (v) => day(v),
        },
      ],
    }),
    series: [
      {
        name: 'Close', type: 'line', showSymbol: false, data: data.history, z: 4,
        color: theme.ink, lineStyle: { color: theme.ink, width: 2, cap: 'round', join: 'round' },
        markPoint: {
          silent: true, symbol: 'circle', symbolSize: 10, label: { show: false },
          itemStyle: { color: theme.ink, borderColor: theme.surface, borderWidth: 2 },
          data: [{ coord: [lastDate, last] }],
        },
      },
      ...band('95% range', rows, 95, alpha(blue, 0.16)),
      ...band('80% range', rows, 80, alpha(blue, 0.26)),
      {
        name: 'Middle of forecast', type: 'line', showSymbol: false, z: 3,
        data: rows.map((r) => [r.date, r.center]),
        color: blue, lineStyle: { color: blue, width: 2, cap: 'round', join: 'round' },
      },
    ],
  };
}

// rows: [{ name, week, month }], the share of real prices that landed inside the 80% range
export function backtestOption(rows, mode) {
  const theme = THEMES[mode];
  const bar = (name, key, color, ink) => ({
    name, type: 'bar', barWidth: 18, barGap: '15%', data: rows.map((r) => r[key]),
    itemStyle: { color, borderRadius: [0, 4, 4, 0] },
    label: { show: true, position: 'insideRight', distance: 8, color: ink, fontSize: 12, fontWeight: 600, formatter: (p) => `${Math.round(p.value)}%` },
  });
  const week = bar('One week ahead', 'week', BLUE[mode], '#ffffff');
  week.markLine = {
    silent: true, symbol: 'none',
    lineStyle: { color: theme.muted, width: 1.5, type: [6, 4] },
    label: { color: theme.muted, fontSize: 12, formatter: 'Target 80%', position: 'start' },
    data: [{ xAxis: 80 }],
  };
  return {
    animation: false,
    backgroundColor: theme.surface,
    textStyle: { fontFamily: FONT },
    title: {
      text: 'How often the real price landed inside the 80% range',
      subtext: `${rows[0].n} weekly forecasts per asset, each using only earlier prices`,
      left: 20, top: 16, itemGap: 6,
      textStyle: { color: theme.ink, fontSize: 18, fontWeight: 600 },
      subtextStyle: { color: theme.muted, fontSize: 13 },
    },
    legend: { left: 16, top: 74, itemWidth: 14, itemHeight: 10, itemGap: 20, icon: 'roundRect', textStyle: { color: theme.ink, fontSize: 13 } },
    grid: { left: 24, right: 40, top: 132, bottom: 20, containLabel: true },
    xAxis: {
      type: 'value', min: 0, max: 100,
      axisLabel: { color: theme.muted, formatter: '{value}%' },
      splitLine: { lineStyle: { color: theme.grid } },
    },
    yAxis: {
      type: 'category', inverse: true, data: rows.map((r) => r.name),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: theme.ink, fontSize: 13 },
    },
    series: [week, bar('One month ahead', 'month', ORANGE[mode], '#191919')],
  };
}
