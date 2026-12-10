import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { DashboardFilters } from '../types/sales';
import { formatDateShort } from '../utils/analytics';

interface FilterBarProps {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  onReset: () => void;
  bounds: {
    minDate: string;
    maxDate: string;
    allProducts: string[];
    allPaymentMethods: string[];
    allMonths: { key: string; label: string; start: string; end: string }[];
  };
  totalRecords: number;
  filteredRecords: number;
  filteredOrders: number;
  hasActiveFilters: boolean;
}

export function FilterBar({
  filters,
  onChange,
  onReset,
  bounds,
  totalRecords,
  filteredRecords,
  filteredOrders,
  hasActiveFilters,
}: FilterBarProps) {
  const togglePayment = (method: string) => {
    const exists = filters.paymentMethods.includes(method);
    const next = exists
      ? filters.paymentMethods.filter((m) => m !== method)
      : [...filters.paymentMethods, method];
    onChange({ ...filters, paymentMethods: next });
  };

  const activeMonthKey =
    bounds.allMonths.find((m) => filters.dateStart === m.start && filters.dateEnd === m.end)?.key ??
    (filters.dateStart === bounds.minDate && filters.dateEnd === bounds.maxDate ? 'all' : 'custom');

  return (
    <section
      aria-label="Dashboard filters"
      className="border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-3">
        {/* Row 1: Date range presets + custom date inputs + search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Period segmented control */}
            <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...filters, dateStart: bounds.minDate, dateEnd: bounds.maxDate })
                }
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeMonthKey === 'all'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                All Dates
              </button>
              {bounds.allMonths.map((month) => (
                <button
                  key={month.key}
                  type="button"
                  onClick={() =>
                    onChange({ ...filters, dateStart: month.start, dateEnd: month.end })
                  }
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeMonthKey === month.key
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {month.label}
                </button>
              ))}
            </div>

            {/* Exact date inputs */}
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <label className="sr-only" htmlFor="filter-date-start">
                Start date
              </label>
              <input
                id="filter-date-start"
                type="date"
                min={bounds.minDate}
                max={filters.dateEnd || bounds.maxDate}
                value={filters.dateStart}
                onChange={(e) => onChange({ ...filters, dateStart: e.target.value })}
                className="h-9 rounded-md border border-slate-200 bg-white px-2.5 font-mono text-xs leading-normal text-slate-800 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
              <span aria-hidden="true" className="text-slate-400">
                to
              </span>
              <label className="sr-only" htmlFor="filter-date-end">
                End date
              </label>
              <input
                id="filter-date-end"
                type="date"
                min={filters.dateStart || bounds.minDate}
                max={bounds.maxDate}
                value={filters.dateEnd}
                onChange={(e) => onChange({ ...filters, dateEnd: e.target.value })}
                className="h-9 rounded-md border border-slate-200 bg-white px-2.5 font-mono text-xs leading-normal text-slate-800 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
              placeholder="Filter order, product, payment..."
              aria-label="Search sales records"
              className="h-9 w-full rounded-md border border-slate-200 bg-white pr-8 pl-8 text-xs leading-normal text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, searchQuery: '' })}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Payment toggles, Product selector, Basket filter, & Unboxed status metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-3">
            {/* Payment toggles */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Payment:
              </span>
              {bounds.allPaymentMethods.map((method) => {
                const active = filters.paymentMethods.includes(method);
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => togglePayment(method)}
                    aria-pressed={active}
                    className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>

            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700" aria-hidden="true" />

            {/* Product select */}
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="filter-product"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Product:
              </label>
              <select
                id="filter-product"
                value={filters.products.length === 1 ? filters.products[0] : ''}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    products: e.target.value ? [e.target.value] : [],
                  })
                }
                className="h-8 max-w-[220px] rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium leading-normal text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">All Products ({bounds.allProducts.length})</option>
                {bounds.allProducts.map((product) => (
                  <option key={product} value={product}>
                    {product}
                  </option>
                ))}
              </select>
            </div>

            {/* Order size segmented control */}
            <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800/90">
              {(
                [
                  { id: 'all', label: 'All Orders' },
                  { id: 'single', label: 'Single-Item' },
                  { id: 'multi', label: 'Multi-Item' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...filters, orderType: opt.id })}
                  className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    filters.orderType === opt.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right side: clean unboxed summary + reset */}
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {filteredRecords} of {totalRecords} items
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{filteredOrders} orders</span>
            {filters.dateStart && filters.dateEnd && (
              <>
                <span aria-hidden="true" className="hidden md:inline">
                  ·
                </span>
                <span className="hidden font-mono tabular-nums md:inline">
                  {formatDateShort(filters.dateStart)} – {formatDateShort(filters.dateEnd)}
                </span>
              </>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onReset}
                className="ml-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
