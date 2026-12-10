import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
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
import type {
  KpiSummary,
  PaymentStats,
  ProductStats,
  SaleRecord,
  TimeGranularity,
} from '../types/sales';
import {
  SERIES_PALETTE,
  computeTimeSeries,
  formatCurrency,
  formatCurrencyCompact,
  formatDateFull,
  formatPercent,
  getPaymentColor,
} from '../utils/analytics';

interface OverviewViewProps {
  records: SaleRecord[];
  kpis: KpiSummary;
  productStats: ProductStats[];
  paymentStats: PaymentStats[];
  allPaymentMethods: string[];
  isDark: boolean;
  activeProducts: string[];
  activePayments: string[];
  onToggleProduct: (product: string) => void;
  onTogglePayment: (method: string) => void;
  onOpenStudio: () => void;
}

type TimelineStyle = 'area' | 'bar' | 'line' | 'stacked';
type TimelineMetric = 'revenue' | 'units' | 'orders' | 'cumulative';
type ProductVizMode = 'bar' | 'treemap' | 'scatter';
type PaymentVizMode = 'donut' | 'bar' | 'proportional';

interface CustomTreemapProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  revenue?: number;
  index?: number;
  onSelect?: (name: string) => void;
  fullProduct?: string;
  isSelected?: boolean;
}

function ProductTreemapCell(props: CustomTreemapProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    name = '',
    revenue = 0,
    index = 0,
    fullProduct,
    onSelect,
  } = props;
  if (width < 4 || height < 4) return null;
  const fill = SERIES_PALETTE[index % SERIES_PALETTE.length];
  const showLabel = width > 72 && height > 38;
  const showValue = width > 72 && height > 56;

  return (
    <g
      onClick={() => {
        if (fullProduct && onSelect) onSelect(fullProduct);
      }}
    >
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
        className="cursor-pointer transition-opacity hover:opacity-85"
      />
      {showLabel && (
        <text
          x={x + 10}
          y={y + 22}
          fill="#ffffff"
          fontSize={12}
          fontWeight={600}
          fontFamily="DM Sans, sans-serif"
        >
          {name.length > Math.floor((width - 16) / 6.5)
            ? `${name.slice(0, Math.max(4, Math.floor((width - 20) / 6.5)))}…`
            : name}
        </text>
      )}
      {showValue && (
        <text
          x={x + 10}
          y={y + 40}
          fill="rgba(255,255,255,0.88)"
          fontSize={11}
          fontFamily="IBM Plex Mono, monospace"
        >
          {formatCurrency(revenue, 0)}
        </text>
      )}
    </g>
  );
}

