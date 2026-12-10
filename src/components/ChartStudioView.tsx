import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { MetricKey, OrderSummary, ProductStats, SaleRecord } from '../types/sales';
import {
  PAYMENT_COLORS,
  SERIES_PALETTE,
  type StudioBreakdownBy,
  type StudioGroupBy,
  type StudioSortOrder,
  computeMatrixHeatmap,
  computeStudioData,
  formatCurrency,
  formatCurrencyCompact,
  formatPercent,
} from '../utils/analytics';

interface ChartStudioViewProps {
  records: SaleRecord[];
  productStats: ProductStats[];
  fullOrderMap: Map<string, OrderSummary>;
  isDark: boolean;
}

type StudioChartType =
  | 'bar'
  | 'horizontalBar'
  | 'area'
  | 'line'
  | 'donut'
  | 'treemap'
  | 'scatter'
  | 'heatmap';

interface StudioPreset {
  id: string;
  label: string;
  chartType: StudioChartType;
  groupBy: StudioGroupBy;
  metric: MetricKey;
  breakdownBy: StudioBreakdownBy;
  sortOrder: StudioSortOrder;
  heatmapRow?: 'product' | 'paymentMethod';
  heatmapCol?: 'dayOfWeek' | 'paymentMethod' | 'month';
}

const PRESETS: StudioPreset[] = [
  {
    id: 'product-payment-stack',
    label: 'Product × Payment Stack',
    chartType: 'horizontalBar',
    groupBy: 'product',
    metric: 'revenue',
    breakdownBy: 'paymentMethod',
    sortOrder: 'valueDesc',
  },
  {
    id: 'weekly-payment-trend',
    label: 'Weekly Payment Trend',
    chartType: 'area',
    groupBy: 'week',
    metric: 'revenue',
    breakdownBy: 'paymentMethod',
    sortOrder: 'labelAsc',
  },
  {
    id: 'weekday-heatmap',
    label: 'Product × Weekday Matrix',
    chartType: 'heatmap',
    groupBy: 'product',
    metric: 'revenue',
    breakdownBy: 'none',
    sortOrder: 'valueDesc',
    heatmapRow: 'product',
    heatmapCol: 'dayOfWeek',
  },
  {
    id: 'price-tier-donut',
    label: 'Price Tier Share',
    chartType: 'donut',
    groupBy: 'priceTier',
    metric: 'revenue',
    breakdownBy: 'none',
    sortOrder: 'valueDesc',
  },
  {
    id: 'price-volume-bubble',
    label: 'Price vs. Demand Bubble',
    chartType: 'scatter',
    groupBy: 'product',
    metric: 'revenue',
    breakdownBy: 'none',
    sortOrder: 'valueDesc',
  },
  {
    id: 'monthly-tier-lines',
    label: 'Monthly Price Tier Lines',
    chartType: 'line',
    groupBy: 'month',
    metric: 'revenue',
    breakdownBy: 'priceTier',
    sortOrder: 'labelAsc',
  },
  {
    id: 'basket-comparison',
    label: 'Single vs. Multi-Item',
    chartType: 'bar',
    groupBy: 'basketSize',
    metric: 'revenue',
    breakdownBy: 'paymentMethod',
    sortOrder: 'valueDesc',
  },
];

const CHART_TYPES: { id: StudioChartType; label: string }[] = [
  { id: 'bar', label: 'Vertical Bar' },
  { id: 'horizontalBar', label: 'Horizontal Bar' },
  { id: 'area', label: 'Area' },
  { id: 'line', label: 'Line' },
  { id: 'donut', label: 'Donut' },
  { id: 'treemap', label: 'Treemap' },
  { id: 'scatter', label: 'Bubble Scatter' },
  { id: 'heatmap', label: 'Matrix Heatmap' },
];

function getSeriesColor(key: string, idx: number): string {
  return PAYMENT_COLORS[key] ?? SERIES_PALETTE[idx % SERIES_PALETTE.length];
}

interface StudioTreemapNodeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  value?: number;
  index?: number;
  isCurrency?: boolean;
}

