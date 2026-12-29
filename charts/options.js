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

// Each method keeps its colour everywhere, whichever others are shown.
const METHOD_COLORS = {
  ETS: { light: '#257de0', dark: '#338ced' },
  Theta: { light: '#f47230', dark: '#e76624' },
  ARIMA: { light: '#00b894', dark: '#00a888' },
  CES: { light: '#f2a600', dark: '#d28e05' },
  Trend: { light: '#ee7fac', dark: '#e24d8b' },
};

export const methodColor = (method, mode) => (METHOD_COLORS[method] ?? { light: '#6a4ce2', dark: '#9887ef' })[mode];

export function money(value) {
  const digits = Math.abs(value) < 1000 ? 2 : 0;
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const axisMoney = (v) => (v >= 10000 ? `$${+(v / 1000).toFixed(1)}K` : `$${v.toLocaleString('en-US')}`);
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function tooltip(theme) {
  return {
    trigger: 'axis',
    backgroundColor: theme.surface,
    borderColor: theme.grid,
    textStyle: { color: theme.ink, fontFamily: FONT, fontSize: 13 },
    axisPointer: { type: 'line', lineStyle: { color: theme.muted, width: 1, type: 'solid' } },
    formatter(rows) {
      const box = document.createElement('div');
      const title = box.appendChild(document.createElement('div'));
      title.textContent = day(rows[0].value[0]);
      title.style.cssText = `color:${theme.muted};margin-bottom:4px`;
      // On the last close every line meets, so show just the close.
      const shown = rows[0].seriesName === 'Close' ? rows.slice(0, 1) : rows;
      for (const r of [...shown].sort((a, b) => b.value[1] - a.value[1])) {
        const row = box.appendChild(document.createElement('div'));
        row.style.cssText = 'display:flex;align-items:center;gap:8px;line-height:1.6';
        const key = row.appendChild(document.createElement('span'));
        key.style.cssText = `width:14px;height:2px;border-radius:1px;background:${r.color}`;
        const value = row.appendChild(document.createElement('strong'));
        value.textContent = money(r.value[1]);
        value.style.cssText = 'font-weight:600;font-variant-numeric:tabular-nums';
        const name = row.appendChild(document.createElement('span'));
        name.textContent = r.seriesName;
        name.style.color = theme.muted;
      }
      return box;
    },
  };
}

export function forecastOption(data, name, mode, { interactive = false } = {}) {
  const theme = THEMES[mode];
  const methods = Object.keys(data.forecasts);
  const [lastDate, lastPrice] = data.history.at(-1);
  const horizonEnd = data.forecasts[methods[0]].at(-1)[0];
  // Start every line at the last close so they fan out from the known price.
  const path = (method) => [[lastDate, lastPrice], ...data.forecasts[method]];
  const line = (color, width) => ({ color, width, cap: 'round', join: 'round' });

  return {
    animation: interactive,
    backgroundColor: theme.surface,
    textStyle: { fontFamily: FONT },
    title: {
      text: name,
      subtext: `Last close ${money(lastPrice)} on ${day(lastDate)}. Legend shows each method's price on ${day(horizonEnd)}.`,
      left: 20, top: 16, itemGap: 6,
      textStyle: { color: theme.ink, fontSize: 20, fontWeight: 600 },
      subtextStyle: { color: theme.muted, fontSize: 13 },
    },
    legend: {
      data: ['Close', ...methods],
      left: 16, top: 78, itemWidth: 18, itemHeight: 2, itemGap: 20, icon: 'rect',
      textStyle: { color: theme.ink, fontSize: 13 },
      inactiveColor: theme.muted,
      formatter: (s) => (s === 'Close' ? s : `${s}  ${money(data.forecasts[s].at(-1)[1])}`),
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
      tooltip: tooltip(theme),
      dataZoom: [
        { type: 'inside' },
        {
          type: 'slider', height: 22, bottom: 20, borderColor: 'transparent', brushSelect: false,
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
        name: 'Close', type: 'line', showSymbol: false, data: data.history,
        color: theme.ink, lineStyle: line(theme.ink, 2.5), z: 4,
        markArea: {
          silent: true, itemStyle: { color: theme.wash },
          label: { color: theme.muted, fontSize: 12, position: 'insideTopLeft', distance: 8 },
          data: [[{ name: 'Forecast', xAxis: lastDate }, { xAxis: horizonEnd }]],
        },
        markPoint: {
          silent: true, symbol: 'circle', symbolSize: 10, label: { show: false },
          itemStyle: { color: theme.ink, borderColor: theme.surface, borderWidth: 2 },
          data: [{ coord: [lastDate, lastPrice] }],
        },
      },
      ...methods.map((method) => ({
        name: method, type: 'line', showSymbol: false, data: path(method),
        color: methodColor(method, mode), lineStyle: line(methodColor(method, mode), 2),
        emphasis: { focus: 'series', lineStyle: { width: 3 } },
      })),
    ],
  };
}

// rows: [{ name, n, week, month }], the average miss as a share of the price
export function backtestOption(rows, mode) {
  const theme = THEMES[mode];
  const bar = (name, key, color, ink) => ({
    name, type: 'bar', barWidth: 18, barGap: '15%', data: rows.map((r) => r[key]),
    itemStyle: { color, borderRadius: [0, 4, 4, 0] },
    label: { show: true, position: 'insideRight', distance: 8, color: ink, fontSize: 12, fontWeight: 600, formatter: (p) => `${p.value.toFixed(1)}%` },
  });
  return {
    animation: false,
    backgroundColor: theme.surface,
    textStyle: { fontFamily: FONT },
    title: {
      text: 'How far each method was from the real price, on average',
      subtext: `${rows[0].n.toLocaleString('en-US')} past forecasts per bar across 5 assets. Shorter is better.`,
      left: 20, top: 16, itemGap: 6,
      textStyle: { color: theme.ink, fontSize: 18, fontWeight: 600 },
      subtextStyle: { color: theme.muted, fontSize: 13 },
    },
    legend: { left: 16, top: 74, itemWidth: 14, itemHeight: 10, itemGap: 20, icon: 'roundRect', textStyle: { color: theme.ink, fontSize: 13 } },
    grid: { left: 24, right: 40, top: 112, bottom: 20, containLabel: true },
    xAxis: {
      type: 'value', min: 0,
      axisLabel: { color: theme.muted, formatter: '{value}%' },
      splitLine: { lineStyle: { color: theme.grid } },
    },
    yAxis: {
      type: 'category', inverse: true, data: rows.map((r) => r.name),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: theme.ink, fontSize: 13 },
    },
    series: [
      bar('One week ahead', 'week', METHOD_COLORS.ETS[mode], '#ffffff'),
      bar('One month ahead', 'month', METHOD_COLORS.Theta[mode], '#191919'),
    ],
  };
}
