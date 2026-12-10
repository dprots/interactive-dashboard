import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CoOccurrencePair, DayOfWeekStats, OrderSummary, SaleRecord } from '../types/sales';
import {
  buildOrderMap,
  computeTimeSeries,
  formatCurrency,
  formatCurrencyCompact,
  formatDateFull,
  formatDateShort,
  getPaymentColor,
  shortenProductName,
} from '../utils/analytics';

interface TrendsViewProps {
  records: SaleRecord[];
  dayOfWeekStats: DayOfWeekStats[];
  coOccurrences: CoOccurrencePair[];
  allPaymentMethods: string[];
  isDark: boolean;
  onSelectOrder: (orderNumber: string) => void;
}

type DayMetric = 'revenue' | 'avgRevenuePerDay' | 'orders' | 'avgOrderValue';

export function TrendsView({
  records,
  dayOfWeekStats,
  coOccurrences,
  allPaymentMethods,
  isDark,
  onSelectOrder,
}: TrendsViewProps) {
  const [dayMetric, setDayMetric] = useState<DayMetric>('revenue');
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const weeklySeries = useMemo(
    () => computeTimeSeries(records, 'weekly', allPaymentMethods),
    [records, allPaymentMethods]
  );

  // Build calendar heatmap grid grouped by Monday-start weeks
  const calendarModel = useMemo(() => {
    if (records.length === 0) return { weeks: [], maxDayRevenue: 0, dayDataMap: new Map() };

    const dayDataMap = new Map<
      string,
      { revenue: number; units: number; orders: Set<string>; items: SaleRecord[] }
    >();
    let minDate = records[0].date;
    let maxDate = records[0].date;

    for (const r of records) {
      if (r.date < minDate) minDate = r.date;
      if (r.date > maxDate) maxDate = r.date;
      const existing = dayDataMap.get(r.date);
      if (existing) {
        existing.revenue += r.price;
        existing.units += 1;
        existing.orders.add(r.orderNumber);
        existing.items.push(r);
      } else {
        dayDataMap.set(r.date, {
          revenue: r.price,
          units: 1,
          orders: new Set([r.orderNumber]),
          items: [r],
        });
      }
    }

    let maxDayRevenue = 0;
    for (const d of dayDataMap.values()) {
      if (d.revenue > maxDayRevenue) maxDayRevenue = d.revenue;
    }

    const [sy, sm, sd] = minDate.split('-').map(Number);
    const [ey, em, ed] = maxDate.split('-').map(Number);
    const startUtc = new Date(Date.UTC(sy, sm - 1, sd));
    const endUtc = new Date(Date.UTC(ey, em - 1, ed));

    // Align start to Monday
    const startOffset = (startUtc.getUTCDay() + 6) % 7;
    startUtc.setUTCDate(startUtc.getUTCDate() - startOffset);

    // Align end to Sunday
    const endOffset = 6 - ((endUtc.getUTCDay() + 6) % 7);
    endUtc.setUTCDate(endUtc.getUTCDate() + endOffset);

    const weeks: {
      weekStart: string;
      days: { iso: string; inRange: boolean; revenue: number; units: number; orders: number }[];
    }[] = [];

    const cursor = new Date(startUtc);
    let guard = 0;
    while (cursor <= endUtc && guard < 300) {
      const weekStart = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}-${String(cursor.getUTCDate()).padStart(2, '0')}`;
      const days = [];
      for (let i = 0; i < 7; i++) {
        const iso = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(
          2,
          '0'
        )}-${String(cursor.getUTCDate()).padStart(2, '0')}`;
        const info = dayDataMap.get(iso);
        days.push({
          iso,
          inRange: iso >= minDate && iso <= maxDate,
          revenue: info?.revenue ?? 0,
          units: info?.units ?? 0,
          orders: info?.orders.size ?? 0,
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      weeks.push({ weekStart, days });
      guard++;
    }

    return { weeks, maxDayRevenue, dayDataMap };
  }, [records]);

  const basketAnalysis = useMemo(() => {
    const orderMap = buildOrderMap(records);
    const allOrders = Array.from(orderMap.values());
    const singleOrders = allOrders.filter((o) => !o.isMultiItem);
    const multiOrders = allOrders.filter((o) => o.isMultiItem);
    const splitPaymentOrders = allOrders.filter((o) => o.isSplitPayment);

    const singleRev = singleOrders.reduce((s, o) => s + o.totalAmount, 0);
    const multiRev = multiOrders.reduce((s, o) => s + o.totalAmount, 0);

    return {
      singleCount: singleOrders.length,
      singleRev,
      singleAov: singleOrders.length > 0 ? singleRev / singleOrders.length : 0,
      multiCount: multiOrders.length,
      multiRev,
      multiAov: multiOrders.length > 0 ? multiRev / multiOrders.length : 0,
      splitPaymentOrders: splitPaymentOrders.sort((a, b) => b.totalAmount - a.totalAmount),
    };
  }, [records]);

  const selectedDayOrders: OrderSummary[] = useMemo(() => {
    if (!selectedDayIso) return [];
    const dayItems = calendarModel.dayDataMap.get(selectedDayIso)?.items ?? [];
    return Array.from(buildOrderMap(dayItems).values());
  }, [selectedDayIso, calendarModel]);

  const axisStroke = isDark ? '#94A3B8' : '#64748B';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const bestDayIdx = useMemo(() => {
    let best = 0;
    for (let i = 1; i < dayOfWeekStats.length; i++) {
      if (dayOfWeekStats[i][dayMetric] > dayOfWeekStats[best][dayMetric]) best = i;
    }
    return best;
  }, [dayOfWeekStats, dayMetric]);

  return (
    <div className="space-y-6">
      {/* Row 1: Calendar Activity Heatmap + Day-of-Week Analysis */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Calendar Revenue Heatmap */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily Revenue Calendar Heatmap
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Click any active calendar day to inspect orders recorded on that date.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Low</span>
              {[0.15, 0.35, 0.58, 0.85].map((op) => (
                <span
                  key={op}
                  className="h-3 w-3 rounded-xs"
                  style={{ backgroundColor: `rgba(29, 78, 216, ${op})` }}
                  aria-hidden="true"
                />
              ))}
              <span>High</span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[460px]">
              <div className="mb-1.5 grid grid-cols-[76px_repeat(7,1fr)] gap-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <div className="text-left">Week of</div>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="space-y-1.5">
                {calendarModel.weeks.map((week) => (
                  <div
                    key={week.weekStart}
                    className="grid grid-cols-[76px_repeat(7,1fr)] items-center gap-1.5"
                  >
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDateShort(week.weekStart)}
                    </div>
                    {week.days.map((day) => {
                      const ratio =
                        calendarModel.maxDayRevenue > 0
                          ? day.revenue / calendarModel.maxDayRevenue
                          : 0;
                      const isSelected = selectedDayIso === day.iso;
                      const bg = !day.inRange
                        ? 'transparent'
                        : day.revenue === 0
                          ? isDark
                            ? 'rgba(30, 41, 59, 0.45)'
                            : '#F1F5F9'
                          : `rgba(29, 78, 216, ${0.14 + ratio * 0.78})`;
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          disabled={!day.inRange}
                          onClick={() =>
                            setSelectedDayIso((prev) => (prev === day.iso ? null : day.iso))
                          }
                          title={
                            day.inRange
                              ? `${formatDateFull(day.iso)}: ${formatCurrency(day.revenue)} (${day.orders} orders, ${day.units} items)`
                              : ''
                          }
                          style={{ backgroundColor: bg }}
                          className={`flex h-11 flex-col items-center justify-center rounded border text-center transition-transform ${
                            !day.inRange
                              ? 'cursor-default border-transparent'
                              : isSelected
                                ? 'border-slate-900 ring-1 ring-slate-900 dark:border-white dark:ring-white'
                                : 'border-transparent hover:border-blue-400'
                          }`}
                        >
                          {day.inRange && (
                            <>
                              <span
                                className={`font-mono text-[10px] tabular-nums ${
                                  ratio > 0.5
                                    ? 'text-white/90'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {day.iso.slice(8)}
                              </span>
                              <span
                                className={`font-mono text-[11px] font-semibold tabular-nums ${
                                  ratio > 0.5
                                    ? 'text-white'
                                    : day.revenue === 0
                                      ? 'text-slate-400 dark:text-slate-600'
                                      : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {day.revenue > 0 ? `$${day.revenue.toFixed(0)}` : '—'}
                              </span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Inline clicked-day order inspector */}
          {selectedDayIso && (
            <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-900 dark:text-white">
                  Orders on {formatDateFull(selectedDayIso)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Clear selection
                </button>
              </div>
              {selectedDayOrders.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No orders recorded on this date within the current filters.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedDayOrders.map((ord) => (
                    <button
                      key={ord.orderNumber}
                      type="button"
                      onClick={() => onSelectOrder(ord.orderNumber)}
                      className="flex w-full items-center justify-between py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <div>
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                          {ord.orderNumber}
                        </span>
                        <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {ord.items.map((i) => shortenProductName(i.product)).join(', ')}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                        {formatCurrency(ord.totalAmount)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Day-of-Week Performance */}
        <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-6 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Day-of-Week Performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Compare weekday and weekend demand intensity.
              </p>
            </div>
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  { id: 'revenue', label: 'Total' },
                  { id: 'avgRevenuePerDay', label: 'Avg/Day' },
                  { id: 'orders', label: 'Orders' },
                  { id: 'avgOrderValue', label: 'AOV' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDayMetric(m.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-2 py-1 text-xs font-medium transition-colors ${
                    dayMetric === m.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-64 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeekStats} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="dayName"
                  tick={{ fontSize: 11, fill: axisStroke }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                />
                <YAxis
                  tickFormatter={(v) =>
                    dayMetric === 'orders' ? String(v) : formatCurrencyCompact(v)
                  }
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
                  formatter={(val: unknown) => [
                    dayMetric === 'orders' ? `${val} orders` : formatCurrency(Number(val ?? 0)),
                    dayMetric === 'revenue'
                      ? 'Total Revenue'
                      : dayMetric === 'avgRevenuePerDay'
                        ? 'Avg Revenue / Active Day'
                        : dayMetric === 'orders'
                          ? 'Unique Orders'
                          : 'Avg Order Value',
                  ]}
                />
                <Bar dataKey={dayMetric} radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {dayOfWeekStats.map((entry, idx) => (
                    <Cell
                      key={entry.dayName}
                      fill={idx === bestDayIdx ? '#1D4ED8' : isDark ? '#475569' : '#94A3B8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Strongest day:{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {dayOfWeekStats[bestDayIdx]?.fullDayName ?? '—'}
            </strong>{' '}
            with{' '}
            <span className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
              {dayMetric === 'orders'
                ? `${dayOfWeekStats[bestDayIdx]?.orders ?? 0} orders`
                : formatCurrency(dayOfWeekStats[bestDayIdx]?.[dayMetric] ?? 0)}
            </span>
            .
          </div>
        </section>
      </div>

      {/* Row 2: Weekly Payment Channel Shift + Basket & Split-Payment Analysis */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Weekly Payment Shift */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Weekly Revenue by Payment Channel
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tracks how Credit Card, eWallet, Debit Card, and Cash shift week by week.
            </p>
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                />
                <YAxis
                  tickFormatter={formatCurrencyCompact}
                  tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  width={50}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown, name: unknown) => [
                    formatCurrency(Number(val ?? 0)),
                    String(name ?? ''),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {allPaymentMethods.map((method, idx) => (
                  <Area
                    key={method}
                    type="monotone"
                    dataKey={method}
                    stackId="wk"
                    stroke={getPaymentColor(method, idx)}
                    fill={getPaymentColor(method, idx)}
                    fillOpacity={0.32}
                    strokeWidth={1.75}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Basket & Split-Payment Insights */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Multi-Item Basket &amp; Split-Payment Patterns
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Orders containing multiple items and transactions split across two payment methods.
            </p>
          </div>

          {/* Basket KPI comparison strip (hairline separated, no nested cards) */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-100 py-4 dark:divide-slate-800 dark:border-slate-800">
            <div className="pr-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Single-Item AOV</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-white">
                {formatCurrency(basketAnalysis.singleAov)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {basketAnalysis.singleCount} orders
              </div>
            </div>
            <div className="px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Multi-Item AOV</div>
              <div className="mt-1 font-mono text-lg font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                {formatCurrency(basketAnalysis.multiAov)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {basketAnalysis.multiCount} orders
              </div>
            </div>
            <div className="pl-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Split Payments</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-white">
                {basketAnalysis.splitPaymentOrders.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                2 methods in 1 order
              </div>
            </div>
          </div>

          {/* Top Co-occurring Pairs & Split Payment List */}
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Frequently Paired Products
              </h3>
              {coOccurrences.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No multi-item pairings in the active filter slice.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {coOccurrences.slice(0, 6).map((pair) => (
                    <li
                      key={`${pair.productA}-${pair.productB}`}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {shortenProductName(pair.productA)} + {shortenProductName(pair.productB)}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {pair.orderNumbers.join(', ')}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {pair.count}×
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatCurrency(pair.combinedRevenue, 0)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Split-Payment Orders
              </h3>
              {basketAnalysis.splitPaymentOrders.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No split-payment orders in the active filter slice.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                  {basketAnalysis.splitPaymentOrders.slice(0, 6).map((ord) => (
                    <li key={ord.orderNumber}>
                      <button
                        type="button"
                        onClick={() => onSelectOrder(ord.orderNumber)}
                        className="flex w-full items-center justify-between gap-2 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                            {ord.orderNumber}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {ord.paymentMethods.join(' + ')}
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(ord.totalAmount)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatDateShort(ord.date)}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