export function OverviewView({
  records,
  kpis,
  productStats,
  paymentStats,
  allPaymentMethods,
  isDark,
  activeProducts,
  activePayments,
  onToggleProduct,
  onTogglePayment,
  onOpenStudio,
}: OverviewViewProps) {
  const [granularity, setGranularity] = useState<TimeGranularity>('daily');
  const [timelineStyle, setTimelineStyle] = useState<TimelineStyle>('area');
  const [timelineMetric, setTimelineMetric] = useState<TimelineMetric>('revenue');
  const [showMovingAvg, setShowMovingAvg] = useState(true);
  const [productViz, setProductViz] = useState<ProductVizMode>('bar');
  const [paymentViz, setPaymentViz] = useState<PaymentVizMode>('donut');

  const timeSeries = useMemo(
    () => computeTimeSeries(records, granularity, allPaymentMethods),
    [records, granularity, allPaymentMethods]
  );

  const axisStroke = isDark ? '#94A3B8' : '#64748B';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const activeDataKey =
    timelineMetric === 'cumulative' ? 'cumulativeRevenue' : timelineMetric;

  const formatTimelineTick = (val: number) => {
    if (timelineMetric === 'revenue' || timelineMetric === 'cumulative') {
      return formatCurrencyCompact(val);
    }
    return String(val);
  };

  const treemapData = useMemo(
    () =>
      productStats.map((p) => ({
        name: p.shortName,
        fullProduct: p.product,
        size: p.revenue,
        revenue: p.revenue,
        units: p.units,
      })),
    [productStats]
  );

  return (
    <div className="space-y-6">
      {/* 4-column pastel-colorized KPI panels */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-sky-200/90 bg-sky-50/90 p-5 dark:border-sky-800/60 dark:bg-sky-950/35">
          <div className="text-xs font-medium text-sky-900/75 dark:text-sky-200/80">
            Total Revenue
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(kpis.totalRevenue)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-sky-900/70 dark:text-sky-200/70">
            <span className="font-mono tabular-nums">{formatCurrency(kpis.avgDailyRevenue)}/day</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{kpis.activeDays} active days</span>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200/90 bg-emerald-50/90 p-5 dark:border-emerald-800/60 dark:bg-emerald-950/35">
          <div className="text-xs font-medium text-emerald-900/75 dark:text-emerald-200/80">
            Unique Orders
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {kpis.uniqueOrders.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            <span className="font-mono tabular-nums">
              {kpis.multiItemOrders} multi-item ({formatPercent(kpis.multiItemRate)})
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-violet-200/90 bg-violet-50/90 p-5 dark:border-violet-800/60 dark:bg-violet-950/35">
          <div className="text-xs font-medium text-violet-900/75 dark:text-violet-200/80">
            Items Sold
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {kpis.itemsSold.toLocaleString()}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-violet-900/70 dark:text-violet-200/70">
            <span className="font-mono tabular-nums">
              {kpis.avgItemsPerOrder.toFixed(2)} items/order
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{productStats.length} SKUs</span>
          </div>
        </div>

        <div className="rounded-lg border border-amber-200/90 bg-amber-50/90 p-5 dark:border-amber-800/60 dark:bg-amber-950/35">
          <div className="text-xs font-medium text-amber-900/75 dark:text-amber-200/80">
            Average Order Value
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {formatCurrency(kpis.avgOrderValue)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-amber-900/70 dark:text-amber-200/70">
            <span>Avg item</span>
            <span className="font-mono tabular-nums">{formatCurrency(kpis.avgItemPrice)}</span>
            {kpis.peakDay && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate font-mono tabular-nums">
                  Peak {formatCurrency(kpis.peakDay.revenue, 0)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Dominant Focal Anchor: Sales Timeline */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Sales Performance Over Time
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {kpis.peakDay
                ? `Peak sales day was ${formatDateFull(kpis.peakDay.date)} with ${formatCurrency(
                    kpis.peakDay.revenue
                  )} across ${kpis.peakDay.orders} ${kpis.peakDay.orders === 1 ? 'order' : 'orders'}.`
                : 'Switch timeframe, metric, or chart style to inspect revenue velocity.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity */}
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGranularity(g.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    granularity === g.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Metric */}
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'revenue', label: 'Revenue' },
                  { id: 'units', label: 'Units' },
                  { id: 'orders', label: 'Orders' },
                  { id: 'cumulative', label: 'Cumulative' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setTimelineMetric(m.id);
                    if (m.id !== 'revenue' && timelineStyle === 'stacked') {
                      setTimelineStyle('area');
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    timelineMetric === m.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Chart Style */}
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'area', label: 'Area' },
                  { id: 'bar', label: 'Bar' },
                  { id: 'line', label: 'Line' },
                  { id: 'stacked', label: 'By Payment' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setTimelineStyle(s.id);
                    if (s.id === 'stacked') setTimelineMetric('revenue');
                  }}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    timelineStyle === s.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {granularity === 'daily' && timelineMetric === 'revenue' && timelineStyle !== 'stacked' && (
              <button
                type="button"
                onClick={() => setShowMovingAvg((prev) => !prev)}
                aria-pressed={showMovingAvg}
                className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  showMovingAvg
                    ? 'border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400'
                }`}
              >
                7d Avg
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="overviewRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity={isDark ? 0.35 : 0.22} />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: gridStroke }}
                minTickGap={granularity === 'daily' ? 28 : 10}
              />
              <YAxis
                tickFormatter={formatTimelineTick}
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
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                }}
                labelStyle={{ fontWeight: 600, marginBottom: 4, color: isDark ? '#F8FAFC' : '#0F172A' }}
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullLabel ?? ''
                }
                formatter={(val: unknown, name: unknown) => {
                  const num = Number(val ?? 0);
                  const label = String(name ?? '');
                  if (label === 'movingAvg7d') return [formatCurrency(num), '7-Day Moving Avg'];
                  if (label === 'cumulativeRevenue') return [formatCurrency(num), 'Cumulative Revenue'];
                  if (label === 'revenue') return [formatCurrency(num), 'Revenue'];
                  if (label === 'units') return [`${num} items`, 'Units Sold'];
                  if (label === 'orders') return [`${num} orders`, 'Unique Orders'];
                  return [formatCurrency(num), label];
                }}
              />

              {timelineStyle === 'stacked' ? (
                allPaymentMethods.map((method, idx) => (
                  <Bar
                    key={method}
                    dataKey={method}
                    stackId="payment"
                    fill={getPaymentColor(method, idx)}
                    radius={idx === allPaymentMethods.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={granularity === 'monthly' ? 68 : 28}
                  />
                ))
              ) : timelineStyle === 'bar' ? (
                <Bar
                  dataKey={activeDataKey}
                  fill="#1D4ED8"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={granularity === 'monthly' ? 68 : 28}
                />
              ) : timelineStyle === 'line' ? (
                <Line
                  type="monotone"
                  dataKey={activeDataKey}
                  stroke="#1D4ED8"
                  strokeWidth={2.25}
                  dot={granularity !== 'daily' ? { r: 3.5, fill: '#1D4ED8' } : false}
                  activeDot={{ r: 5 }}
                />
              ) : (
                <Area
                  type="monotone"
                  dataKey={activeDataKey}
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#overviewRevenueGradient)"
                  activeDot={{ r: 4.5, fill: '#1D4ED8' }}
                />
              )}

              {granularity === 'daily' &&
                timelineMetric === 'revenue' &&
                timelineStyle !== 'stacked' &&
                showMovingAvg && (
                  <Line
                    type="monotone"
                    dataKey="movingAvg7d"
                    stroke="#D97706"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Clean Legend for stacked or moving avg */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            {timelineStyle === 'stacked' ? (
              allPaymentMethods.map((method, idx) => (
                <span key={method} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: getPaymentColor(method, idx) }}
                    aria-hidden="true"
                  />
                  <span>{method}</span>
                </span>
              ))
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-700" aria-hidden="true" />
                  <span>
                    {timelineMetric === 'cumulative'
                      ? 'Cumulative Revenue'
                      : timelineMetric === 'revenue'
                        ? 'Period Revenue'
                        : timelineMetric === 'units'
                          ? 'Items Sold'
                          : 'Unique Orders'}
                  </span>
                </span>
                {granularity === 'daily' && timelineMetric === 'revenue' && showMovingAvg && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-600" aria-hidden="true" />
                    <span>7-Day Moving Average</span>
                  </span>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenStudio}
            className="font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            Open custom Chart Studio →
          </button>
        </div>
      </section>

      {/* 2-Column Analytical Split: Product Ranking & Payment Mix */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 7 cols: Product Performance */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-6 xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Product Revenue Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Click any product bar to cross-filter the entire dashboard.
              </p>
            </div>
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'bar', label: 'Bar' },
                  { id: 'treemap', label: 'Treemap' },
                  { id: 'scatter', label: 'Price vs. Vol' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setProductViz(mode.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    productViz === mode.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-80 w-full flex-1">
            {productViz === 'bar' && (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  layout="vertical"
                  data={productStats}
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                  <XAxis
                    type="number"
                    tickFormatter={formatCurrencyCompact}
                    tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={132}
                    tick={{ fontSize: 11, fill: isDark ? '#CBD5E1' : '#334155' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, _name: unknown, item: { payload?: ProductStats }) => {
                      const p = item?.payload;
                      return [
                        `${formatCurrency(Number(value ?? 0))} (${p?.units ?? 0} units @ ${formatCurrency(
                          p?.unitPrice ?? 0,
                          0
                        )})`,
                        p?.product ?? 'Revenue',
                      ];
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const prod = (entry?.payload as ProductStats | undefined)?.product;
                      if (prod) onToggleProduct(prod);
                    }}
                  >
                    {productStats.map((entry, idx) => {
                      const isActive =
                        activeProducts.length === 0 || activeProducts.includes(entry.product);
                      return (
                        <Cell
                          key={entry.product}
                          fill={idx === 0 ? '#1D4ED8' : idx < 3 ? '#2563EB' : '#64748B'}
                          fillOpacity={isActive ? 0.92 : 0.3}
                        />
                      );
                    })}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            )}

            {productViz === 'treemap' && (
              <ResponsiveContainer width="100%" height="100%">
                <Treemap
                  data={treemapData}
                  dataKey="size"
                  aspectRatio={4 / 3}
                  stroke="#fff"
                  content={<ProductTreemapCell onSelect={onToggleProduct} />}
                >
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, _name: unknown, item: { payload?: { fullProduct?: string; units?: number } }) => [
                      `${formatCurrency(Number(val ?? 0))} · ${item?.payload?.units ?? 0} units`,
                      item?.payload?.fullProduct ?? 'Product',
                    ]}
                  />
                </Treemap>
              </ResponsiveContainer>
            )}

            {productViz === 'scatter' && (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 14, right: 20, bottom: 18, left: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    type="number"
                    dataKey="unitPrice"
                    name="Unit Price"
                    unit="$"
                    domain={['dataMin - 10', 'dataMax + 15']}
                    tickFormatter={(v) => `$${v}`}
                    tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                    label={{
                      value: 'Unit Price ($)',
                      position: 'insideBottom',
                      offset: -10,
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
                  <ZAxis type="number" dataKey="revenue" range={[90, 520]} name="Revenue" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as ProductStats;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {p.product}
                          </div>
                          <div className="mt-1 space-y-0.5 font-mono text-slate-600 tabular-nums dark:text-slate-300">
                            <div>Unit Price: {formatCurrency(p.unitPrice)}</div>
                            <div>Units Sold: {p.units}</div>
                            <div>Total Revenue: {formatCurrency(p.revenue)}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    data={productStats}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const prod = (entry?.payload as ProductStats | undefined)?.product;
                      if (prod) onToggleProduct(prod);
                    }}
                  >
                    {productStats.map((p, idx) => (
                      <Cell
                        key={p.product}
                        fill={SERIES_PALETTE[idx % SERIES_PALETTE.length]}
                        fillOpacity={0.85}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Right 5 cols: Payment Method Mix */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-6 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Payment Method Mix
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Revenue share and ticket size by payment channel.
              </p>
            </div>
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'donut', label: 'Donut' },
                  { id: 'bar', label: 'Bar' },
                  { id: 'proportional', label: 'Share' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setPaymentViz(mode.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    paymentViz === mode.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-52 w-full">
            {paymentViz === 'donut' && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentStats}
                    dataKey="revenue"
                    nameKey="method"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.method) onTogglePayment(String(entry.method));
                    }}
                  >
                    {paymentStats.map((entry) => {
                      const active =
                        activePayments.length === 0 || activePayments.includes(entry.method);
                      return (
                        <Cell
                          key={entry.method}
                          fill={entry.color}
                          fillOpacity={active ? 0.95 : 0.3}
                          stroke={isDark ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={2}
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name: unknown, item: { payload?: PaymentStats }) => [
                      `${formatCurrency(Number(val ?? 0))} (${formatPercent(
                        item?.payload?.revenueShare ?? 0
                      )})`,
                      String(name ?? ''),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}

            {paymentViz === 'bar' && (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={paymentStats} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="method"
                    tick={{ fontSize: 11, fill: axisStroke }}
                    tickLine={false}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    tickFormatter={formatCurrencyCompact}
                    tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => [formatCurrency(Number(val ?? 0)), 'Revenue']}
                  />
                  <Bar
                    dataKey="revenue"
                    radius={[4, 4, 0, 0]}
                    barSize={36}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const method = (entry?.payload as PaymentStats | undefined)?.method;
                      if (method) onTogglePayment(method);
                    }}
                  >
                    {paymentStats.map((entry) => (
                      <Cell key={entry.method} fill={entry.color} />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            )}

            {paymentViz === 'proportional' && (
              <div className="flex h-full flex-col justify-center space-y-5">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Share of Total Revenue</span>
                    <span className="font-mono tabular-nums">{formatCurrency(kpis.totalRevenue)}</span>
                  </div>
                  <div className="flex h-9 w-full overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                    {paymentStats.map((p) => (
                      <button
                        key={p.method}
                        type="button"
                        onClick={() => onTogglePayment(p.method)}
                        style={{
                          width: `${p.revenueShare * 100}%`,
                          backgroundColor: p.color,
                        }}
                        title={`${p.method}: ${formatCurrency(p.revenue)} (${formatPercent(p.revenueShare)})`}
                        className="flex items-center justify-center text-[11px] font-mono font-medium text-white transition-opacity hover:opacity-90"
                      >
                        {p.revenueShare >= 0.14 ? formatPercent(p.revenueShare, 0) : ''}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Share of Line Items</span>
                    <span className="font-mono tabular-nums">{kpis.itemsSold} items</span>
                  </div>
                  <div className="flex h-9 w-full overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                    {paymentStats.map((p) => (
                      <button
                        key={p.method}
                        type="button"
                        onClick={() => onTogglePayment(p.method)}
                        style={{
                          width: `${p.unitShare * 100}%`,
                          backgroundColor: p.color,
                          opacity: 0.82,
                        }}
                        title={`${p.method}: ${p.units} items (${formatPercent(p.unitShare)})`}
                        className="flex items-center justify-center text-[11px] font-mono font-medium text-white transition-opacity hover:opacity-100"
                      >
                        {p.unitShare >= 0.14 ? formatPercent(p.unitShare, 0) : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Clean unboxed tabular summary below payment chart */}
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400">
                  <th className="pb-2 font-medium">Method</th>
                  <th className="pb-2 text-right font-medium">Items</th>
                  <th className="pb-2 text-right font-medium">Avg Item</th>
                  <th className="pb-2 text-right font-medium">Revenue</th>
                  <th className="pb-2 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {paymentStats.map((p) => {
                  const isSelected = activePayments.includes(p.method);
                  return (
                    <tr
                      key={p.method}
                      onClick={() => onTogglePayment(p.method)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        isSelected ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                      }`}
                    >
                      <td className="py-2 font-medium text-slate-800 dark:text-slate-200">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: p.color }}
                            aria-hidden="true"
                          />
                          <span>{p.method}</span>
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-slate-600 tabular-nums dark:text-slate-300">
                        {p.units}
                      </td>
                      <td className="py-2 text-right font-mono text-slate-600 tabular-nums dark:text-slate-300">
                        {formatCurrency(p.avgItemPrice)}
                      </td>
                      <td className="py-2 text-right font-mono font-medium text-slate-900 tabular-nums dark:text-white">
                        {formatCurrency(p.revenue)}
                      </td>
                      <td className="py-2 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                        {formatPercent(p.revenueShare)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
