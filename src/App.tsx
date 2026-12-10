import {
  BarChart3,
  CalendarRange,
  Download,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Moon,
  Package,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChartStudioView } from './components/ChartStudioView';
import { CsvImportModal } from './components/CsvImportModal';
import { FilterBar } from './components/FilterBar';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { OrdersView } from './components/OrdersView';
import { OverviewView } from './components/OverviewView';
import { ProductsView } from './components/ProductsView';
import { TrendsView } from './components/TrendsView';
import type { DashboardFilters, DashboardView, SaleRecord } from './types/sales';
import {
  buildOrderMap,
  computeCoOccurrences,
  computeDayOfWeekStats,
  computeKpis,
  computePaymentStats,
  computeProductStats,
  filterRecords,
  formatDateShort,
  getDatasetBounds,
} from './utils/analytics';
import { loadDefaultSalesDataset, serializeRecordsToCsv } from './utils/csvParser';

const NAV_ITEMS: { id: DashboardView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'studio', label: 'Chart Studio', icon: BarChart3 },
  { id: 'products', label: 'Products & Pricing', icon: Package },
  { id: 'trends', label: 'Trends & Patterns', icon: CalendarRange },
  { id: 'orders', label: 'Orders Ledger', icon: ListOrdered },
];

const VIEW_TITLES: Record<DashboardView, string> = {
  overview: 'Overview',
  studio: 'Chart Studio',
  products: 'Products & Pricing',
  trends: 'Trends & Patterns',
  orders: 'Orders Ledger',
};

