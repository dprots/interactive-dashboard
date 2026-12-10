import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { ProductStats } from '../types/sales';
import {
  SERIES_PALETTE,
  formatCurrency,
  formatPercent,
  getPaymentColor,
} from '../utils/analytics';

interface ProductsViewProps {
  productStats: ProductStats[];
  allPaymentMethods: string[];
  isDark: boolean;
  activeProducts: string[];
  onToggleProduct: (product: string) => void;
}

type ProductSortKey = 'product' | 'unitPrice' | 'units' | 'revenue' | 'revenueShare';

export function ProductsView({
  productStats,
  allPaymentMethods,
  isDark,
  activeProducts,
  onToggleProduct,
}: ProductsViewProps) {
  const [sortKey, setSortKey] = useState<ProductSortKey>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleSort = (key: ProductSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'product' ? 'asc' : 'desc');
    }
  };

  const sortedProducts = useMemo(() => {
    const copy = [...productStats];
    copy.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'product') return a.product.localeCompare(b.product) * mul;
      return (a[sortKey] - b[sortKey]) * mul;
    });
    return copy;
  }, [productStats, sortKey, sortDir]);

  const { meanPrice, meanUnits, maxRevenue } = useMemo(() => {
    if (productStats.length === 0) return { meanPrice: 0, meanUnits: 0, maxRevenue: 0 };
    const priceSum = productStats.reduce((s, p) => s + p.unitPrice, 0);
    const unitSum = productStats.reduce((s, p) => s + p.units, 0);
    const maxRev = Math.max(...productStats.map((p) => p.revenue));
    return {
      meanPrice: priceSum / productStats.length,
      meanUnits: unitSum / productStats.length,
      maxRevenue: maxRev,
    };
  }, [productStats]);

  // Normalized 100% payment mix per product
  const paymentMixByProduct = useMemo(() => {
    return productStats.map((p) => {
      const row: Record<string, string | number> = {
        product: p.product,
        shortName: p.shortName,
      };
      for (const method of allPaymentMethods) {
        const count = p.paymentBreakdown[method] ?? 0;
        row[method] = p.units > 0 ? Math.round((count / p.units) * 1000) / 10 : 0;
      }
      return row;
    });
  }, [productStats, allPaymentMethods]);

  const axisStroke = isDark ? '#94A3B8' : '#64748B';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const renderSortIcon = (key: ProductSortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="ml-1 inline h-3 w-3" aria-hidden="true" />
    ) : (
      <ArrowUp className="ml-1 inline h-3 w-3" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Top 2-col visual analysis */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Price vs. Demand Quadrant Scatter */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Price vs. Demand Quadrant
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Dashed reference lines mark catalog averages ({formatCurrency(meanPrice)} price ·{' '}
              {meanUnits.toFixed(1)} units). Bubble size reflects total revenue.
            </p>
          </div>
          <div className="mt-4 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 14, right: 24, bottom: 22, left: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  type="number"
                  dataKey="unitPrice"
                  name="Unit Price"
                  domain={['dataMin - 10', 'dataMax + 15']}
                  tickFormatter={(v) => `$${v}`}
                  tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                  label={{
                    value: 'Unit Price ($)',
                    position: 'insideBottom',
                    offset: -12,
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
                <ZAxis type="number" dataKey="revenue" range={[100, 620]} />
                <ReferenceLine x={meanPrice} stroke={axisStroke} strokeDasharray="4 4" />
                <ReferenceLine y={meanUnits} stroke={axisStroke} strokeDasharray="4 4" />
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
                          <div>Unit Price: {formatCurrency(p.unitPrice)}</div>
                          <div>Units Sold: {p.units}</div>
                          <div>Total Revenue: {formatCurrency(p.revenue)}</div>
                          <div>Revenue Share: {formatPercent(p.revenueShare)}</div>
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
                      fillOpacity={
                        activeProducts.length === 0 || activeProducts.includes(p.product)
                          ? 0.88
                          : 0.25
                      }
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Payment Method Mix per Product (100% Stacked) */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Payment Channel Share by Product
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              100% normalized breakdown showing how buyers paid for each catalog item.
            </p>
          </div>
          <div className="mt-4 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={paymentMixByProduct}
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: axisStroke, fontFamily: 'IBM Plex Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={130}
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
                  formatter={(val: unknown, name: unknown) => [`${val}%`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {allPaymentMethods.map((method, idx) => (
                  <Bar
                    key={method}
                    dataKey={method}
                    stackId="mix"
                    fill={getPaymentColor(method, idx)}
                    barSize={16}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Complete Sortable Catalog Performance Ledger */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Catalog Performance Ledger
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Click any column header to sort, or click a product row to isolate it across the dashboard.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {productStats.length} active products
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <th className="px-6 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('product')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Product {renderSortIcon('product')}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Price Tier</th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('unitPrice')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Unit Price {renderSortIcon('unitPrice')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('units')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Units Sold {renderSortIcon('units')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('revenue')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Total Revenue {renderSortIcon('revenue')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('revenueShare')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Share {renderSortIcon('revenueShare')}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Top Payment</th>
                <th className="w-40 px-6 py-3 font-medium">Relative Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedProducts.map((p) => {
                const isSelected = activeProducts.includes(p.product);
                const widthPct = maxRevenue > 0 ? (p.revenue / maxRevenue) * 100 : 0;
                return (
                  <tr
                    key={p.product}
                    onClick={() => onToggleProduct(p.product)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      isSelected ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {p.product}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                      {p.priceTier}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                      {formatCurrency(p.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                      {p.units}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(p.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                      {formatPercent(p.revenueShare)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {p.topPaymentMethod}
                    </td>
                    <td className="px-6 py-3">
                      <div className="h-2 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-xs bg-blue-700 dark:bg-blue-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
