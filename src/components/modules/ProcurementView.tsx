import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Search, Trash2, XCircle } from 'lucide-react';
import { Product, PurchaseOrder } from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatMMK, formatShortDate, getTodayISO } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface ProcurementViewProps {
  purchaseOrders: PurchaseOrder[];
  products: Product[];
  prefillSku?: string | null;
  onClearPrefill?: () => void;
  onCreatePO: (po: {
    supplierName: string;
    poDate: string;
    sku: string;
    quantity: number;
    unitCost: number;
    notes?: string;
  }) => void;
  onUpdatePO: (po: PurchaseOrder) => void;
  onDeletePO: (id: string) => void;
  onBulkDeletePOs: (ids: string[]) => void;
  onQcPassAndReceive: (
    poId: string,
    receivedQuantity: number,
    unitCost?: number,
    notes?: string
  ) => void;
  onQcFail: (poId: string) => void;
}

export function ProcurementView({
  purchaseOrders,
  products,
  prefillSku,
  onClearPrefill,
  onCreatePO,
  onUpdatePO,
  onDeletePO,
  onBulkDeletePOs,
  onQcPassAndReceive,
  onQcFail,
}: ProcurementViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Ordered' | 'Received'>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);

  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null);
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveUnitCost, setReceiveUnitCost] = useState('');
  const [receiveNotes, setReceiveNotes] = useState('');
  const [receiveError, setReceiveError] = useState('');

  const [supplierName, setSupplierName] = useState('');
  const [poDate, setPoDate] = useState(getTodayISO());
  const [sku, setSku] = useState(products[0]?.sku || '');
  const [quantity, setQuantity] = useState('10');
  const [unitCost, setUnitCost] = useState(
    products[0] ? String(products[0].costPrice) : ''
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (prefillSku) {
      const target = products.find((p) => p.sku === prefillSku);
      if (target) {
        setEditingPo(null);
        setSku(target.sku);
        setUnitCost(String(target.costPrice));
        setQuantity(String(Math.max(10, target.reorderLevel * 2 - target.stock)));
        setSupplierName('');
        setPoDate(getTodayISO());
        setNotes(`Replenishment for low stock (${target.stock} remaining).`);
        setError('');
        setModalOpen(true);
      }
      onClearPrefill?.();
    }
  }, [prefillSku, products, onClearPrefill]);

  const openModal = () => {
    const first = products[0];
    setEditingPo(null);
    setSupplierName('');
    setPoDate(getTodayISO());
    setSku(first?.sku || '');
    setUnitCost(first ? String(first.costPrice) : '');
    setQuantity('10');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (po: PurchaseOrder) => {
    setEditingPo(po);
    setSupplierName(po.supplierName);
    setPoDate(po.poDate);
    setSku(po.sku);
    setQuantity(String(po.quantity));
    setUnitCost(String(po.unitCost));
    setNotes(po.notes || '');
    setError('');
    setModalOpen(true);
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    setReceiveTarget(po);
    setReceiveQty(String(po.quantity));
    setReceiveUnitCost(String(po.unitCost));
    setReceiveNotes(po.notes || '');
    setReceiveError('');
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const qty = Number(receiveQty);
    const cost = Number(receiveUnitCost);
    if (!Number.isFinite(qty) || qty < 0) {
      setReceiveError('Received quantity must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setReceiveError('Unit cost must be a valid non-negative number.');
      return;
    }
    onQcPassAndReceive(
      receiveTarget.id,
      Math.round(qty),
      Math.round(cost),
      receiveNotes.trim() || undefined
    );
    setReceiveTarget(null);
  };

  const handleSkuChange = (nextSku: string) => {
    setSku(nextSku);
    const prod = products.find((p) => p.sku === nextSku);
    if (prod) setUnitCost(String(prod.costPrice));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const cost = Number(unitCost);
    if (!supplierName.trim()) {
      setError('Supplier name is required.');
      return;
    }
    if (!sku) {
      setError('Select a product SKU.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setError('Unit cost must be a valid number.');
      return;
    }

    if (editingPo) {
      const prod = products.find((p) => p.sku === sku);
      onUpdatePO({
        ...editingPo,
        supplierName: supplierName.trim(),
        poDate,
        sku,
        productName: prod?.name || editingPo.productName,
        quantity: Math.round(qty),
        unitCost: Math.round(cost),
        notes: notes.trim() || undefined,
      });
    } else {
      onCreatePO({
        supplierName: supplierName.trim(),
        poDate,
        sku,
        quantity: Math.round(qty),
        unitCost: Math.round(cost),
        notes: notes.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'All' && po.status !== statusFilter) return false;
      if (
        q &&
        !po.poNumber.toLowerCase().includes(q) &&
        !po.supplierName.toLowerCase().includes(q) &&
        !po.sku.toLowerCase().includes(q) &&
        !po.productName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [purchaseOrders, search, statusFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filtered.some((po) => po.id === id)),
    [selectedIds, filtered]
  );
  const allSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : filtered.map((p) => p.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    exportRowsToExcel(
      'Procurement_PO',
      filtered.map((po) => ({
        'PO Number': po.poNumber,
        Date: po.poDate,
        Supplier: po.supplierName,
        SKU: po.sku,
        'Product Name': po.productName,
        Quantity: po.quantity,
        'Received Qty':
          po.receivedQuantity ?? (po.status === 'Received' ? po.quantity : ''),
        'Unit Cost (MMK)': po.unitCost,
        'Total Cost (MMK)':
          (po.status === 'Received'
            ? po.receivedQuantity ?? po.quantity
            : po.quantity) * po.unitCost,
        Status: po.status,
        'QC Status': po.qcStatus,
        'Received Date': po.receivedDate || '',
        Notes: po.notes || '',
      })),
      'TradeLedger-Procurement-PO'
    );
  };

  const orderedCount = purchaseOrders.filter((p) => p.status === 'Ordered').length;
  const openValue = purchaseOrders
    .filter((p) => p.status === 'Ordered')
    .reduce((sum, p) => sum + p.quantity * p.unitCost, 0);

  const previewTotal = (Number(quantity) || 0) * (Number(unitCost) || 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-slate-600">
          {orderedCount} open POs awaiting QC · Value{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {formatMMK(openValue)}
          </span>
        </p>

        <button
          type="button"
          onClick={openModal}
          disabled={products.length === 0}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Purchase Order</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO number, supplier, SKU, or item..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div
            className="inline-flex rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Filter PO status"
          >
            {(['All', 'Ordered', 'Received'] as const).map((tab) => (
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
        </div>
      </div>

      <BulkActionBar
        totalCount={filtered.length}
        selectedCount={validSelectedIds.length}
        allSelected={allSelected}
        onToggleSelectAll={toggleSelectAll}
        onDeleteSelected={() => setBulkDeleteConfirm(true)}
        onExportExcel={handleExportSheet}
        itemLabel="POs"
      />

      {/* PO List */}
      <section className="rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            {products.length === 0
              ? 'Add at least one product in Inventory before creating Purchase Orders.'
              : 'No purchase orders found.'}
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
                        aria-label="Select all purchase orders"
                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                      />
                    </th>
                    <th className="px-3 py-3">PO / Date</th>
                    <th className="px-3 py-3">Supplier</th>
                    <th className="px-3 py-3">Item</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Unit Cost</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3">Status / QC</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((po) => {
                    const isSelected = validSelectedIds.includes(po.id);
                    return (
                      <tr
                        key={po.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(po.id)}
                            aria-label={`Select ${po.poNumber}`}
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-mono text-xs font-semibold text-brand-900">
                            {po.poNumber}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatShortDate(po.poDate)}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-medium text-slate-900">
                            {po.supplierName}
                          </p>
                          {po.notes && (
                            <p className="max-w-[200px] truncate text-xs text-slate-500">
                              {po.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="text-slate-800">{po.productName}</p>
                          <p className="font-mono text-xs text-slate-500">
                            {po.sku}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          <p className="font-semibold text-slate-900">
                            {po.quantity}
                          </p>
                          {po.status === 'Received' &&
                            po.receivedQuantity !== undefined &&
                            po.receivedQuantity !== po.quantity && (
                              <p className="text-[11px] font-medium text-amber-700 whitespace-nowrap">
                                Recv: {po.receivedQuantity}
                              </p>
                            )}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatMMK(po.unitCost)}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMMK(
                            (po.status === 'Received'
                              ? po.receivedQuantity ?? po.quantity
                              : po.quantity) * po.unitCost
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-col gap-1">
                            <StatusText
                              label={po.status}
                              tone={po.status === 'Received' ? 'success' : 'info'}
                            />
                            <span className="text-xs text-slate-500">
                              QC:{' '}
                              <span
                                className={`font-semibold ${
                                  po.qcStatus === 'Pass'
                                    ? 'text-emerald-700'
                                    : po.qcStatus === 'Fail'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {po.qcStatus}
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {po.status === 'Ordered' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openReceiveModal(po)}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Receive</span>
                                </button>
                                {po.qcStatus !== 'Fail' && (
                                  <button
                                    type="button"
                                    onClick={() => onQcFail(po.id)}
                                    title="Mark QC Failed"
                                    aria-label="Mark QC Failed"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <XCircle className="h-4 w-4" />
                                  </button>
                                )}
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(po)}
                              aria-label={`Edit ${po.poNumber}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(po)}
                              aria-label={`Delete ${po.poNumber}`}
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
              {filtered.map((po) => {
                const isSelected = validSelectedIds.includes(po.id);
                return (
                  <li
                    key={po.id}
                    className={`space-y-3 p-4 ${isSelected ? 'bg-brand-50/40' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(po.id)}
                          aria-label={`Select ${po.poNumber}`}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                        />
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-brand-900">
                            {po.poNumber} · {formatShortDate(po.poDate)}
                          </p>
                          <p className="mt-0.5 font-semibold text-slate-900">
                            {po.supplierName}
                          </p>
                        </div>
                      </div>
                      <StatusText
                        label={po.status}
                        tone={po.status === 'Received' ? 'success' : 'info'}
                      />
                    </div>

                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-slate-700">
                        {po.productName} × {po.quantity}
                        {po.status === 'Received' &&
                          po.receivedQuantity !== undefined &&
                          po.receivedQuantity !== po.quantity && (
                            <span className="ml-1.5 font-mono text-xs font-semibold text-amber-700">
                              (Recv: {po.receivedQuantity})
                            </span>
                          )}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatMMK(
                          (po.status === 'Received'
                            ? po.receivedQuantity ?? po.quantity
                            : po.quantity) * po.unitCost
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{po.sku}</span> · QC:{' '}
                        <span
                          className={`font-semibold ${
                            po.qcStatus === 'Pass'
                              ? 'text-emerald-700'
                              : po.qcStatus === 'Fail'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {po.qcStatus}
                        </span>
                      </p>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(po)}
                          aria-label="Edit PO"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(po)}
                          aria-label="Delete PO"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {po.status === 'Ordered' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openReceiveModal(po)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>QC Pass & Receive</span>
                        </button>
                        {po.qcStatus !== 'Fail' && (
                          <button
                            type="button"
                            onClick={() => onQcFail(po.id)}
                            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-red-700"
                          >
                            Fail QC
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

      {/* New / Edit PO Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPo ? `Edit ${editingPo.poNumber}` : 'New Purchase Order'}
        subtitle="Stock is automatically added once marked QC Pass & Receive."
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
                Supplier Name *
              </label>
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g. Shwe Luminance Imports"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                PO Date
              </label>
              <input
                type="date"
                required
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Item SKU *
            </label>
            <select
              value={sku}
              onChange={(e) => handleSkuChange(e.target.value)}
              disabled={editingPo?.status === 'Received'}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100"
            >
              {products.map((p) => (
                <option key={p.id} value={p.sku}>
                  {p.sku} — {p.name} (Stock: {p.stock})
                </option>
              ))}
              {editingPo && !products.some((p) => p.sku === editingPo.sku) && (
                <option value={editingPo.sku}>
                  {editingPo.sku} — {editingPo.productName}
                </option>
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Quantity *
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Unit Cost (MMK) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-y border-slate-200 py-3 text-sm">
            <span className="font-medium text-slate-600">Order Total</span>
            <span className="font-mono font-semibold text-brand-900 tabular-nums">
              {formatMMK(previewTotal)}
            </span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              QC Inspection Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional delivery or inspection instructions..."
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
              {editingPo ? 'Save Changes' : 'Create PO'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive PO Quantity Modal */}
      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={
          receiveTarget
            ? `QC Pass & Receive ${receiveTarget.poNumber}`
            : 'Receive Purchase Order'
        }
        subtitle="Adjust the actual quantity received before adding to Inventory."
        maxWidthClass="max-w-md"
      >
        {receiveTarget && (
          <form onSubmit={handleConfirmReceive} className="space-y-4">
            {receiveError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {receiveError}
              </p>
            )}

            <div className="border-b border-slate-100 pb-3">
              <p className="font-semibold text-slate-900">
                {receiveTarget.productName}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono">{receiveTarget.sku}</span> ·{' '}
                {receiveTarget.supplierName} · Ordered Qty:{' '}
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {receiveTarget.quantity}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Received Quantity *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={receiveQty}
                  onChange={(e) => setReceiveQty(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-base font-semibold tabular-nums text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit Cost (MMK)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={receiveUnitCost}
                  onChange={(e) => setReceiveUnitCost(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
                />
              </div>
            </div>

            {Number(receiveQty) !== receiveTarget.quantity && (
              <p className="text-xs font-medium text-amber-700">
                Difference:{' '}
                {Number(receiveQty) - receiveTarget.quantity > 0
                  ? `+${Number(receiveQty) - receiveTarget.quantity}`
                  : Number(receiveQty) - receiveTarget.quantity}{' '}
                compared to ordered qty ({receiveTarget.quantity}). Inventory will
                increase by {Math.max(0, Number(receiveQty) || 0)}.
              </p>
            )}

            <div className="flex items-center justify-between border-y border-slate-200 py-3 text-sm">
              <span className="font-medium text-slate-600">
                Received Value
              </span>
              <span className="font-mono font-semibold text-brand-900 tabular-nums">
                {formatMMK(
                  (Number(receiveQty) || 0) * (Number(receiveUnitCost) || 0)
                )}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                QC / Receiving Notes
              </label>
              <textarea
                rows={2}
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
                placeholder="Note any shortage, damage, or batch info..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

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
          if (deleteTarget) onDeletePO(deleteTarget.id);
        }}
        title="Delete Purchase Order?"
        description={
          deleteTarget
            ? `Delete ${deleteTarget.poNumber} (${deleteTarget.supplierName})?`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeletePOs(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected PO(s)?`}
        description="The selected purchase orders will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
