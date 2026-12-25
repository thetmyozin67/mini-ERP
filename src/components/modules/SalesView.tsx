import { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Search, Trash2, Truck } from 'lucide-react';
import {
  DeliveryStatus,
  SalesOrder,
  TERRITORY_OPTIONS,
} from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatCompactMMK, formatMMK, formatShortDate } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface SalesViewProps {
  salesOrders: SalesOrder[];
  onOpenNewSO: (prefillCustomer?: {
    name: string;
    phone?: string;
    territory: string;
  }) => void;
  onEditSO: (so: SalesOrder) => void;
  onDeleteSO: (id: string) => void;
  onBulkDeleteSOs: (ids: string[]) => void;
  onMarkPaid: (soId: string) => void;
  onUpdateDeliveryStatus: (soId: string, status: DeliveryStatus) => void;
}

export function SalesView({
  salesOrders,
  onOpenNewSO,
  onEditSO,
  onDeleteSO,
  onBulkDeleteSOs,
  onMarkPaid,
  onUpdateDeliveryStatus,
}: SalesViewProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'customers'>('orders');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'All' | 'Unpaid' | 'Paid'>('All');
  const [territoryFilter, setTerritoryFilter] = useState('All');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SalesOrder | null>(null);

  const totalRevenue = useMemo(
    () => salesOrders.reduce((sum, s) => sum + s.quantity * s.unitPrice, 0),
    [salesOrders]
  );
  const unpaidTotal = useMemo(
    () =>
      salesOrders
        .filter((s) => s.paymentStatus === 'Unpaid')
        .reduce((sum, s) => sum + s.quantity * s.unitPrice, 0),
    [salesOrders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salesOrders.filter((so) => {
      if (paymentFilter !== 'All' && so.paymentStatus !== paymentFilter) {
        return false;
      }
      if (territoryFilter !== 'All' && so.territory !== territoryFilter) {
        return false;
      }
      if (
        q &&
        !so.soNumber.toLowerCase().includes(q) &&
        !so.customerName.toLowerCase().includes(q) &&
        !so.sku.toLowerCase().includes(q) &&
        !so.productName.toLowerCase().includes(q) &&
        !so.territory.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [salesOrders, search, paymentFilter, territoryFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filteredOrders.some((so) => so.id === id)),
    [selectedIds, filteredOrders]
  );
  const allSelected =
    filteredOrders.length > 0 &&
    validSelectedIds.length === filteredOrders.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : filteredOrders.map((s) => s.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    exportRowsToExcel(
      'Sales_Orders',
      filteredOrders.map((so) => ({
        'SO Number': so.soNumber,
        Date: so.date,
        Customer: so.customerName,
        Phone: so.customerPhone || '',
        Territory: so.territory,
        SKU: so.sku,
        'Product Name': so.productName,
        Quantity: so.quantity,
        'Unit Price (MMK)': so.unitPrice,
        'Total (MMK)': so.quantity * so.unitPrice,
        'Payment Status': so.paymentStatus,
        'Paid Date': so.paidDate || '',
        'Delivery Status': so.deliveryStatus,
        Notes: so.notes || '',
      })),
      'TradeLedger-Sales-Orders'
    );
  };

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        phone?: string;
        territory: string;
        orderCount: number;
        totalSpent: number;
        unpaidBalance: number;
        lastOrderDate: string;
      }
    >();
    for (const so of salesOrders) {
      const existing = map.get(so.customerName);
      const orderVal = so.quantity * so.unitPrice;
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += orderVal;
        if (so.paymentStatus === 'Unpaid') existing.unpaidBalance += orderVal;
        if (so.date > existing.lastOrderDate) existing.lastOrderDate = so.date;
        if (!existing.phone && so.customerPhone) existing.phone = so.customerPhone;
      } else {
        map.set(so.customerName, {
          name: so.customerName,
          phone: so.customerPhone,
          territory: so.territory,
          orderCount: 1,
          totalSpent: orderVal,
          unpaidBalance: so.paymentStatus === 'Unpaid' ? orderVal : 0,
          lastOrderDate: so.date,
        });
      }
    }
    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.territory.toLowerCase().includes(q)
      )
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [salesOrders, search]);

  const nextDeliveryStatus = (current: DeliveryStatus): DeliveryStatus | null => {
    if (current === 'Pending') return 'In Transit';
    if (current === 'In Transit') return 'Delivered';
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-600">
            Total Sales{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatMMK(totalRevenue)}
            </span>{' '}
            · Unpaid{' '}
            <span className="font-mono font-semibold text-amber-700 tabular-nums">
              {formatMMK(unpaidTotal)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg bg-slate-200/70 p-1"
            role="group"
            aria-label="Sales section tabs"
          >
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sales Orders ({salesOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('customers')}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'customers'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customers ({customers.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenNewSO()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New SO</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'orders'
                  ? 'Search SO number, customer, SKU, or territory...'
                  : 'Search customer or territory...'
              }
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {activeTab === 'orders' && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg bg-slate-100 p-1"
                role="group"
                aria-label="Filter payment status"
              >
                {(['All', 'Unpaid', 'Paid'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPaymentFilter(tab)}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      paymentFilter === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <select
                value={territoryFilter}
                onChange={(e) => setTerritoryFilter(e.target.value)}
                aria-label="Filter by territory"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
              >
                <option value="All">All Territories</option>
                {TERRITORY_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {activeTab === 'orders' ? (
        <>
          <BulkActionBar
            totalCount={filteredOrders.length}
            selectedCount={validSelectedIds.length}
            allSelected={allSelected}
            onToggleSelectAll={toggleSelectAll}
            onDeleteSelected={() => setBulkDeleteConfirm(true)}
            onExportExcel={handleExportSheet}
            itemLabel="orders"
          />

          <section className="rounded-xl border border-slate-200 bg-white">
            {filteredOrders.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                No sales orders match your filters.
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={toggleSelectAll}
                            aria-label="Select all sales orders"
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                        </th>
                        <th className="px-3 py-3">SO / Date</th>
                        <th className="px-3 py-3">Customer / Territory</th>
                        <th className="px-3 py-3">Item</th>
                        <th className="px-3 py-3 text-right">Total</th>
                        <th className="px-3 py-3">Payment</th>
                        <th className="px-3 py-3">Delivery</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.map((so) => {
                        const nextDel = nextDeliveryStatus(so.deliveryStatus);
                        const isSelected = validSelectedIds.includes(so.id);
                        return (
                          <tr
                            key={so.id}
                            className={`transition-colors ${
                              isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-4 py-3.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleRow(so.id)}
                                aria-label={`Select ${so.soNumber}`}
                                className="h-4 w-4 rounded border-slate-300 text-brand-600"
                              />
                            </td>
                            <td className="px-3 py-3.5">
                              <p className="font-mono text-xs font-semibold text-brand-900">
                                {so.soNumber}
                              </p>
                              <p className="text-xs text-slate-500">
                                {formatShortDate(so.date)}
                              </p>
                            </td>
                            <td className="px-3 py-3.5">
                              <p className="font-medium text-slate-900">
                                {so.customerName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {so.territory}
                                {so.customerPhone ? ` · ${so.customerPhone}` : ''}
                              </p>
                            </td>
                            <td className="px-3 py-3.5">
                              <p className="text-slate-800">{so.productName}</p>
                              <p className="font-mono text-xs text-slate-500 tabular-nums">
                                {so.sku} · {so.quantity} × {formatMMK(so.unitPrice)}
                              </p>
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatMMK(so.quantity * so.unitPrice)}
                            </td>
                            <td className="px-3 py-3.5">
                              <StatusText
                                label={so.paymentStatus}
                                tone={
                                  so.paymentStatus === 'Paid' ? 'success' : 'warning'
                                }
                              />
                            </td>
                            <td className="px-3 py-3.5">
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
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                {so.paymentStatus === 'Unpaid' && (
                                  <button
                                    type="button"
                                    onClick={() => onMarkPaid(so.id)}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Paid</span>
                                  </button>
                                )}
                                {nextDel && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDeliveryStatus(so.id, nextDel)
                                    }
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-brand-600 hover:text-brand-700 whitespace-nowrap"
                                  >
                                    <Truck className="h-3.5 w-3.5" />
                                    <span>{nextDel}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onEditSO(so)}
                                  aria-label={`Edit ${so.soNumber}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(so)}
                                  aria-label={`Delete ${so.soNumber}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {filteredOrders.map((so) => {
                    const nextDel = nextDeliveryStatus(so.deliveryStatus);
                    const isSelected = validSelectedIds.includes(so.id);
                    return (
                      <li
                        key={so.id}
                        className={`space-y-2.5 p-4 ${
                          isSelected ? 'bg-brand-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(so.id)}
                              aria-label={`Select ${so.soNumber}`}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold text-brand-900">
                                {so.soNumber} · {formatShortDate(so.date)}
                              </p>
                              <p className="mt-0.5 font-semibold text-slate-900">
                                {so.customerName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {so.territory}
                              </p>
                            </div>
                          </div>
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCompactMMK(so.quantity * so.unitPrice)}
                          </p>
                        </div>

                        <p className="text-xs text-slate-700">
                          {so.productName} × {so.quantity}
                        </p>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-4">
                            <StatusText
                              label={so.paymentStatus}
                              tone={
                                so.paymentStatus === 'Paid' ? 'success' : 'warning'
                              }
                            />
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
                          </div>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditSO(so)}
                              aria-label="Edit order"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(so)}
                              aria-label="Delete order"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {(so.paymentStatus === 'Unpaid' || nextDel) && (
                          <div className="flex items-center gap-2 pt-1">
                            {so.paymentStatus === 'Unpaid' && (
                              <button
                                type="button"
                                onClick={() => onMarkPaid(so.id)}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            {nextDel && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateDeliveryStatus(so.id, nextDel)
                                }
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                              >
                                <Truck className="h-3.5 w-3.5" />
                                <span>Set {nextDel}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      ) : (
        /* CRM Customers Tab */
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {customers.length === 0 ? (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
              No customers yet. Create a Sales Order to add customers automatically.
            </div>
          ) : (
            customers.map((c) => (
              <article
                key={c.name}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-slate-900">
                      {c.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.territory}
                      {c.phone ? ` · ${c.phone}` : ''}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Total Spent</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCompactMMK(c.totalSpent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Unpaid Balance</p>
                    <p
                      className={`mt-0.5 font-mono font-semibold tabular-nums ${
                        c.unpaidBalance > 0
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatCompactMMK(c.unpaidBalance)}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    {c.orderCount} {c.orderCount === 1 ? 'order' : 'orders'} · Last{' '}
                    {formatShortDate(c.lastOrderDate)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenNewSO({
                        name: c.name,
                        phone: c.phone,
                        territory: c.territory,
                      })
                    }
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-brand-700 hover:border-brand-600 whitespace-nowrap"
                  >
                    + New SO
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteSO(deleteTarget.id);
        }}
        title="Delete Sales Order?"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.soNumber} for ${deleteTarget.customerName}?`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeleteSOs(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected Sales Order(s)?`}
        description="The selected sales orders will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
