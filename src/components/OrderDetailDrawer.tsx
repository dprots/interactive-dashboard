import { X } from 'lucide-react';
import type { OrderSummary } from '../types/sales';
import { formatCurrency, formatDateFull } from '../utils/analytics';

interface OrderDetailDrawerProps {
  order: OrderSummary | null;
  overallAov: number;
  onClose: () => void;
  onFilterByProduct: (product: string) => void;
}

export function OrderDetailDrawer({
  order,
  overallAov,
  onClose,
  onFilterByProduct,
}: OrderDetailDrawerProps) {
  if (!order) return null;

  const deltaVsAov = overallAov > 0 ? ((order.totalAmount - overallAov) / overallAov) * 100 : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Order Summary
            </div>
            <h2
              id="order-drawer-title"
              className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-white"
            >
              {order.orderNumber}
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">{formatDateFull(order.date)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
              </span>
              {order.isSplitPayment && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    Split payment
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Key order metrics */}
          <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 pb-5 dark:divide-slate-800 dark:border-slate-800">
            <div className="pr-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Order Total</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
                {formatCurrency(order.totalAmount)}
              </div>
            </div>
            <div className="pl-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">vs. Filtered AOV</div>
              <div
                className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                  deltaVsAov >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {deltaVsAov >= 0 ? '+' : ''}
                {deltaVsAov.toFixed(1)}%
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                Avg {formatCurrency(overallAov)}
              </div>
            </div>
          </div>

          {/* Line items list */}
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Line Items
            </h3>
            <div className="mt-3 divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByProduct(item.product);
                        onClose();
                      }}
                      className="text-left text-sm font-medium text-slate-900 hover:text-blue-700 hover:underline dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {item.product}
                    </button>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.paymentMethod}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.priceTier}</span>
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatCurrency(item.price)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payment channels used */}
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Payment Channels Used
            </h3>
            <div className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {order.paymentMethods.map((method) => {
                const subtotal = order.items
                  .filter((i) => i.paymentMethod === method)
                  .reduce((s, i) => s + i.price, 0);
                return (
                  <div key={method} className="flex items-center justify-between py-1">
                    <span>{method}</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-white">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close Order Details
          </button>
        </div>
      </aside>
    </div>
  );
}
