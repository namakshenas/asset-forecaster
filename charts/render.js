// Renders the README charts as SVG, in light and dark. Run: npm --prefix charts run render
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import * as echarts from 'echarts';
import { ASSETS, backtestOption, forecastOption } from './options.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function save(path, option, width, height) {
  const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height });
  chart.setOption(option);
  writeFileSync(new URL(path, root), chart.renderToSVGString() + '\n');
  chart.dispose();
  console.log(`Wrote ${path}`);
}

function backtestRows() {
  const file = readdirSync(new URL('backtests/', root)).filter((f) => /^range_.*\.csv$/.test(f)).sort().at(-1);
  if (!file) return [];
  const [header, ...lines] = read(`backtests/${file}`).trim().split(/\r?\n/).map((l) => l.split(','));
  const records = lines.map((l) => Object.fromEntries(header.map((h, i) => [h, l[i]])));
  const inside = (group) => (100 * group.filter((r) => +r.lo80 <= +r.actual && +r.actual <= +r.hi80).length) / group.length;
  return ASSETS.map(({ id, name }) => {
    const [week, month] = ['week', 'month'].map((h) => records.filter((r) => r.asset === id.toUpperCase() && r.horizon === h));
    return { name, n: week.length, week: inside(week), month: inside(month) };
  });
}

const rows = backtestRows();
for (const mode of ['light', 'dark']) {
  for (const { id, name } of ASSETS) {
    save(`predictions/${id}-${mode}.svg`, forecastOption(JSON.parse(read(`predictions/${id}.json`)), name, mode), 1000, 520);
  }
  if (rows.length) save(`backtests/range-${mode}.svg`, backtestOption(rows, mode), 1000, 440);
}
