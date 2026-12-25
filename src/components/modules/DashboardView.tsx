import {
  AlertTriangle,
  ArrowRight,
  Plus,
} from 'lucide-react';
import {
  NavSection,
  Product,
  PurchaseOrder,
  SalesOrder,
  Expense,
  BranchDispatch,
  WayPlan,
} from '../../types/erp';
import { formatCompactMMK, formatMMK, formatShortDate } from '../../utils/format';
import { StatusText } from '../ui/StatusText';

interface DashboardViewProps {
  products: Product[];
  purchaseOrders: PurchaseOrder[];
  dispatches: BranchDispatch[];
  salesOrders: SalesOrder[];
  wayPlans: WayPlan[];
  expenses: Expense[];
  onNavigate: (section: NavSection) => void;
  onQuickRestock: (product: Product) => void;
  onOpenNewSO: () => void;
  onOpenNewExpense: () => void;
}

export function DashboardView({
  products,
  purchaseOrders,
  dispatches,
  salesOrders,
  wayPlans,
  expenses,
  onNavigate,
  onQuickRestock,
  onOpenNewSO,
  onOpenNewExpense,
}: DashboardViewProps) {
  const inventoryValue = products.reduce(
    (sum, p) => sum + p.stock * p.costPrice,
    0
  );
  const lowStockProducts = products.filter((p) => p.stock <= p.reorderLevel);
  const outOfStockCount = lowStockProducts.filter((p) => p.stock === 0).length;

  const openPos = purchaseOrders.filter((po) => po.status === 'Ordered');
  const openSos = salesOrders.filter(
    (so) => so.paymentStatus === 'Unpaid' || so.deliveryStatus !== 'Delivered'
  );
  const unpaidAmount = salesOrders
    .filter((so) => so.paymentStatus === 'Unpaid')
    .reduce((sum, so) => sum + so.quantity * so.unitPrice, 0);

  const totalSales = salesOrders.reduce(
    (sum, so) => sum + so.quantity * so.unitPrice,
    0
  );
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const netBalance = totalSales - totalExpenses;
  const maxBar = Math.max(totalSales, totalExpenses, 1);
  const salesBarPct = Math.round((totalSales / maxBar) * 100);
  const expenseBarPct = Math.round((totalExpenses / maxBar) * 100);

  const recentSales = [...salesOrders]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const activeDispatches = dispatches.filter((d) => d.status !== 'Received').length;
  const activeRoutes = wayPlans.filter((w) => w.status !== 'Completed').length;

  // Group expenses by category for mini breakdown
  const categoryTotals = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  const sortedCategories = Object.entries(categoryTotals).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="space-y-6">
      {/* Mobile Quick Action Row */}
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <button
          type="button"
          onClick={onOpenNewExpense}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
        >
          <Plus className="h-4 w-4 text-slate-500" />
          <span>Log Expense</span>
        </button>
        <button
          type="button"
          onClick={onOpenNewSO}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          <span>New SO</span>
        </button>
      </div>

      {/* Primary KPI Strip */}
      <section
        aria-label="Key performance indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-brand-600/40"
        >
          <p className="text-xs font-medium text-slate-500">Inventory Value</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatCompactMMK(inventoryValue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {formatMMK(inventoryValue)} · {products.length} SKUs
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-amber-500/50"
        >
          <p className="text-xs font-medium text-slate-500">Low Stock Alerts</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              lowStockProducts.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {lowStockProducts.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {outOfStockCount > 0
              ? `${outOfStockCount} out of stock · review now`
              : lowStockProducts.length > 0
              ? 'Items at or below reorder level'
              : 'All stock levels healthy'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('procurement')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-brand-600/40"
        >
          <p className="text-xs font-medium text-slate-500">Open POs & SOs</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {openPos.length} PO · {openSos.length} SO
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Unpaid SO: {formatCompactMMK(unpaidAmount)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('expenses')}
          className="group rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-brand-600/40"
        >
          <p className="text-xs font-medium text-slate-500">Sales vs. Expenses</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              netBalance >= 0 ? 'text-brand-900' : 'text-red-700'
            }`}
          >
            {formatCompactMMK(netBalance)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Net margin · {formatCompactMMK(totalSales)} in
          </p>
        </button>
      </section>

      {/* Main Analytics + Watchlist Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Sales vs Expenses Comparison */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Revenue vs. Operating Expenses
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Cumulative recorded totals in MMK · {activeDispatches} active
                dispatches · {activeRoutes} open routes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900 whitespace-nowrap"
            >
              <span>View Expenses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-slate-700">
                  Total Sales Orders
                </span>
                <span className="font-mono text-sm font-semibold text-brand-900 tabular-nums">
                  {formatMMK(totalSales)}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${salesBarPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-slate-700">
                  Total Expenses
                </span>
                <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
                  {formatMMK(totalExpenses)}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-slate-500 transition-all duration-300"
                  style={{ width: `${expenseBarPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Expense Category Breakdown */}
          {sortedCategories.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="mb-3 text-xs font-semibold text-slate-500">
                Expense Breakdown by Category
              </p>
              <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {sortedCategories.slice(0, 4).map(([cat, amt]) => {
                  const pct =
                    totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0;
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-3 py-1 text-sm"
                    >
                      <span className="truncate text-slate-700">{cat}</span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatCompactMMK(amt)} · {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Low Stock Watchlist */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Low-Stock Watchlist
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Products at or below reorder threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900 whitespace-nowrap"
            >
              <span>All Stock</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                All products are stocked above reorder level.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStockProducts.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-mono">{item.sku}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.branch}</span>
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 tabular-nums">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {item.stock === 0 ? 'Out of stock' : `${item.stock} left`}{' '}
                        / min {item.reorderLevel}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickRestock(item)}
                    className="inline-flex min-h-[38px] shrink-0 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-600 hover:text-brand-700 whitespace-nowrap"
                  >
                    Create PO
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Sales Orders Feed */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Sales Orders
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest customer and sub-dealer orders
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900 whitespace-nowrap"
          >
            <span>Open Sales & CRM</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentSales.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-slate-600">No sales orders recorded yet.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-6 py-3">Order</th>
                    <th className="px-4 py-3">Customer / Territory</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-6 py-3">Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.map((so) => (
                    <tr
                      key={so.id}
                      onClick={() => onNavigate('sales')}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-6 py-3.5">
                        <p className="font-mono text-xs font-semibold text-brand-900">
                          {so.soNumber}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatShortDate(so.date)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {so.customerName}
                        </p>
                        <p className="text-xs text-slate-500">{so.territory}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-slate-800">{so.productName}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {so.sku} · Qty {so.quantity}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMMK(so.quantity * so.unitPrice)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusText
                          label={so.paymentStatus}
                          tone={so.paymentStatus === 'Paid' ? 'success' : 'warning'}
                        />
                      </td>
                      <td className="px-6 py-3.5">
                        <StatusText
                          label={so.deliveryStatus}
                          tone={
                            so.deliveryStatus === 'Delivered'
                              ? 'success'
                              : so.deliveryStatus === 'In Transit'
                              ? 'info'
                              : 'neutral'
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {recentSales.map((so) => (
                <li
                  key={so.id}
                  onClick={() => onNavigate('sales')}
                  className="cursor-pointer px-4 py-3.5 active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {so.customerName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{so.soNumber}</span> ·{' '}
                        {so.territory} · {formatShortDate(so.date)}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCompactMMK(so.quantity * so.unitPrice)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-slate-600">
                      {so.productName} × {so.quantity}
                    </span>
                    <StatusText
                      label={so.paymentStatus}
                      tone={so.paymentStatus === 'Paid' ? 'success' : 'warning'}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
