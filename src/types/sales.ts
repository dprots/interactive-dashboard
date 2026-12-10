export type PriceTier = 'Under $80' | '$80–$100' | 'Over $100';

export interface SaleRecord {
  id: string;
  orderNumber: string;
  product: string;
  price: number;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g., Aug 2025
  weekKey: string; // YYYY-MM-DD of Monday
  weekLabel: string; // e.g., Aug 11
  dayOfWeek: number; // 0 = Mon ... 6 = Sun
  dayName: string; // Mon..Sun
  priceTier: PriceTier;
}

export interface OrderSummary {
  orderNumber: string;
  date: string;
  items: SaleRecord[];
  itemCount: number;
  totalAmount: number;
  paymentMethods: string[];
  isMultiItem: boolean;
  isSplitPayment: boolean;
}

export interface DashboardFilters {
  dateStart: string;
  dateEnd: string;
  paymentMethods: string[]; // empty = all
  products: string[]; // empty = all
  orderType: 'all' | 'single' | 'multi';
  searchQuery: string;
}

export type DashboardView = 'overview' | 'studio' | 'products' | 'trends' | 'orders';

export type TimeGranularity = 'daily' | 'weekly' | 'monthly';
export type MetricKey = 'revenue' | 'units' | 'orders' | 'avgPrice';

export interface KpiSummary {
  totalRevenue: number;
  uniqueOrders: number;
  itemsSold: number;
  avgOrderValue: number;
  avgItemPrice: number;
  avgItemsPerOrder: number;
  multiItemOrders: number;
  multiItemRate: number;
  splitPaymentOrders: number;
  activeDays: number;
  avgDailyRevenue: number;
  peakDay: { date: string; revenue: number; orders: number } | null;
  topProduct: { product: string; revenue: number; units: number } | null;
  topPayment: { method: string; revenue: number; share: number } | null;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  fullLabel: string;
  revenue: number;
  units: number;
  orders: number;
  avgOrderValue: number;
  cumulativeRevenue: number;
  movingAvg7d: number;
  byPayment: Record<string, number>;
  [paymentMethod: string]: string | number | Record<string, number>;
}

export interface ProductStats {
  product: string;
  shortName: string;
  unitPrice: number;
  priceTier: PriceTier;
  units: number;
  revenue: number;
  revenueShare: number;
  uniqueOrders: number;
  topPaymentMethod: string;
  paymentBreakdown: Record<string, number>;
}

export interface PaymentStats {
  method: string;
  revenue: number;
  revenueShare: number;
  units: number;
  unitShare: number;
  uniqueOrders: number;
  avgItemPrice: number;
  color: string;
}

export interface DayOfWeekStats {
  dayIndex: number;
  dayName: string;
  fullDayName: string;
  revenue: number;
  units: number;
  orders: number;
  avgOrderValue: number;
  occurrences: number;
  avgRevenuePerDay: number;
}

export interface CoOccurrencePair {
  productA: string;
  productB: string;
  count: number;
  combinedRevenue: number;
  orderNumbers: string[];
}

export interface StudioDataPoint {
  key: string;
  label: string;
  value: number;
  revenue: number;
  units: number;
  orders: number;
  avgPrice: number;
  share: number;
  breakdown: Record<string, number>;
  [seriesKey: string]: string | number | Record<string, number>;
}
