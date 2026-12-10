import type {
  CoOccurrencePair,
  DashboardFilters,
  DayOfWeekStats,
  KpiSummary,
  MetricKey,
  OrderSummary,
  PaymentStats,
  ProductStats,
  SaleRecord,
  StudioDataPoint,
  TimeGranularity,
  TimeSeriesPoint,
} from '../types/sales';

export const PAYMENT_COLORS: Record<string, string> = {
  'Credit Card': '#1D4ED8',
  eWallet: '#0F766E',
  'Debit Card': '#B45309',
  Cash: '#475569',
};

export const SERIES_PALETTE = [
  '#1D4ED8', // Cobalt
  '#0F766E', // Deep Teal
  '#B45309', // Burnished Ochre
  '#475569', // Cool Slate
  '#4338CA', // Indigo
  '#0369A1', // Steel Blue
  '#047857', // Forest Emerald
  '#9A3412', // Rust Sienna
  '#6D28D9', // Royal Violet
  '#334155', // Graphite
  '#0E7490', // Dark Cyan
  '#A16207', // Olive Gold
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_DAYS_MON_FIRST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function getPaymentColor(method: string, index = 0): string {
  return PAYMENT_COLORS[method] ?? SERIES_PALETTE[index % SERIES_PALETTE.length];
}

export function formatCurrency(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrencyCompact(value: number): string {
  if (Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(value >= 10000 ? 1 : 2)}k`;
  }
  return formatCurrency(value, 0);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${MONTH_SHORT[m - 1]} ${d}`;
}

export function formatDateFull(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${MONTH_SHORT[m - 1]} ${d}, ${y}`;
}

export function shortenProductName(name: string): string {
  return name
    .replace('Technical Performance Joggers', 'Performance Joggers')
    .replace('Flannel-Lined Canvas Work Pants', 'Canvas Work Pants')
    .replace('Double-Pleated Khaki Trousers', 'Khaki Trousers')
    .replace('Relaxed Fit Corduroy Trousers', 'Corduroy Trousers')
    .replace('Tailored Wool Dress Trousers', 'Wool Dress Trousers')
    .replace('Premium Tailored Trousers', 'Premium Tailored')
    .replace('Drawstring Linen Trousers', 'Linen Trousers')
    .replace('Striped Seersucker Trousers', 'Seersucker Trousers')
    .replace('Multi-Pocket Cargo Shorts', 'Cargo Shorts')
    .replace('Classic Denim Overalls', 'Denim Overalls')
    .replace('Slim-Fit Denim Jeans', 'Slim-Fit Jeans')
    .replace('Classic Fit Chinos', 'Classic Chinos');
}

export function buildOrderMap(records: SaleRecord[]): Map<string, OrderSummary> {
  const grouped = new Map<string, SaleRecord[]>();
  for (const r of records) {
    const existing = grouped.get(r.orderNumber);
    if (existing) {
      existing.push(r);
    } else {
      grouped.set(r.orderNumber, [r]);
    }
  }

  const summaries = new Map<string, OrderSummary>();
  for (const [orderNumber, items] of grouped.entries()) {
    const paymentSet = new Set(items.map((i) => i.paymentMethod));
    const totalAmount = items.reduce((sum, i) => sum + i.price, 0);
    summaries.set(orderNumber, {
      orderNumber,
      date: items[0].date,
      items,
      itemCount: items.length,
      totalAmount,
      paymentMethods: Array.from(paymentSet),
      isMultiItem: items.length > 1,
      isSplitPayment: paymentSet.size > 1,
    });
  }
  return summaries;
}

export function getDatasetBounds(records: SaleRecord[]): {
  minDate: string;
  maxDate: string;
  allProducts: string[];
  allPaymentMethods: string[];
  allMonths: { key: string; label: string; start: string; end: string }[];
} {
  if (records.length === 0) {
    return { minDate: '', maxDate: '', allProducts: [], allPaymentMethods: [], allMonths: [] };
  }

  let minDate = records[0].date;
  let maxDate = records[0].date;
  const productSet = new Set<string>();
  const paymentSet = new Set<string>();
  const monthBounds = new Map<string, { label: string; start: string; end: string }>();

  for (const r of records) {
    if (r.date < minDate) minDate = r.date;
    if (r.date > maxDate) maxDate = r.date;
    productSet.add(r.product);
    paymentSet.add(r.paymentMethod);

    const mb = monthBounds.get(r.monthKey);
    if (!mb) {
      monthBounds.set(r.monthKey, { label: r.monthLabel, start: r.date, end: r.date });
    } else {
      if (r.date < mb.start) mb.start = r.date;
      if (r.date > mb.end) mb.end = r.date;
    }
  }

  const allMonths = Array.from(monthBounds.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => ({ key, ...val }));

  return {
    minDate,
    maxDate,
    allProducts: Array.from(productSet).sort((a, b) => a.localeCompare(b)),
    allPaymentMethods: Array.from(paymentSet).sort((a, b) => a.localeCompare(b)),
    allMonths,
  };
}

export function filterRecords(
  records: SaleRecord[],
  filters: DashboardFilters,
  fullOrderMap: Map<string, OrderSummary>
): SaleRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return records.filter((r) => {
    if (filters.dateStart && r.date < filters.dateStart) return false;
    if (filters.dateEnd && r.date > filters.dateEnd) return false;
    if (filters.paymentMethods.length > 0 && !filters.paymentMethods.includes(r.paymentMethod)) {
      return false;
    }
    if (filters.products.length > 0 && !filters.products.includes(r.product)) {
      return false;
    }
    if (filters.orderType !== 'all') {
      const orderInfo = fullOrderMap.get(r.orderNumber);
      const isMulti = orderInfo ? orderInfo.isMultiItem : false;
      if (filters.orderType === 'multi' && !isMulti) return false;
      if (filters.orderType === 'single' && isMulti) return false;
    }
    if (query) {
      const haystack = `${r.orderNumber} ${r.product} ${r.paymentMethod} ${r.date}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function computeKpis(records: SaleRecord[]): KpiSummary {
  const itemsSold = records.length;
  const totalRevenue = records.reduce((sum, r) => sum + r.price, 0);
  const orderMap = buildOrderMap(records);
  const orders = Array.from(orderMap.values());
  const uniqueOrders = orders.length;
  const avgOrderValue = uniqueOrders > 0 ? totalRevenue / uniqueOrders : 0;
  const avgItemPrice = itemsSold > 0 ? totalRevenue / itemsSold : 0;
  const avgItemsPerOrder = uniqueOrders > 0 ? itemsSold / uniqueOrders : 0;

  const multiItemOrders = orders.filter((o) => o.isMultiItem).length;
  const multiItemRate = uniqueOrders > 0 ? multiItemOrders / uniqueOrders : 0;
  const splitPaymentOrders = orders.filter((o) => o.isSplitPayment).length;

  const dayMap = new Map<string, { revenue: number; orders: Set<string> }>();
  for (const r of records) {
    const existing = dayMap.get(r.date);
    if (existing) {
      existing.revenue += r.price;
      existing.orders.add(r.orderNumber);
    } else {
      dayMap.set(r.date, { revenue: r.price, orders: new Set([r.orderNumber]) });
    }
  }

  const activeDays = dayMap.size;
  const avgDailyRevenue = activeDays > 0 ? totalRevenue / activeDays : 0;

  let peakDay: KpiSummary['peakDay'] = null;
  for (const [date, info] of dayMap.entries()) {
    if (!peakDay || info.revenue > peakDay.revenue) {
      peakDay = { date, revenue: info.revenue, orders: info.orders.size };
    }
  }

  const products = computeProductStats(records);
  const topProduct =
    products.length > 0
      ? { product: products[0].product, revenue: products[0].revenue, units: products[0].units }
      : null;

  const payments = computePaymentStats(records);
  const topPayment =
    payments.length > 0
      ? { method: payments[0].method, revenue: payments[0].revenue, share: payments[0].revenueShare }
      : null;

  return {
    totalRevenue,
    uniqueOrders,
    itemsSold,
    avgOrderValue,
    avgItemPrice,
    avgItemsPerOrder,
    multiItemOrders,
    multiItemRate,
    splitPaymentOrders,
    activeDays,
    avgDailyRevenue,
    peakDay,
    topProduct,
    topPayment,
  };
}

function enumerateDateRange(startIso: string, endIso: string): string[] {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const current = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const dates: string[] = [];
  let guard = 0;
  while (current <= end && guard < 1000) {
    const y = current.getUTCFullYear();
    const m = String(current.getUTCMonth() + 1).padStart(2, '0');
    const d = String(current.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    current.setUTCDate(current.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

export function computeTimeSeries(
  records: SaleRecord[],
  granularity: TimeGranularity,
  allPaymentMethods: string[]
): TimeSeriesPoint[] {
  if (records.length === 0) return [];

  const buckets = new Map<
    string,
    {
      label: string;
      fullLabel: string;
      revenue: number;
      units: number;
      orderSet: Set<string>;
      byPayment: Record<string, number>;
    }
  >();

  const initBucket = (key: string, label: string, fullLabel: string) => {
    const byPayment: Record<string, number> = {};
    for (const pm of allPaymentMethods) byPayment[pm] = 0;
    buckets.set(key, {
      label,
      fullLabel,
      revenue: 0,
      units: 0,
      orderSet: new Set<string>(),
      byPayment,
    });
  };

  if (granularity === 'daily') {
    const sortedDates = records.map((r) => r.date).sort();
    const fullDates = enumerateDateRange(sortedDates[0], sortedDates[sortedDates.length - 1]);
    for (const date of fullDates) {
      initBucket(date, formatDateShort(date), formatDateFull(date));
    }
  }

  for (const r of records) {
    let key: string;
    let label: string;
    let fullLabel: string;

    if (granularity === 'daily') {
      key = r.date;
      label = formatDateShort(r.date);
      fullLabel = formatDateFull(r.date);
    } else if (granularity === 'weekly') {
      key = r.weekKey;
      label = `Wk ${r.weekLabel}`;
      fullLabel = `Week of ${formatDateFull(r.weekKey)}`;
    } else {
      key = r.monthKey;
      label = r.monthLabel;
      fullLabel = r.monthLabel;
    }

    if (!buckets.has(key)) {
      initBucket(key, label, fullLabel);
    }
    const bucket = buckets.get(key)!;
    bucket.revenue += r.price;
    bucket.units += 1;
    bucket.orderSet.add(r.orderNumber);
    bucket.byPayment[r.paymentMethod] = (bucket.byPayment[r.paymentMethod] ?? 0) + r.price;
  }

  const sortedEntries = Array.from(buckets.entries()).sort(([a], [b]) => a.localeCompare(b));
  let cumulativeRevenue = 0;
  const rawRevenues: number[] = [];

  return sortedEntries.map(([key, bucket], idx) => {
    cumulativeRevenue += bucket.revenue;
    rawRevenues.push(bucket.revenue);
    const windowStart = Math.max(0, idx - 6);
    const windowSlice = rawRevenues.slice(windowStart, idx + 1);
    const movingAvg7d = windowSlice.reduce((a, b) => a + b, 0) / windowSlice.length;
    const orderCount = bucket.orderSet.size;
    const avgOrderValue = orderCount > 0 ? bucket.revenue / orderCount : 0;

    return {
      key,
      label: bucket.label,
      fullLabel: bucket.fullLabel,
      revenue: bucket.revenue,
      units: bucket.units,
      orders: orderCount,
      avgOrderValue,
      cumulativeRevenue,
      movingAvg7d: Math.round(movingAvg7d * 100) / 100,
      byPayment: bucket.byPayment,
      ...bucket.byPayment,
    };
  });
}

export function computeProductStats(records: SaleRecord[]): ProductStats[] {
  const totalRevenue = records.reduce((sum, r) => sum + r.price, 0);
  const map = new Map<
    string,
    {
      priceSum: number;
      units: number;
      priceTier: SaleRecord['priceTier'];
      orders: Set<string>;
      payments: Record<string, number>;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.product);
    if (existing) {
      existing.priceSum += r.price;
      existing.units += 1;
      existing.orders.add(r.orderNumber);
      existing.payments[r.paymentMethod] = (existing.payments[r.paymentMethod] ?? 0) + 1;
    } else {
      map.set(r.product, {
        priceSum: r.price,
        units: 1,
        priceTier: r.priceTier,
        orders: new Set([r.orderNumber]),
        payments: { [r.paymentMethod]: 1 },
      });
    }
  }

  return Array.from(map.entries())
    .map(([product, data]) => {
      const topPaymentEntry = Object.entries(data.payments).sort((a, b) => b[1] - a[1])[0];
      return {
        product,
        shortName: shortenProductName(product),
        unitPrice: data.priceSum / data.units,
        priceTier: data.priceTier,
        units: data.units,
        revenue: data.priceSum,
        revenueShare: totalRevenue > 0 ? data.priceSum / totalRevenue : 0,
        uniqueOrders: data.orders.size,
        topPaymentMethod: topPaymentEntry ? topPaymentEntry[0] : '—',
        paymentBreakdown: data.payments,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units);
}

export function computePaymentStats(records: SaleRecord[]): PaymentStats[] {
  const totalRevenue = records.reduce((sum, r) => sum + r.price, 0);
  const totalUnits = records.length;
  const map = new Map<string, { revenue: number; units: number; orders: Set<string> }>();

  for (const r of records) {
    const existing = map.get(r.paymentMethod);
    if (existing) {
      existing.revenue += r.price;
      existing.units += 1;
      existing.orders.add(r.orderNumber);
    } else {
      map.set(r.paymentMethod, {
        revenue: r.price,
        units: 1,
        orders: new Set([r.orderNumber]),
      });
    }
  }

  return Array.from(map.entries())
    .map(([method, data], idx) => ({
      method,
      revenue: data.revenue,
      revenueShare: totalRevenue > 0 ? data.revenue / totalRevenue : 0,
      units: data.units,
      unitShare: totalUnits > 0 ? data.units / totalUnits : 0,
      uniqueOrders: data.orders.size,
      avgItemPrice: data.units > 0 ? data.revenue / data.units : 0,
      color: getPaymentColor(method, idx),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function computeDayOfWeekStats(records: SaleRecord[]): DayOfWeekStats[] {
  const stats = Array.from({ length: 7 }, (_, i) => ({
    dayIndex: i,
    dayName: SHORT_DAYS_MON_FIRST[i],
    fullDayName: FULL_DAYS_MON_FIRST[i],
    revenue: 0,
    units: 0,
    orderSet: new Set<string>(),
    dateSet: new Set<string>(),
  }));

  for (const r of records) {
    const bucket = stats[r.dayOfWeek];
    bucket.revenue += r.price;
    bucket.units += 1;
    bucket.orderSet.add(r.orderNumber);
    bucket.dateSet.add(r.date);
  }

  return stats.map((b) => {
    const orders = b.orderSet.size;
    const occurrences = b.dateSet.size;
    return {
      dayIndex: b.dayIndex,
      dayName: b.dayName,
      fullDayName: b.fullDayName,
      revenue: b.revenue,
      units: b.units,
      orders,
      avgOrderValue: orders > 0 ? b.revenue / orders : 0,
      occurrences,
      avgRevenuePerDay: occurrences > 0 ? b.revenue / occurrences : 0,
    };
  });
}

export function computeCoOccurrences(records: SaleRecord[]): CoOccurrencePair[] {
  const orderMap = buildOrderMap(records);
  const pairMap = new Map<string, CoOccurrencePair>();

  for (const order of orderMap.values()) {
    if (order.items.length < 2) continue;
    for (let i = 0; i < order.items.length; i++) {
      for (let j = i + 1; j < order.items.length; j++) {
        const a = order.items[i];
        const b = order.items[j];
        const [first, second] = a.product <= b.product ? [a, b] : [b, a];
        const key = `${first.product}|||${second.product}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.count += 1;
          existing.combinedRevenue += first.price + second.price;
          existing.orderNumbers.push(order.orderNumber);
        } else {
          pairMap.set(key, {
            productA: first.product,
            productB: second.product,
            count: 1,
            combinedRevenue: first.price + second.price,
            orderNumbers: [order.orderNumber],
          });
        }
      }
    }
  }

  return Array.from(pairMap.values()).sort(
    (a, b) => b.count - a.count || b.combinedRevenue - a.combinedRevenue
  );
}

export type StudioGroupBy =
  | 'product'
  | 'paymentMethod'
  | 'date'
  | 'week'
  | 'month'
  | 'dayOfWeek'
  | 'priceTier'
  | 'basketSize';

export type StudioBreakdownBy = 'none' | 'paymentMethod' | 'month' | 'priceTier';
export type StudioSortOrder = 'valueDesc' | 'valueAsc' | 'labelAsc';

export function computeStudioData(
  records: SaleRecord[],
  groupBy: StudioGroupBy,
  metric: MetricKey,
  breakdownBy: StudioBreakdownBy,
  sortOrder: StudioSortOrder,
  fullOrderMap: Map<string, OrderSummary>
): { data: StudioDataPoint[]; seriesKeys: string[] } {
  const totalRevenue = records.reduce((s, r) => s + r.price, 0);
  const seriesSet = new Set<string>();

  const getGroupKeyAndLabel = (r: SaleRecord): { key: string; label: string; sortKey: string } => {
    switch (groupBy) {
      case 'product':
        return { key: r.product, label: shortenProductName(r.product), sortKey: r.product };
      case 'paymentMethod':
        return { key: r.paymentMethod, label: r.paymentMethod, sortKey: r.paymentMethod };
      case 'date':
        return { key: r.date, label: formatDateShort(r.date), sortKey: r.date };
      case 'week':
        return { key: r.weekKey, label: `Wk ${r.weekLabel}`, sortKey: r.weekKey };
      case 'month':
        return { key: r.monthKey, label: r.monthLabel, sortKey: r.monthKey };
      case 'dayOfWeek':
        return { key: String(r.dayOfWeek), label: r.dayName, sortKey: String(r.dayOfWeek) };
      case 'priceTier': {
        const orderMapTier: Record<string, string> = {
          'Under $80': '1',
          '$80–$100': '2',
          'Over $100': '3',
        };
        return { key: r.priceTier, label: r.priceTier, sortKey: orderMapTier[r.priceTier] ?? '9' };
      }
      case 'basketSize': {
        const isMulti = fullOrderMap.get(r.orderNumber)?.isMultiItem ?? false;
        return isMulti
          ? { key: 'Multi-Item Order', label: 'Multi-Item Orders', sortKey: '2' }
          : { key: 'Single-Item Order', label: 'Single-Item Orders', sortKey: '1' };
      }
    }
  };

  const getBreakdownKey = (r: SaleRecord): string | null => {
    if (breakdownBy === 'none') return null;
    if (breakdownBy === 'paymentMethod') return r.paymentMethod;
    if (breakdownBy === 'month') return r.monthLabel;
    if (breakdownBy === 'priceTier') return r.priceTier;
    return null;
  };

  const buckets = new Map<
    string,
    {
      label: string;
      sortKey: string;
      revenue: number;
      units: number;
      orderSet: Set<string>;
      breakdownRevenue: Record<string, number>;
      breakdownUnits: Record<string, number>;
      breakdownOrders: Record<string, Set<string>>;
    }
  >();

  for (const r of records) {
    const g = getGroupKeyAndLabel(r);
    if (!buckets.has(g.key)) {
      buckets.set(g.key, {
        label: g.label,
        sortKey: g.sortKey,
        revenue: 0,
        units: 0,
        orderSet: new Set(),
        breakdownRevenue: {},
        breakdownUnits: {},
        breakdownOrders: {},
      });
    }
    const b = buckets.get(g.key)!;
    b.revenue += r.price;
    b.units += 1;
    b.orderSet.add(r.orderNumber);

    const bk = getBreakdownKey(r);
    if (bk) {
      seriesSet.add(bk);
      b.breakdownRevenue[bk] = (b.breakdownRevenue[bk] ?? 0) + r.price;
      b.breakdownUnits[bk] = (b.breakdownUnits[bk] ?? 0) + 1;
      if (!b.breakdownOrders[bk]) b.breakdownOrders[bk] = new Set();
      b.breakdownOrders[bk].add(r.orderNumber);
    }
  }

  const seriesKeys = Array.from(seriesSet).sort((a, b) => {
    const tierOrder = ['Under $80', '$80–$100', 'Over $100'];
    const monthOrder = ['Aug 2025', 'Sep 2025', 'Oct 2025'];
    if (tierOrder.includes(a) && tierOrder.includes(b)) {
      return tierOrder.indexOf(a) - tierOrder.indexOf(b);
    }
    if (monthOrder.includes(a) && monthOrder.includes(b)) {
      return monthOrder.indexOf(a) - monthOrder.indexOf(b);
    }
    return a.localeCompare(b);
  });

  const points: (StudioDataPoint & { _sortKey: string })[] = Array.from(buckets.entries()).map(
    ([key, b]) => {
      const orders = b.orderSet.size;
      const avgPrice = b.units > 0 ? b.revenue / b.units : 0;
      const value =
        metric === 'revenue'
          ? b.revenue
          : metric === 'units'
            ? b.units
            : metric === 'orders'
              ? orders
              : Math.round(avgPrice * 100) / 100;

      const breakdown: Record<string, number> = {};
      for (const sk of seriesKeys) {
        if (metric === 'revenue') {
          breakdown[sk] = b.breakdownRevenue[sk] ?? 0;
        } else if (metric === 'units') {
          breakdown[sk] = b.breakdownUnits[sk] ?? 0;
        } else if (metric === 'orders') {
          breakdown[sk] = b.breakdownOrders[sk]?.size ?? 0;
        } else {
          const u = b.breakdownUnits[sk] ?? 0;
          breakdown[sk] = u > 0 ? Math.round(((b.breakdownRevenue[sk] ?? 0) / u) * 100) / 100 : 0;
        }
      }

      return {
        key,
        label: b.label,
        value,
        revenue: b.revenue,
        units: b.units,
        orders,
        avgPrice: Math.round(avgPrice * 100) / 100,
        share: totalRevenue > 0 ? b.revenue / totalRevenue : 0,
        breakdown,
        ...breakdown,
        _sortKey: b.sortKey,
      };
    }
  );

  points.sort((a, b) => {
    if (sortOrder === 'valueDesc') return b.value - a.value || a._sortKey.localeCompare(b._sortKey);
    if (sortOrder === 'valueAsc') return a.value - b.value || a._sortKey.localeCompare(b._sortKey);
    return a._sortKey.localeCompare(b._sortKey);
  });

  return { data: points, seriesKeys };
}

export function computeMatrixHeatmap(
  records: SaleRecord[],
  rowMode: 'product' | 'paymentMethod',
  colMode: 'dayOfWeek' | 'paymentMethod' | 'month',
  metric: 'revenue' | 'units'
): {
  rows: string[];
  cols: string[];
  cells: Record<string, Record<string, number>>;
  maxVal: number;
  rowTotals: Record<string, number>;
  colTotals: Record<string, number>;
} {
  const rowSet = new Set<string>();
  const colSet = new Set<string>();
  const cells: Record<string, Record<string, number>> = {};
  const rowTotals: Record<string, number> = {};
  const colTotals: Record<string, number> = {};

  for (const r of records) {
    const rk = rowMode === 'product' ? shortenProductName(r.product) : r.paymentMethod;
    const ck =
      colMode === 'dayOfWeek'
        ? r.dayName
        : colMode === 'paymentMethod'
          ? r.paymentMethod
          : r.monthLabel;

    rowSet.add(rk);
    colSet.add(ck);
    if (!cells[rk]) cells[rk] = {};
    const inc = metric === 'revenue' ? r.price : 1;
    cells[rk][ck] = (cells[rk][ck] ?? 0) + inc;
    rowTotals[rk] = (rowTotals[rk] ?? 0) + inc;
    colTotals[ck] = (colTotals[ck] ?? 0) + inc;
  }

  const rows = Array.from(rowSet).sort((a, b) => (rowTotals[b] ?? 0) - (rowTotals[a] ?? 0));
  let cols: string[];
  if (colMode === 'dayOfWeek') {
    cols = SHORT_DAYS_MON_FIRST;
  } else if (colMode === 'month') {
    const order = ['Aug 2025', 'Sep 2025', 'Oct 2025'];
    cols = Array.from(colSet).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      return a.localeCompare(b);
    });
  } else {
    cols = Array.from(colSet).sort((a, b) => (colTotals[b] ?? 0) - (colTotals[a] ?? 0));
  }

  let maxVal = 0;
  for (const r of rows) {
    for (const c of cols) {
      const v = cells[r]?.[c] ?? 0;
      if (v > maxVal) maxVal = v;
    }
  }

  return { rows, cols, cells, maxVal, rowTotals, colTotals };
}
