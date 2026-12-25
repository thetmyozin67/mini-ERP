import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  Expense,
  PAYMENT_METHODS,
} from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatCompactMMK, formatMMK, formatShortDate } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog } from '../ui/Modal';

interface ExpensesViewProps {
  expenses: Expense[];
  onOpenNewExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onBulkDeleteExpenses: (ids: string[]) => void;
}

export function ExpensesView({
  expenses,
  onOpenNewExpense,
  onEditExpense,
  onDeleteExpense,
  onBulkDeleteExpenses,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'All' && e.category !== categoryFilter) {
          return false;
        }
        if (paymentFilter !== 'All' && e.paymentMethod !== paymentFilter) {
          return false;
        }
        if (
          q &&
          !e.notes.toLowerCase().includes(q) &&
          !e.category.toLowerCase().includes(q) &&
          !e.paymentMethod.toLowerCase().includes(q) &&
          !(e.reference || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, search, categoryFilter, paymentFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filtered.some((e) => e.id === id)),
    [selectedIds, filtered]
  );
  const allSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : filtered.map((e) => e.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    exportRowsToExcel(
      'Expenses',
      filtered.map((exp) => ({
        Date: exp.date,
        Category: exp.category,
        'Amount (MMK)': exp.amount,
        'Payment Method': exp.paymentMethod,
        Reference: exp.reference || '',
        Notes: exp.notes,
      })),
      'TradeLedger-Expenses'
    );
  };

  const totalAll = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );
  const totalFiltered = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      map[e.category] = (map[e.category] || 0) + e.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const topMethod = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      map[e.paymentMethod] = (map[e.paymentMethod] || 0) + e.amount;
    }
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
    return sorted[0] || null;
  }, [expenses]);

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Expenses</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCompactMMK(totalAll)}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {formatMMK(totalAll)} · {expenses.length} entries
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Top Category</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {byCategory[0]?.[0] || '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {byCategory[0] ? formatMMK(byCategory[0][1]) : 'No data'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Primary Payment Method
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {topMethod?.[0] || '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {topMethod ? formatMMK(topMethod[1]) : 'No data'}
          </p>
        </div>
      </div>

      {/* Category Breakdown */}
      {byCategory.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Spending by Category
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {byCategory.map(([cat, amt]) => {
              const pct = totalAll > 0 ? Math.round((amt / totalAll) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700">
                      {cat}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatCompactMMK(amt)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Toolbar & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, category, reference, or payment method..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <option value="All">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Filter by payment method"
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <option value="All">All Payment Methods</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenNewExpense}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Log Expense</span>
            </button>
          </div>
        </div>
      </div>

      <BulkActionBar
        totalCount={filtered.length}
        selectedCount={validSelectedIds.length}
        allSelected={allSelected}
        onToggleSelectAll={toggleSelectAll}
        onDeleteSelected={() => setBulkDeleteConfirm(true)}
        onExportExcel={handleExportSheet}
        itemLabel="expenses"
      />

      {/* Expense Ledger */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 text-xs text-slate-500">
          <span>
            Showing {filtered.length} of {expenses.length} records
          </span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            Filtered Total: {formatMMK(totalFiltered)}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No expenses match your filters.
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
                        aria-label="Select all expenses"
                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                      />
                    </th>
                    <th className="px-3 py-3">Date</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Notes / Reference</th>
                    <th className="px-3 py-3">Payment Method</th>
                    <th className="px-3 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((exp) => {
                    const isSelected = validSelectedIds.includes(exp.id);
                    return (
                      <tr
                        key={exp.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(exp.id)}
                            aria-label={`Select expense ${exp.notes}`}
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                        </td>
                        <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {formatShortDate(exp.date)}
                        </td>
                        <td className="px-3 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                          {exp.category}
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="text-slate-800">{exp.notes}</p>
                          {exp.reference && (
                            <p className="font-mono text-xs text-slate-500">
                              Ref: {exp.reference}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-slate-700 whitespace-nowrap">
                          {exp.paymentMethod}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMMK(exp.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditExpense(exp)}
                              aria-label={`Edit expense ${exp.notes}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(exp)}
                              aria-label={`Delete expense ${exp.notes}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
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

            <ul className="divide-y divide-slate-100 md:hidden">
              {filtered.map((exp) => {
                const isSelected = validSelectedIds.includes(exp.id);
                return (
                  <li
                    key={exp.id}
                    className={`flex items-start justify-between gap-3 p-4 ${
                      isSelected ? 'bg-brand-50/40' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(exp.id)}
                        aria-label={`Select expense ${exp.notes}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {exp.category}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-700">{exp.notes}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatShortDate(exp.date)} · {exp.paymentMethod}
                          {exp.reference ? ` · ${exp.reference}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMMK(exp.amount)}
                      </span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          aria-label="Edit expense"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exp)}
                          aria-label="Delete expense"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteExpense(deleteTarget.id);
        }}
        title="Delete Expense Entry?"
        description={
          deleteTarget
            ? `Remove this ${deleteTarget.category} expense of ${formatMMK(deleteTarget.amount)}?`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeleteExpenses(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected Expense(s)?`}
        description="The selected expense entries will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
