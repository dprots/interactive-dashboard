import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { OrderSummary, SaleRecord } from '../types/sales';
import {
  buildOrderMap,
  formatCurrency,
  formatDateFull,
  shortenProductName,
} from '../utils/analytics';

interface OrdersViewProps {
  records: SaleRecord[];
  onSelectOrder: (orderNumber: string) => void;
}

type TableMode = 'items' | 'orders';
type ItemSortKey = 'orderNumber' | 'date' | 'product' | 'paymentMethod' | 'price';
type OrderSortKey = 'orderNumber' | 'date' | 'itemCount' | 'totalAmount';

export function OrdersView({ records, onSelectOrder }: OrdersViewProps) {
  const [tableMode, setTableMode] = useState<TableMode>('orders');
  const [itemSortKey, setItemSortKey] = useState<ItemSortKey>('date');
  const [itemSortDir, setItemSortDir] = useState<'asc' | 'desc'>('desc');
  const [orderSortKey, setOrderSortKey] = useState<OrderSortKey>('date');
  const [orderSortDir, setOrderSortDir] = useState<'asc' | 'desc'>('desc');

  const orders: OrderSummary[] = useMemo(() => {
    return Array.from(buildOrderMap(records).values());
  }, [records]);

  const sortedItems = useMemo(() => {
    const copy = [...records];
    const mul = itemSortDir === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      if (itemSortKey === 'price') return (a.price - b.price) * mul;
      return a[itemSortKey].localeCompare(b[itemSortKey]) * mul;
    });
    return copy;
  }, [records, itemSortKey, itemSortDir]);

  const sortedOrders = useMemo(() => {
    const copy = [...orders];
    const mul = orderSortDir === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      if (orderSortKey === 'totalAmount' || orderSortKey === 'itemCount') {
        return (a[orderSortKey] - b[orderSortKey]) * mul;
      }
      return a[orderSortKey].localeCompare(b[orderSortKey]) * mul;
    });
    return copy;
  }, [orders, orderSortKey, orderSortDir]);

  const toggleItemSort = (key: ItemSortKey) => {
    if (itemSortKey === key) {
      setItemSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setItemSortKey(key);
      setItemSortDir(key === 'price' || key === 'date' ? 'desc' : 'asc');
    }
  };

  const toggleOrderSort = (key: OrderSortKey) => {
    if (orderSortKey === key) {
      setOrderSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setOrderSortKey(key);
      setOrderSortDir(key === 'totalAmount' || key === 'date' || key === 'itemCount' ? 'desc' : 'asc');
    }
  };

  const renderSort = (active: boolean, dir: 'asc' | 'desc') => {
    if (!active) return null;
    return dir === 'desc' ? (
      <ArrowDown className="ml-1 inline h-3 w-3" aria-hidden="true" />
    ) : (
      <ArrowUp className="ml-1 inline h-3 w-3" aria-hidden="true" />
    );
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Sales Ledger
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Click any row to inspect the complete order summary, line items, and payment details.
          </p>
        </div>

        <div className="inline-flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTableMode('orders')}
            className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tableMode === 'orders'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Grouped by Order ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTableMode('items')}
            className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tableMode === 'items'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Line Items ({records.length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        {tableMode === 'orders' ? (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <th className="px-6 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleOrderSort('orderNumber')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Order # {renderSort(orderSortKey === 'orderNumber', orderSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleOrderSort('date')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Date {renderSort(orderSortKey === 'date', orderSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Products</th>
                <th className="px-4 py-3 font-medium">Payment Method</th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleOrderSort('itemCount')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Items {renderSort(orderSortKey === 'itemCount', orderSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleOrderSort('totalAmount')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Order Total {renderSort(orderSortKey === 'totalAmount', orderSortDir)}
                  </button>
                </th>
                <th className="w-10 px-4 py-3" aria-label="Details" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedOrders.map((order) => (
                <tr
                  key={order.orderNumber}
                  onClick={() => onSelectOrder(order.orderNumber)}
                  className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="whitespace-nowrap px-6 py-3 font-mono font-semibold text-blue-700 dark:text-blue-400">
                    {order.orderNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600 tabular-nums dark:text-slate-300">
                    {formatDateFull(order.date)}
                  </td>
                  <td className="max-w-md truncate px-4 py-3 text-slate-800 dark:text-slate-200">
                    {order.items.map((i) => shortenProductName(i.product)).join(' · ')}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                    {order.paymentMethods.join(' + ')}
                    {order.isSplitPayment && (
                      <span className="ml-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                        (Split)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {order.itemCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-400">
                    <ChevronRight className="inline h-4 w-4" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <th className="px-6 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleItemSort('orderNumber')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Order # {renderSort(itemSortKey === 'orderNumber', itemSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleItemSort('date')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Date {renderSort(itemSortKey === 'date', itemSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleItemSort('product')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Product {renderSort(itemSortKey === 'product', itemSortDir)}
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleItemSort('paymentMethod')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Payment Method {renderSort(itemSortKey === 'paymentMethod', itemSortDir)}
                  </button>
                </th>
                <th className="px-6 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleItemSort('price')}
                    className="inline-flex items-center hover:text-slate-900 dark:hover:text-white"
                  >
                    Price {renderSort(itemSortKey === 'price', itemSortDir)}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onSelectOrder(item.orderNumber)}
                  className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="whitespace-nowrap px-6 py-3 font-mono font-semibold text-blue-700 dark:text-blue-400">
                    {item.orderNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600 tabular-nums dark:text-slate-300">
                    {formatDateFull(item.date)}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                    {item.product}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                    {item.paymentMethod}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                    {formatCurrency(item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
