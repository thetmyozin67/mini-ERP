import { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import {
  BRANCH_OPTIONS,
  BranchDispatch,
  DispatchItem,
  DispatchStatus,
  Product,
} from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatShortDate, getTodayISO } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface DispatchViewProps {
  dispatches: BranchDispatch[];
  products: Product[];
  onCreateDispatch: (payload: {
    sourceBranch: string;
    destinationBranch: string;
    date: string;
    items: DispatchItem[];
    notes?: string;
  }) => void;
  onUpdateDispatch: (dispatch: BranchDispatch) => void;
  onDeleteDispatch: (id: string) => void;
  onBulkDeleteDispatches: (ids: string[]) => void;
  onUpdateStatus: (dispatchId: string, status: DispatchStatus) => void;
  onReceiveDispatch: (dispatchId: string, receivedItems: DispatchItem[]) => void;
}

export function DispatchView({
  dispatches,
  products,
  onCreateDispatch,
  onUpdateDispatch,
  onDeleteDispatch,
  onBulkDeleteDispatches,
  onUpdateStatus,
  onReceiveDispatch,
}: DispatchViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | DispatchStatus>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BranchDispatch | null>(null);

  const [receiveTarget, setReceiveTarget] = useState<BranchDispatch | null>(null);
  const [receiveDraft, setReceiveDraft] = useState<Record<number, string>>({});
  const [receiveError, setReceiveError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDispatch, setEditingDispatch] = useState<BranchDispatch | null>(null);

  const [sourceBranch, setSourceBranch] = useState<string>(BRANCH_OPTIONS[0]);
  const [destinationBranch, setDestinationBranch] = useState<string>(BRANCH_OPTIONS[1]);
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<{ sku: string; quantity: string }[]>([
    { sku: products[0]?.sku || '', quantity: '5' },
  ]);
  const [error, setError] = useState('');

  const openModal = () => {
    setEditingDispatch(null);
    setSourceBranch(BRANCH_OPTIONS[0]);
    setDestinationBranch(BRANCH_OPTIONS[1]);
    setDate(getTodayISO());
    setNotes('');
    setDraftItems([{ sku: products[0]?.sku || '', quantity: '5' }]);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (dsp: BranchDispatch) => {
    setEditingDispatch(dsp);
    setSourceBranch(dsp.sourceBranch);
    setDestinationBranch(dsp.destinationBranch);
    setDate(dsp.date);
    setNotes(dsp.notes || '');
    setDraftItems(
      dsp.items.map((i) => ({ sku: i.sku, quantity: String(i.quantity) }))
    );
    setError('');
    setModalOpen(true);
  };

  const openReceiveModal = (dsp: BranchDispatch) => {
    const initial: Record<number, string> = {};
    dsp.items.forEach((item, idx) => {
      initial[idx] = String(item.receivedQuantity ?? item.quantity);
    });
    setReceiveTarget(dsp);
    setReceiveDraft(initial);
    setReceiveError('');
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const updatedItems: DispatchItem[] = [];
    for (let idx = 0; idx < receiveTarget.items.length; idx++) {
      const item = receiveTarget.items[idx];
      const qty = Number(receiveDraft[idx] ?? item.quantity);
      if (!Number.isFinite(qty) || qty < 0) {
        setReceiveError('Received quantities must be 0 or greater.');
        return;
      }
      updatedItems.push({
        ...item,
        receivedQuantity: Math.round(qty),
      });
    }
    onReceiveDispatch(receiveTarget.id, updatedItems);
    setReceiveTarget(null);
  };

  const addItemRow = () => {
    setDraftItems((prev) => [
      ...prev,
      { sku: products[0]?.sku || '', quantity: '1' },
    ]);
  };

  const removeItemRow = (index: number) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceBranch === destinationBranch) {
      setError('Source and destination branches must be different.');
      return;
    }
    const items: DispatchItem[] = [];
    for (const row of draftItems) {
      const qty = Number(row.quantity);
      const prod = products.find((p) => p.sku === row.sku);
      if (!prod) {
        setError('Please select a valid product SKU for each line.');
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        setError('Quantity must be greater than zero.');
        return;
      }
      if (qty > prod.stock) {
        setError(
          `Insufficient stock for ${prod.sku} (${prod.stock} available).`
        );
        return;
      }
      items.push({
        sku: prod.sku,
        productName: prod.name,
        quantity: Math.round(qty),
      });
    }
    if (items.length === 0) {
      setError('Add at least one product item.');
      return;
    }

    if (editingDispatch) {
      onUpdateDispatch({
        ...editingDispatch,
        sourceBranch,
        destinationBranch,
        date,
        items,
        notes: notes.trim() || undefined,
      });
    } else {
      onCreateDispatch({
        sourceBranch,
        destinationBranch,
        date,
        items,
        notes: notes.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return dispatches;
    return dispatches.filter((d) => d.status === statusFilter);
  }, [dispatches, statusFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filtered.some((d) => d.id === id)),
    [selectedIds, filtered]
  );
  const allSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : filtered.map((d) => d.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    exportRowsToExcel(
      'Branch_Dispatch',
      filtered.map((d) => ({
        'Dispatch No': d.dispatchNumber,
        Date: d.date,
        'Source Branch': d.sourceBranch,
        'Destination Branch': d.destinationBranch,
        Items: d.items
          .map((i) => {
            const recv =
              i.receivedQuantity !== undefined &&
              i.receivedQuantity !== i.quantity
                ? ` (recv ${i.receivedQuantity})`
                : '';
            return `${i.sku} (${i.productName}) x${i.quantity}${recv}`;
          })
          .join('; '),
        'Total Qty': d.items.reduce((sum, i) => sum + i.quantity, 0),
        'Received Qty':
          d.status === 'Received'
            ? d.items.reduce(
                (sum, i) => sum + (i.receivedQuantity ?? i.quantity),
                0
              )
            : '',
        Status: d.status,
        'Dispatched Date': d.dispatchedDate || '',
        'Received Date': d.receivedDate || '',
        Notes: d.notes || '',
      })),
      'TradeLedger-Branch-Dispatch'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div
          className="inline-flex rounded-lg bg-slate-200/70 p-1 self-start"
          role="group"
          aria-label="Filter dispatch status"
        >
          {(['All', 'Pending', 'Dispatched', 'Received'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openModal}
          disabled={products.length === 0}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Dispatch</span>
        </button>
      </div>

      <BulkActionBar
        totalCount={filtered.length}
        selectedCount={validSelectedIds.length}
        allSelected={allSelected}
        onToggleSelectAll={toggleSelectAll}
        onDeleteSelected={() => setBulkDeleteConfirm(true)}
        onExportExcel={handleExportSheet}
        itemLabel="dispatches"
      />

      {/* Dispatch Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          {products.length === 0
            ? 'Add at least one product in Inventory before creating branch dispatches.'
            : 'No dispatch transfers in this status.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((dsp) => {
            const isSelected = validSelectedIds.includes(dsp.id);
            return (
              <article
                key={dsp.id}
                className={`flex flex-col rounded-xl border bg-white p-5 transition-colors ${
                  isSelected ? 'border-brand-600 bg-brand-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(dsp.id)}
                      aria-label={`Select ${dsp.dispatchNumber}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-brand-900">
                        {dsp.dispatchNumber} · {formatShortDate(dsp.date)}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {dsp.destinationBranch}
                      </h3>
                      <p className="text-xs text-slate-500">
                        From {dsp.sourceBranch}
                      </p>
                    </div>
                  </div>
                  <StatusText
                    label={dsp.status}
                    tone={
                      dsp.status === 'Received'
                        ? 'success'
                        : dsp.status === 'Dispatched'
                        ? 'info'
                        : 'neutral'
                    }
                  />
                </div>

                <ul className="flex-1 divide-y divide-slate-100 py-2">
                  {dsp.items.map((item, idx) => (
                    <li
                      key={`${dsp.id}-${item.sku}-${idx}`}
                      className="flex items-center justify-between gap-2 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">
                          {item.productName}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {item.sku}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-sm font-semibold text-slate-900">
                          × {item.quantity}
                        </span>
                        {dsp.status === 'Received' &&
                          item.receivedQuantity !== undefined &&
                          item.receivedQuantity !== item.quantity && (
                            <p className="text-[11px] font-medium text-amber-700">
                              Recv: {item.receivedQuantity}
                            </p>
                          )}
                      </div>
                    </li>
                  ))}
                </ul>

                {dsp.notes && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {dsp.notes}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(dsp)}
                      aria-label={`Edit ${dsp.dispatchNumber}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(dsp)}
                      aria-label={`Delete ${dsp.dispatchNumber}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {dsp.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(dsp.id, 'Dispatched')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 whitespace-nowrap"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>Mark Dispatched</span>
                      </button>
                    )}
                    {dsp.status === 'Dispatched' && (
                      <button
                        type="button"
                        onClick={() => openReceiveModal(dsp)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Received</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dispatch Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingDispatch
            ? `Edit ${editingDispatch.dispatchNumber}`
            : 'New Branch Dispatch'
        }
        subtitle="Transfer stock from a source warehouse to another branch."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Source Branch
              </label>
              <select
                value={sourceBranch}
                onChange={(e) => setSourceBranch(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Destination Branch
              </label>
              <select
                value={destinationBranch}
                onChange={(e) => setDestinationBranch(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Dispatch Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Transfer Items *
              </label>
              <button
                type="button"
                onClick={addItemRow}
                className="text-xs font-semibold text-brand-700 hover:text-brand-900"
              >
                + Add Item
              </button>
            </div>

            {draftItems.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={row.sku}
                  onChange={(e) =>
                    setDraftItems((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, sku: e.target.value } : item
                      )
                    )
                  }
                  className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.sku}>
                      {p.sku} — {p.name} ({p.stock})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={row.quantity}
                  onChange={(e) =>
                    setDraftItems((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, quantity: e.target.value } : item
                      )
                    )
                  }
                  aria-label="Quantity"
                  className="min-h-[42px] w-20 rounded-lg border border-slate-300 px-2.5 font-mono text-sm tabular-nums text-slate-900"
                />
                {draftItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItemRow(idx)}
                    aria-label="Remove line"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Driver / Truck Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional vehicle plate, pallet count, or receiver contact..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {editingDispatch ? 'Save Changes' : 'Create Dispatch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive Dispatch Modal */}
      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={
          receiveTarget
            ? `Receive ${receiveTarget.dispatchNumber}`
            : 'Receive Branch Dispatch'
        }
        subtitle="Adjust received quantity per item if actual arrival differs."
        maxWidthClass="max-w-lg"
      >
        {receiveTarget && (
          <form onSubmit={handleConfirmReceive} className="space-y-4">
            {receiveError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {receiveError}
              </p>
            )}
            <p className="text-xs text-slate-500">
              {receiveTarget.sourceBranch} →{' '}
              <span className="font-semibold text-slate-800">
                {receiveTarget.destinationBranch}
              </span>
            </p>

            <ul className="divide-y divide-slate-100 border-y border-slate-200">
              {receiveTarget.items.map((item, idx) => (
                <li
                  key={`${item.sku}-${idx}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {item.productName}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {item.sku} · Dispatched: {item.quantity}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <label className="sr-only">
                      Received quantity for {item.sku}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={receiveDraft[idx] ?? String(item.quantity)}
                      onChange={(e) =>
                        setReceiveDraft((prev) => ({
                          ...prev,
                          [idx]: e.target.value,
                        }))
                      }
                      className="min-h-[42px] w-24 rounded-lg border border-slate-300 px-3 text-right font-mono text-sm font-semibold tabular-nums text-slate-900"
                    />
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setReceiveTarget(null)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Confirm Receive</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteDispatch(deleteTarget.id);
        }}
        title="Delete Dispatch?"
        description={
          deleteTarget
            ? `Delete transfer ${deleteTarget.dispatchNumber} to ${deleteTarget.destinationBranch}?`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeleteDispatches(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected Dispatch(es)?`}
        description="The selected branch dispatch records will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
