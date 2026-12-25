import { useMemo, useState } from 'react';
import {
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BRANCH_OPTIONS,
  CATEGORY_OPTIONS,
  Product,
  StockAdjustmentLog,
} from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatMMK, formatNumber, formatShortDate } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface InventoryViewProps {
  products: Product[];
  stockLogs: StockAdjustmentLog[];
  onAddProduct: (product: Omit<Product, 'id' | 'updatedAt'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onBulkDeleteProducts: (ids: string[]) => void;
  onAdjustStock: (productId: string, delta: number, reason: string) => void;
}

interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  branch: string;
  unit: string;
  stock: string;
  reorderLevel: string;
  costPrice: string;
  sellingPrice: string;
}

const emptyForm: ProductFormState = {
  sku: '',
  name: '',
  category: CATEGORY_OPTIONS[0],
  branch: BRANCH_OPTIONS[0],
  unit: 'Box',
  stock: '0',
  reorderLevel: '10',
  costPrice: '',
  sellingPrice: '',
};

export function InventoryView({
  products,
  stockLogs,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onBulkDeleteProducts,
  onAdjustStock,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [showLogs, setShowLogs] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.reorderLevel).length,
    [products]
  );

  const totalInventoryValue = useMemo(
    () => products.reduce((sum, p) => sum + p.stock * p.costPrice, 0),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'low' && p.stock > p.reorderLevel) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (branchFilter !== 'All' && p.branch !== branchFilter) return false;
      if (
        q &&
        !p.sku.toLowerCase().includes(q) &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.branch.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, search, stockFilter, categoryFilter, branchFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filteredProducts.some((p) => p.id === id)),
    [selectedIds, filteredProducts]
  );
  const allSelected =
    filteredProducts.length > 0 &&
    validSelectedIds.length === filteredProducts.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    exportRowsToExcel(
      'Inventory',
      filteredProducts.map((p) => ({
        SKU: p.sku,
        'Product Name': p.name,
        Category: p.category,
        Branch: p.branch,
        Unit: p.unit,
        Stock: p.stock,
        'Reorder Level': p.reorderLevel,
        'Cost Price (MMK)': p.costPrice,
        'Selling Price (MMK)': p.sellingPrice,
        'Stock Value (MMK)': p.stock * p.costPrice,
        Status:
          p.stock === 0
            ? 'Out of Stock'
            : p.stock <= p.reorderLevel
            ? 'Low Stock'
            : 'In Stock',
        'Updated Date': p.updatedAt,
      })),
      'TradeLedger-Inventory'
    );
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      branch: product.branch,
      unit: product.unit,
      stock: String(product.stock),
      reorderLevel: String(product.reorderLevel),
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sku = form.sku.trim().toUpperCase();
    const name = form.name.trim();
    const stock = Number(form.stock);
    const reorderLevel = Number(form.reorderLevel);
    const costPrice = Number(form.costPrice);
    const sellingPrice = Number(form.sellingPrice);

    if (!sku || !name) {
      setError('SKU and Product Name are required.');
      return;
    }
    const duplicate = products.some(
      (p) => p.sku.toUpperCase() === sku && p.id !== editingProduct?.id
    );
    if (duplicate) {
      setError(`SKU "${sku}" already exists in inventory.`);
      return;
    }
    if (
      !Number.isFinite(stock) ||
      stock < 0 ||
      !Number.isFinite(reorderLevel) ||
      reorderLevel < 0 ||
      !Number.isFinite(costPrice) ||
      costPrice < 0 ||
      !Number.isFinite(sellingPrice) ||
      sellingPrice < 0
    ) {
      setError('Stock, reorder level, and prices must be non-negative numbers.');
      return;
    }

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        sku,
        name,
        category: form.category,
        branch: form.branch,
        unit: form.unit.trim() || 'Unit',
        stock: Math.round(stock),
        reorderLevel: Math.round(reorderLevel),
        costPrice: Math.round(costPrice),
        sellingPrice: Math.round(sellingPrice),
      });
    } else {
      onAddProduct({
        sku,
        name,
        category: form.category,
        branch: form.branch,
        unit: form.unit.trim() || 'Unit',
        stock: Math.round(stock),
        reorderLevel: Math.round(reorderLevel),
        costPrice: Math.round(costPrice),
        sellingPrice: Math.round(sellingPrice),
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Summary & Primary Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-600">
            {products.length} products · Valuation{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatMMK(totalInventoryValue)}
            </span>{' '}
            ·{' '}
            <span
              className={`font-semibold ${
                lowStockCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {lowStockCount} low stock
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            {showLogs ? 'Show Products' : 'Stock History'}
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {showLogs ? (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Stock Movements
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Automatic entries from Sales Orders, PO receipts, dispatches, and
              manual adjustments
            </p>
          </div>
          {stockLogs.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No stock movement logs yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stockLogs.slice(0, 30).map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{log.productName}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-mono">{log.sku}</span> · {log.reason} ·{' '}
                      {formatShortDate(log.date)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      log.delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {log.delta >= 0 ? `+${log.delta}` : log.delta}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
          {/* Filter Toolbar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SKU, product name, category, or branch..."
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-lg bg-slate-100 p-1"
                  role="group"
                  aria-label="Stock level filter"
                >
                  <button
                    type="button"
                    onClick={() => setStockFilter('all')}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      stockFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({products.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter('low')}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      stockFilter === 'low'
                        ? 'bg-white text-amber-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Low Stock ({lowStockCount})
                  </button>
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
                >
                  <option value="All">All Categories</option>
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  aria-label="Filter by branch"
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
                >
                  <option value="All">All Branches</option>
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <BulkActionBar
            totalCount={filteredProducts.length}
            selectedCount={validSelectedIds.length}
            allSelected={allSelected}
            onToggleSelectAll={toggleSelectAll}
            onDeleteSelected={() => setBulkDeleteConfirm(true)}
            onExportExcel={handleExportSheet}
            itemLabel="products"
          />

          {/* Product List */}
          <section className="rounded-xl border border-slate-200 bg-white">
            {filteredProducts.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {products.length === 0
                    ? 'No products yet. Click "Add Product" to start your inventory.'
                    : 'No products match your current filters.'}
                </p>
                {products.length === 0 ? (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add First Product</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStockFilter('all');
                      setCategoryFilter('All');
                      setBranchFilter('All');
                    }}
                    className="mt-3 text-sm font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={toggleSelectAll}
                            aria-label="Select all products"
                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                          />
                        </th>
                        <th className="px-3 py-3">Product</th>
                        <th className="px-3 py-3">Category / Branch</th>
                        <th className="px-3 py-3 text-right">Stock</th>
                        <th className="px-3 py-3 text-right">Reorder</th>
                        <th className="px-3 py-3 text-right">Cost</th>
                        <th className="px-3 py-3 text-right">Selling Price</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map((p) => {
                        const isOut = p.stock === 0;
                        const isLow = p.stock <= p.reorderLevel;
                        const isSelected = validSelectedIds.includes(p.id);
                        return (
                          <tr
                            key={p.id}
                            className={`transition-colors ${
                              isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-4 py-3.5">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleRow(p.id)}
                                aria-label={`Select ${p.name}`}
                                className="h-4 w-4 rounded border-slate-300 text-brand-600"
                              />
                            </td>
                            <td className="px-3 py-3.5">
                              <p className="font-medium text-slate-900">
                                {p.name}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                {p.sku} · {p.unit}
                              </p>
                            </td>
                            <td className="px-3 py-3.5">
                              <p className="text-slate-800">{p.category}</p>
                              <p className="text-xs text-slate-500">{p.branch}</p>
                            </td>
                            <td className="px-3 py-3.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdjustStock(p.id, -1, 'Quick manual adjustment')
                                  }
                                  disabled={p.stock <= 0}
                                  aria-label={`Decrease stock for ${p.name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span
                                  className={`min-w-[2.5rem] text-center font-mono text-sm font-semibold tabular-nums ${
                                    isOut
                                      ? 'text-red-700'
                                      : isLow
                                      ? 'text-amber-700'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {formatNumber(p.stock)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdjustStock(p.id, 1, 'Quick manual adjustment')
                                  }
                                  aria-label={`Increase stock for ${p.name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                              {formatNumber(p.reorderLevel)}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {formatMMK(p.costPrice)}
                            </td>
                            <td className="px-3 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatMMK(p.sellingPrice)}
                            </td>
                            <td className="px-3 py-3.5">
                              {isOut ? (
                                <StatusText label="Out of Stock" tone="danger" />
                              ) : isLow ? (
                                <StatusText label="Low Stock" tone="warning" />
                              ) : (
                                <StatusText label="In Stock" tone="success" />
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(p)}
                                  aria-label={`Edit ${p.name}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(p)}
                                  aria-label={`Delete ${p.name}`}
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
                  {filteredProducts.map((p) => {
                    const isOut = p.stock === 0;
                    const isLow = p.stock <= p.reorderLevel;
                    const isSelected = validSelectedIds.includes(p.id);
                    return (
                      <li
                        key={p.id}
                        className={`space-y-3 p-4 ${
                          isSelected ? 'bg-brand-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleRow(p.id)}
                              aria-label={`Select ${p.name}`}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">
                                {p.name}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                <span className="font-mono">{p.sku}</span> ·{' '}
                                {p.category} · {p.branch}
                              </p>
                            </div>
                          </div>
                          {isOut ? (
                            <StatusText label="Out" tone="danger" />
                          ) : isLow ? (
                            <StatusText label="Low" tone="warning" />
                          ) : (
                            <StatusText label="OK" tone="success" />
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 text-xs text-slate-600 tabular-nums">
                          <span>Cost: {formatMMK(p.costPrice)}</span>
                          <span className="font-mono font-semibold text-slate-900">
                            Sell: {formatMMK(p.sellingPrice)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onAdjustStock(p.id, -1, 'Quick manual adjustment')
                              }
                              disabled={p.stock <= 0}
                              aria-label="Decrease stock"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <div className="min-w-[3.5rem] text-center">
                              <p className="font-mono text-base font-semibold text-slate-900 tabular-nums leading-none">
                                {p.stock}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                                min {p.reorderLevel}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onAdjustStock(p.id, 1, 'Quick manual adjustment')
                              }
                              aria-label="Increase stock"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAdjustStock(p.id, 10, 'Quick +10 restock')
                              }
                              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700"
                            >
                              +10
                            </button>
                          </div>

                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              aria-label="Edit product"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              aria-label="Delete product"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"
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
        </>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        subtitle="Set SKU details, branch warehouse, reorder threshold, and MMK pricing."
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
                SKU Code *
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="e.g. EL-FAN-16"
                required
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm uppercase text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Unit
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="Box, Carton, Unit"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Product Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. 16-inch Stand Fan"
              required
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Warehouse Branch
              </label>
              <select
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Current Stock
              </label>
              <input
                type="number"
                min={0}
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Reorder Level
              </label>
              <input
                type="number"
                min={0}
                value={form.reorderLevel}
                onChange={(e) =>
                  setForm({ ...form, reorderLevel: e.target.value })
                }
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Cost Price (MMK) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                placeholder="85000"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Selling Price (MMK) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.sellingPrice}
                onChange={(e) =>
                  setForm({ ...form, sellingPrice: e.target.value })
                }
                placeholder="108000"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
              />
            </div>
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
              {editingProduct ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteProduct(deleteTarget.id);
        }}
        title="Delete Product?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" (${deleteTarget.sku}) from the master inventory list?`
            : ''
        }
        confirmLabel="Delete Product"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeleteProducts(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected Product(s)?`}
        description="The selected inventory items will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