export default function App() {
  const [records, setRecords] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [datasetName, setDatasetName] = useState('Sales_data_5e94d700.csv');
  const [isCustomDataset, setIsCustomDataset] = useState(false);

  const [activeView, setActiveView] = useState<DashboardView>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('tt-dashboard-theme') === 'dark';
  });

  const [filters, setFilters] = useState<DashboardFilters>({
    dateStart: '',
    dateEnd: '',
    paymentMethods: [],
    products: [],
    orderType: 'all',
    searchQuery: '',
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('tt-dashboard-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const initializeDataset = useCallback((loaded: SaleRecord[], name: string, custom: boolean) => {
    const nextBounds = getDatasetBounds(loaded);
    setRecords(loaded);
    setDatasetName(name);
    setIsCustomDataset(custom);
    setFilters({
      dateStart: nextBounds.minDate,
      dateEnd: nextBounds.maxDate,
      paymentMethods: [],
      products: [],
      orderType: 'all',
      searchQuery: '',
    });
    setSelectedOrderNumber(null);
  }, []);

  const loadDefault = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await loadDefaultSalesDataset();
      initializeDataset(data, 'Sales_data_5e94d700.csv', false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load sales data.');
    } finally {
      setLoading(false);
    }
  }, [initializeDataset]);

  useEffect(() => {
    void loadDefault();
  }, [loadDefault]);

  const bounds = useMemo(() => getDatasetBounds(records), [records]);
  const fullOrderMap = useMemo(() => buildOrderMap(records), [records]);

  const filteredRecords = useMemo(
    () => filterRecords(records, filters, fullOrderMap),
    [records, filters, fullOrderMap]
  );

  const kpis = useMemo(() => computeKpis(filteredRecords), [filteredRecords]);
  const productStats = useMemo(() => computeProductStats(filteredRecords), [filteredRecords]);
  const paymentStats = useMemo(() => computePaymentStats(filteredRecords), [filteredRecords]);
  const dayOfWeekStats = useMemo(() => computeDayOfWeekStats(filteredRecords), [filteredRecords]);
  const coOccurrences = useMemo(() => computeCoOccurrences(filteredRecords), [filteredRecords]);

  const hasActiveFilters = useMemo(() => {
    return (
      (bounds.minDate !== '' && filters.dateStart !== bounds.minDate) ||
      (bounds.maxDate !== '' && filters.dateEnd !== bounds.maxDate) ||
      filters.paymentMethods.length > 0 ||
      filters.products.length > 0 ||
      filters.orderType !== 'all' ||
      filters.searchQuery.trim().length > 0
    );
  }, [bounds, filters]);

  const resetFilters = () => {
    setFilters({
      dateStart: bounds.minDate,
      dateEnd: bounds.maxDate,
      paymentMethods: [],
      products: [],
      orderType: 'all',
      searchQuery: '',
    });
  };

  const toggleProductFilter = (product: string) => {
    setFilters((prev) => {
      const exists = prev.products.includes(product);
      return {
        ...prev,
        products: exists ? prev.products.filter((p) => p !== product) : [product],
      };
    });
  };

  const togglePaymentFilter = (method: string) => {
    setFilters((prev) => {
      const exists = prev.paymentMethods.includes(method);
      return {
        ...prev,
        paymentMethods: exists
          ? prev.paymentMethods.filter((m) => m !== method)
          : [...prev.paymentMethods, method],
      };
    });
  };

  const handleExportCsv = () => {
    const csvContent = serializeRecordsToCsv(filteredRecords);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tailor-thread-sales-${filters.dateStart || 'all'}-to-${
      filters.dateEnd || 'all'
    }.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedOrder = selectedOrderNumber
    ? fullOrderMap.get(selectedOrderNumber) ?? null
    : null;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center border-b border-slate-200 px-6 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-white">
            Tailor &amp; Thread
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Primary dashboard views">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Dataset metadata + Theme switcher */}
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <div className="truncate font-medium text-slate-700 dark:text-slate-300" title={datasetName}>
              {datasetName}
            </div>
            {bounds.minDate && bounds.maxDate && (
              <div className="font-mono text-[11px] tabular-nums">
                {formatDateShort(bounds.minDate)} – {formatDateShort(bounds.maxDate)}
              </div>
            )}
            <div className="font-mono text-[11px] tabular-nums">
              {records.length} items · {fullOrderMap.size} orders
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>{isDark ? 'Light Appearance' : 'Dark Appearance'}</span>
            {isDark ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="flex h-full w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Tailor &amp; Thread
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <span>{isDark ? 'Light Appearance' : 'Dark Appearance'}</span>
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 2 primary actions on right */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
                Sales Analytics
              </span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                {VIEW_TITLES[activeView]}
              </h1>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        {/* Global Interactive Filter Toolbar */}
        {!loading && !loadError && records.length > 0 && (
          <FilterBar
            filters={filters}
            onChange={setFilters}
            onReset={resetFilters}
            bounds={bounds}
            totalRecords={records.length}
            filteredRecords={filteredRecords.length}
            filteredOrders={kpis.uniqueOrders}
            hasActiveFilters={hasActiveFilters}
          />
        )}

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-6">
          {loading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading sales data">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  />
                ))}
              </div>
              <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            </div>
          ) : loadError ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Unable to Load Sales Data
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadDefault()}
                className="mt-5 inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Loading Dataset
              </button>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                No Matching Sales Records
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                No orders match the current combination of date range, payment method, product, and search filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  records={filteredRecords}
                  kpis={kpis}
                  productStats={productStats}
                  paymentStats={paymentStats}
                  allPaymentMethods={bounds.allPaymentMethods}
                  isDark={isDark}
                  activeProducts={filters.products}
                  activePayments={filters.paymentMethods}
                  onToggleProduct={toggleProductFilter}
                  onTogglePayment={togglePaymentFilter}
                  onOpenStudio={() => setActiveView('studio')}
                />
              )}

              {activeView === 'studio' && (
                <ChartStudioView
                  records={filteredRecords}
                  productStats={productStats}
                  fullOrderMap={fullOrderMap}
                  isDark={isDark}
                />
              )}

              {activeView === 'products' && (
                <ProductsView
                  productStats={productStats}
                  allPaymentMethods={bounds.allPaymentMethods}
                  isDark={isDark}
                  activeProducts={filters.products}
                  onToggleProduct={toggleProductFilter}
                />
              )}

              {activeView === 'trends' && (
                <TrendsView
                  records={filteredRecords}
                  dayOfWeekStats={dayOfWeekStats}
                  coOccurrences={coOccurrences}
                  allPaymentMethods={bounds.allPaymentMethods}
                  isDark={isDark}
                  onSelectOrder={setSelectedOrderNumber}
                />
              )}

              {activeView === 'orders' && (
                <OrdersView
                  records={filteredRecords}
                  onSelectOrder={setSelectedOrderNumber}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Order Detail Slide-Over */}
      <OrderDetailDrawer
        order={selectedOrder}
        overallAov={kpis.avgOrderValue}
        onClose={() => setSelectedOrderNumber(null)}
        onFilterByProduct={toggleProductFilter}
      />

      {/* Import Custom CSV Modal */}
      <CsvImportModal
        isOpen={importModalOpen}
        isCustomDataset={isCustomDataset}
        datasetName={datasetName}
        onClose={() => setImportModalOpen(false)}
        onImport={(imported, name) => initializeDataset(imported, name, true)}
        onRestoreDefault={() => void loadDefault()}
      />
    </div>
  );
}