function StudioTreemapCell(props: StudioTreemapNodeProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    name = '',
    value = 0,
    index = 0,
    isCurrency = true,
  } = props;
  if (width < 4 || height < 4) return null;
  const fill = SERIES_PALETTE[index % SERIES_PALETTE.length];
  const showName = width > 68 && height > 34;
  const showVal = width > 68 && height > 52;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        fillOpacity={0.9}
        stroke="#ffffff"
        strokeWidth={2}
        rx={4}
      />
      {showName && (
        <text x={x + 10} y={y + 21} fill="#ffffff" fontSize={12} fontWeight={600}>
          {name.length > Math.floor((width - 16) / 6.5)
            ? `${name.slice(0, Math.max(4, Math.floor((width - 20) / 6.5)))}…`
            : name}
        </text>
      )}
      {showVal && (
        <text
          x={x + 10}
          y={y + 39}
          fill="rgba(255,255,255,0.88)"
          fontSize={11}
          fontFamily="IBM Plex Mono, monospace"
        >
          {isCurrency ? formatCurrency(value, 0) : `${value}`}
        </text>
      )}
    </g>
  );
}

export function ChartStudioView({
  records,
  productStats,
  fullOrderMap,
  isDark,
}: ChartStudioViewProps) {
  const [chartType, setChartType] = useState<StudioChartType>('horizontalBar');
  const [groupBy, setGroupBy] = useState<StudioGroupBy>('product');
  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [breakdownBy, setBreakdownBy] = useState<StudioBreakdownBy>('paymentMethod');
  const [sortOrder, setSortOrder] = useState<StudioSortOrder>('valueDesc');
  const [heatmapRow, setHeatmapRow] = useState<'product' | 'paymentMethod'>('product');
  const [heatmapCol, setHeatmapCol] = useState<'dayOfWeek' | 'paymentMethod' | 'month'>('dayOfWeek');
  const [activePresetId, setActivePresetId] = useState<string>('product-payment-stack');

  const isCurrencyMetric = metric === 'revenue' || metric === 'avgPrice';
  const supportsBreakdown =
    chartType === 'bar' ||
    chartType === 'horizontalBar' ||
    chartType === 'area' ||
    chartType === 'line';

  const effectiveBreakdown: StudioBreakdownBy = supportsBreakdown ? breakdownBy : 'none';

  const { data, seriesKeys } = useMemo(
    () => computeStudioData(records, groupBy, metric, effectiveBreakdown, sortOrder, fullOrderMap),
    [records, groupBy, metric, effectiveBreakdown, sortOrder, fullOrderMap]
  );

  const heatmapData = useMemo(
    () =>
      computeMatrixHeatmap(
        records,
        heatmapRow,
        heatmapCol,
        metric === 'units' || metric === 'orders' ? 'units' : 'revenue'
      ),
    [records, heatmapRow, heatmapCol, metric]
  );

  const axisStroke = isDark ? '#94A3B8' : '#64748B';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const formatMetricValue = (v: number) => {
    if (metric === 'revenue' || metric === 'avgPrice') return formatCurrency(v);
    return v.toLocaleString();
  };

  const formatAxisValue = (v: number) => {
    if (metric === 'revenue' || metric === 'avgPrice') return formatCurrencyCompact(v);
    return String(v);
  };

  const applyPreset = (preset: StudioPreset) => {
    setActivePresetId(preset.id);
    setChartType(preset.chartType);
    setGroupBy(preset.groupBy);
    setMetric(preset.metric);
    setBreakdownBy(preset.breakdownBy);
    setSortOrder(preset.sortOrder);
    if (preset.heatmapRow) setHeatmapRow(preset.heatmapRow);
    if (preset.heatmapCol) setHeatmapCol(preset.heatmapCol);
  };

  const metricLabel =
    metric === 'revenue'
      ? 'Total Revenue ($)'
      : metric === 'units'
        ? 'Units Sold'
        : metric === 'orders'
          ? 'Unique Orders'
          : 'Average Item Price ($)';

  const treemapItems = useMemo(
    () => data.map((d) => ({ name: d.label, size: Math.max(d.value, 0.01), value: d.value })),
    [data]
  );

  return (
    <div className="space-y-6">
      {/* Quick Preset Strip */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Interactive Chart Studio
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Combine any chart type, dimension, metric, and breakdown to inspect the sales data from every angle.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            8 chart types · 8 dimensions
          </span>
        </div>

        {/* One-click exploration presets */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Quick views:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                activePresetId === preset.id
                  ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Visual Builder Controls */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-2 xl:grid-cols-5 dark:border-slate-800">
          {/* Chart Type Selector */}
          <div className="xl:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Visualization Type
            </label>
            <div className="flex flex-wrap gap-1 rounded-md bg-slate-100 p-1 dark:bg-slate-800">
              {CHART_TYPES.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    setActivePresetId('');
                    setChartType(ct.id);
                    if ((ct.id === 'area' || ct.id === 'line') && groupBy === 'product') {
                      setGroupBy('week');
                      setSortOrder('labelAsc');
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    chartType === ct.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {ct.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dimension / Heatmap Rows */}
          {chartType === 'heatmap' ? (
            <>
              <div>
                <label
                  htmlFor="studio-heatmap-row"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Matrix Rows
                </label>
                <select
                  id="studio-heatmap-row"
                  value={heatmapRow}
                  onChange={(e) => {
                    setActivePresetId('');
                    const nextRow = e.target.value as 'product' | 'paymentMethod';
                    setHeatmapRow(nextRow);
                    if (nextRow === 'paymentMethod' && heatmapCol === 'paymentMethod') {
                      setHeatmapCol('dayOfWeek');
                    }
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="product">Product (12 SKUs)</option>
                  <option value="paymentMethod">Payment Method</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="studio-heatmap-col"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Matrix Columns
                </label>
                <select
                  id="studio-heatmap-col"
                  value={heatmapCol}
                  onChange={(e) => {
                    setActivePresetId('');
                    setHeatmapCol(e.target.value as 'dayOfWeek' | 'paymentMethod' | 'month');
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="dayOfWeek">Day of Week (Mon–Sun)</option>
                  {heatmapRow !== 'paymentMethod' && (
                    <option value="paymentMethod">Payment Method</option>
                  )}
                  <option value="month">Month (Aug–Oct)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="studio-heatmap-metric"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Cell Intensity
                </label>
                <select
                  id="studio-heatmap-metric"
                  value={metric === 'units' || metric === 'orders' ? 'units' : 'revenue'}
                  onChange={(e) => {
                    setActivePresetId('');
                    setMetric(e.target.value as MetricKey);
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="revenue">Revenue ($)</option>
                  <option value="units">Units Sold</option>
                </select>
              </div>
            </>
          ) : chartType === 'scatter' ? (
            <div className="flex items-end xl:col-span-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bubble Scatter plots every product by <strong className="font-medium text-slate-700 dark:text-slate-200">Unit Price (X)</strong> against <strong className="font-medium text-slate-700 dark:text-slate-200">Units Sold (Y)</strong>, with bubble area proportional to <strong className="font-medium text-slate-700 dark:text-slate-200">Total Revenue</strong>.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="studio-groupby"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Group By (Dimension)
                </label>
                <select
                  id="studio-groupby"
                  value={groupBy}
                  onChange={(e) => {
                    setActivePresetId('');
                    const next = e.target.value as StudioGroupBy;
                    setGroupBy(next);
                    if (next === 'date' || next === 'week' || next === 'month' || next === 'dayOfWeek') {
                      setSortOrder('labelAsc');
                    }
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="product">Product</option>
                  <option value="paymentMethod">Payment Method</option>
                  <option value="date">Date (Daily)</option>
                  <option value="week">Week</option>
                  <option value="month">Month</option>
                  <option value="dayOfWeek">Day of Week</option>
                  <option value="priceTier">Price Tier</option>
                  <option value="basketSize">Basket Size (Single vs Multi)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="studio-metric"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Measure (Metric)
                </label>
                <select
                  id="studio-metric"
                  value={metric}
                  onChange={(e) => {
                    setActivePresetId('');
                    setMetric(e.target.value as MetricKey);
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="revenue">Total Revenue ($)</option>
                  <option value="units">Units Sold</option>
                  <option value="orders">Unique Orders</option>
                  <option value="avgPrice">Average Price ($)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="studio-breakdown"
                    className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Split Series
                  </label>
                  <select
                    id="studio-breakdown"
                    value={effectiveBreakdown}
                    disabled={!supportsBreakdown}
                    onChange={(e) => {
                      setActivePresetId('');
                      setBreakdownBy(e.target.value as StudioBreakdownBy);
                    }}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="none">None</option>
                    <option value="paymentMethod">Payment</option>
                    <option value="month">Month</option>
                    <option value="priceTier">Price Tier</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="studio-sort"
                    className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Sort Order
                  </label>
                  <select
                    id="studio-sort"
                    value={sortOrder}
                    onChange={(e) => {
                      setActivePresetId('');
                      setSortOrder(e.target.value as StudioSortOrder);
                    }}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="valueDesc">High → Low</option>
                    <option value="valueAsc">Low → High</option>
                    <option value="labelAsc">Natural / Time</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Main Chart Viewport + Live Synced Table */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {chartType === 'heatmap'
                ? `${heatmapRow === 'product' ? 'Product' : 'Payment Method'} × ${
                    heatmapCol === 'dayOfWeek'
                      ? 'Day of Week'
                      : heatmapCol === 'paymentMethod'
                        ? 'Payment Method'
                        : 'Month'
                  } Heatmap`
                : chartType === 'scatter'
                  ? 'Product Price vs. Units Sold (Sized by Revenue)'
                  : `${metricLabel} by ${
                      groupBy === 'paymentMethod'
                        ? 'Payment Method'
                        : groupBy === 'dayOfWeek'
                          ? 'Day of Week'
                          : groupBy === 'priceTier'
                            ? 'Price Tier'
                            : groupBy === 'basketSize'
                              ? 'Basket Size'
                              : groupBy.charAt(0).toUpperCase() + groupBy.slice(1)
                    }`}
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {chartType === 'heatmap'
                ? `${heatmapData.rows.length} × ${heatmapData.cols.length} matrix`
                : chartType === 'scatter'
                  ? `${productStats.length} products`
                  : `${data.length} groups`}
            </span>
          </div>

          {chartType === 'heatmap' ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3 text-left font-medium text-slate-500 dark:text-slate-400">
                      {heatmapRow === 'product' ? 'Product' : 'Payment Method'}
                    </th>
                    {heatmapData.cols.map((col) => (
                      <th
                        key={col}
                        className="px-2 py-2 text-center font-medium text-slate-600 dark:text-slate-300"
                      >
                        {col}
                      </th>
                    ))}
                    <th className="py-2 pl-3 text-right font-medium text-slate-500 dark:text-slate-400">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {heatmapData.rows.map((row) => (
                    <tr key={row}>
                      <td className="whitespace-nowrap py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">
                        {row}
                      </td>
                      {heatmapData.cols.map((col) => {
                        const val = heatmapData.cells[row]?.[col] ?? 0;
                        const intensity = heatmapData.maxVal > 0 ? val / heatmapData.maxVal : 0;
                        const bgColor =
                          val === 0
                            ? isDark
                              ? 'rgba(30, 41, 59, 0.45)'
                              : '#F8FAFC'
                            : `rgba(29, 78, 216, ${0.14 + intensity * 0.78})`;
                        const textClass =
                          intensity > 0.52
                            ? 'text-white'
                            : val === 0
                              ? 'text-slate-300 dark:text-slate-600'
                              : 'text-slate-800 dark:text-slate-100';
                        return (
                          <td key={col} className="p-1">
                            <div
                              style={{ backgroundColor: bgColor }}
                              title={`${row} · ${col}: ${
                                metric === 'units' || metric === 'orders'
                                  ? `${val} items`
                                  : formatCurrency(val)
                              }`}
                              className={`flex h-9 items-center justify-center rounded font-mono text-[11px] font-medium tabular-nums ${textClass}`}
                            >
                              {val === 0
                                ? '—'
                                : metric === 'units' || metric === 'orders'
                                  ? val
                                  : formatCurrency(val, 0)}
                            </div>
                          </td>
                        );
                      })}
                      <td className="whitespace-nowrap py-2 pl-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                        {metric === 'units' || metric === 'orders'
                          ? heatmapData.rowTotals[row] ?? 0
                          : formatCurrency(heatmapData.rowTotals[row] ?? 0, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-[420px] w-full">
              {chartType === 'bar' && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisStroke }}
                      tickLine={false}
                      axisLine={{ stroke: gridStroke }}
                      angle={data.length > 7 ? -28 : 0}
                      textAnchor={data.length > 7 ? 'end' : 'middle'}
                      interval={data.length > 20 ? 'preserveStartEnd' : 0}
                      height={data.length > 7 ? 56 : 28}
                    />
                    <YAxis
                      tickFormatter={formatAxisValue}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={false}
                      width={54}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        formatMetricValue(Number(val ?? 0)),
                        name === 'value' ? metricLabel : String(name ?? ''),
                      ]}
                    />
                    {effectiveBreakdown !== 'none' && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                    {effectiveBreakdown !== 'none' && seriesKeys.length > 0 ? (
                      seriesKeys.map((sk, idx) => (
                        <Bar
                          key={sk}
                          dataKey={sk}
                          stackId={metric === 'avgPrice' ? undefined : 'stack'}
                          fill={getSeriesColor(sk, idx)}
                          radius={
                            metric === 'avgPrice' || idx === seriesKeys.length - 1
                              ? [3, 3, 0, 0]
                              : [0, 0, 0, 0]
                          }
                          maxBarSize={42}
                        />
                      ))
                    ) : (
                      <Bar dataKey="value" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={44}>
                        {data.map((d, idx) => (
                          <Cell
                            key={d.key}
                            fill={
                              groupBy === 'paymentMethod'
                                ? getSeriesColor(d.key, idx)
                                : idx === 0
                                  ? '#1D4ED8'
                                  : '#2563EB'
                            }
                          />
                        ))}
                      </Bar>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              )}

              {chartType === 'horizontalBar' && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={data}
                    margin={{ top: 6, right: 24, left: 10, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                    <XAxis
                      type="number"
                      tickFormatter={formatAxisValue}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={{ stroke: gridStroke }}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={136}
                      tick={{ fontSize: 11, fill: isDark ? '#CBD5E1' : '#334155' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        formatMetricValue(Number(val ?? 0)),
                        name === 'value' ? metricLabel : String(name ?? ''),
                      ]}
                    />
                    {effectiveBreakdown !== 'none' && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                    {effectiveBreakdown !== 'none' && seriesKeys.length > 0 ? (
                      seriesKeys.map((sk, idx) => (
                        <Bar
                          key={sk}
                          dataKey={sk}
                          stackId={metric === 'avgPrice' ? undefined : 'stack'}
                          fill={getSeriesColor(sk, idx)}
                          radius={
                            metric === 'avgPrice' || idx === seriesKeys.length - 1
                              ? [0, 3, 3, 0]
                              : [0, 0, 0, 0]
                          }
                          barSize={20}
                        />
                      ))
                    ) : (
                      <Bar dataKey="value" fill="#1D4ED8" radius={[0, 4, 4, 0]} barSize={20}>
                        {data.map((d, idx) => (
                          <Cell
                            key={d.key}
                            fill={
                              groupBy === 'paymentMethod'
                                ? getSeriesColor(d.key, idx)
                                : SERIES_PALETTE[idx % SERIES_PALETTE.length]
                            }
                          />
                        ))}
                      </Bar>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              )}

              {chartType === 'area' && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={{ stroke: gridStroke }}
                    />
                    <YAxis
                      tickFormatter={formatAxisValue}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={false}
                      width={54}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        formatMetricValue(Number(val ?? 0)),
                        name === 'value' ? metricLabel : String(name ?? ''),
                      ]}
                    />
                    {effectiveBreakdown !== 'none' && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                    {effectiveBreakdown !== 'none' && seriesKeys.length > 0 ? (
                      seriesKeys.map((sk, idx) => (
                        <Area
                          key={sk}
                          type="monotone"
                          dataKey={sk}
                          stackId={metric === 'avgPrice' ? undefined : 'stack'}
                          stroke={getSeriesColor(sk, idx)}
                          fill={getSeriesColor(sk, idx)}
                          fillOpacity={0.28}
                          strokeWidth={2}
                        />
                      ))
                    ) : (
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#1D4ED8"
                        fill="#1D4ED8"
                        fillOpacity={0.16}
                        strokeWidth={2.25}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              )}

              {chartType === 'line' && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={{ stroke: gridStroke }}
                    />
                    <YAxis
                      tickFormatter={formatAxisValue}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      tickLine={false}
                      axisLine={false}
                      width={54}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        formatMetricValue(Number(val ?? 0)),
                        name === 'value' ? metricLabel : String(name ?? ''),
                      ]}
                    />
                    {effectiveBreakdown !== 'none' && <Legend wrapperStyle={{ fontSize: '12px' }} />}
                    {effectiveBreakdown !== 'none' && seriesKeys.length > 0 ? (
                      seriesKeys.map((sk, idx) => (
                        <Line
                          key={sk}
                          type="monotone"
                          dataKey={sk}
                          stroke={getSeriesColor(sk, idx)}
                          strokeWidth={2.25}
                          dot={{ r: 3.5 }}
                          activeDot={{ r: 5 }}
                        />
                      ))
                    ) : (
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#1D4ED8"
                        strokeWidth={2.25}
                        dot={{ r: 3.5 }}
                        activeDot={{ r: 5 }}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              )}

              {chartType === 'donut' && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      dataKey="value"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={86}
                      outerRadius={142}
                      paddingAngle={2}
                      label={({ name, percent }) =>
                        (percent ?? 0) >= 0.05
                          ? `${name} (${((percent ?? 0) * 100).toFixed(0)}%)`
                          : ''
                      }
                      labelLine={{ stroke: axisStroke }}
                    >
                      {data.map((d, idx) => (
                        <Cell
                          key={d.key}
                          fill={getSeriesColor(d.key, idx)}
                          stroke={isDark ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        formatMetricValue(Number(val ?? 0)),
                        String(name ?? ''),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}

              {chartType === 'treemap' && (
                <ResponsiveContainer width="100%" height="100%">
                  <Treemap
                    data={treemapItems}
                    dataKey="size"
                    aspectRatio={4 / 3}
                    stroke="#ffffff"
                    content={<StudioTreemapCell isCurrency={isCurrencyMetric} />}
                  >
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, _n: unknown, item: { payload?: { name?: string } }) => [
                        formatMetricValue(Number(val ?? 0)),
                        item?.payload?.name ?? '',
                      ]}
                    />
                  </Treemap>
                </ResponsiveContainer>
              )}

              {chartType === 'scatter' && (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis
                      type="number"
                      dataKey="unitPrice"
                      name="Unit Price"
                      domain={['dataMin - 12', 'dataMax + 16']}
                      tickFormatter={(v) => `$${v}`}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      label={{
                        value: 'Unit Price ($)',
                        position: 'insideBottom',
                        offset: -14,
                        fontSize: 11,
                        fill: axisStroke,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="units"
                      name="Units Sold"
                      allowDecimals={false}
                      domain={['dataMin - 1', 'dataMax + 2']}
                      tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                      label={{
                        value: 'Units Sold',
                        angle: -90,
                        position: 'insideLeft',
                        fontSize: 11,
                        fill: axisStroke,
                      }}
                    />
                    <ZAxis type="number" dataKey="revenue" range={[120, 720]} name="Revenue" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload as ProductStats;
                        return (
                          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {p.product}
                            </div>
                            <div className="mt-1 space-y-0.5 font-mono text-slate-600 tabular-nums dark:text-slate-300">
                              <div>Price: {formatCurrency(p.unitPrice)}</div>
                              <div>Units: {p.units}</div>
                              <div>Revenue: {formatCurrency(p.revenue)}</div>
                              <div>Share: {formatPercent(p.revenueShare)}</div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={productStats}>
                      {productStats.map((p, idx) => (
                        <Cell
                          key={p.product}
                          fill={SERIES_PALETTE[idx % SERIES_PALETTE.length]}
                          fillOpacity={0.86}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </section>

        {/* Right 4 cols: Live Calculated Summary Table for Active Chart */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active View Summary
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Exact calculated totals behind the current visualization.
            </p>
          </div>
          <div className="mt-3 max-h-[420px] flex-1 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white dark:bg-slate-900">
                <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 font-medium">Group</th>
                  <th className="py-2 text-right font-medium">Units</th>
                  <th className="py-2 text-right font-medium">Revenue</th>
                  <th className="py-2 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {(chartType === 'scatter'
                  ? productStats.map((p) => ({
                      key: p.product,
                      label: p.shortName,
                      units: p.units,
                      revenue: p.revenue,
                      share: p.revenueShare,
                    }))
                  : data
                ).map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="max-w-[140px] truncate py-2 pr-2 font-medium text-slate-800 dark:text-slate-200">
                      {row.label}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-600 tabular-nums dark:text-slate-300">
                      {row.units}
                    </td>
                    <td className="py-2 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(row.revenue)}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                      {formatPercent(row.share)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
