import { useEffect, useState } from 'react';
import {
  DeliveryStatus,
  PaymentStatus,
  Product,
  SalesOrder,
  TERRITORY_OPTIONS,
} from '../../types/erp';
import { formatMMK, getTodayISO } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface CreateSoModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  existingCustomers: { name: string; phone?: string; territory: string }[];
  prefillCustomer?: { name: string; phone?: string; territory: string } | null;
  editingOrder?: SalesOrder | null;
  onCreateSO: (payload: {
    customerName: string;
    customerPhone?: string;
    territory: string;
    date: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    paymentStatus: PaymentStatus;
    notes?: string;
  }) => void;
  onUpdateSO?: (updated: SalesOrder) => void;
}

export function CreateSoModal({
  open,
  onClose,
  products,
  existingCustomers,
  prefillCustomer,
  editingOrder,
  onCreateSO,
  onUpdateSO,
}: CreateSoModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [territory, setTerritory] = useState<string>(TERRITORY_OPTIONS[0]);
  const [date, setDate] = useState(getTodayISO());
  const [sku, setSku] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Unpaid');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('Pending');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingOrder) {
      setCustomerName(editingOrder.customerName);
      setCustomerPhone(editingOrder.customerPhone || '');
      setTerritory(editingOrder.territory);
      setDate(editingOrder.date);
      setSku(editingOrder.sku);
      setQuantity(String(editingOrder.quantity));
      setUnitPrice(String(editingOrder.unitPrice));
      setPaymentStatus(editingOrder.paymentStatus);
      setDeliveryStatus(editingOrder.deliveryStatus);
      setNotes(editingOrder.notes || '');
      setError('');
      return;
    }

    const firstAvailable = products.find((p) => p.stock > 0) || products[0];
    setCustomerName(prefillCustomer?.name || '');
    setCustomerPhone(prefillCustomer?.phone || '');
    setTerritory(prefillCustomer?.territory || TERRITORY_OPTIONS[0]);
    setDate(getTodayISO());
    setSku(firstAvailable?.sku || '');
    setUnitPrice(firstAvailable ? String(firstAvailable.sellingPrice) : '');
    setQuantity('1');
    setPaymentStatus('Unpaid');
    setDeliveryStatus('Pending');
    setNotes('');
    setError('');
  }, [open, products, prefillCustomer, editingOrder]);

  const selectedProduct = products.find((p) => p.sku === sku);
  const totalMMK = (Number(quantity) || 0) * (Number(unitPrice) || 0);

  const handleSkuChange = (nextSku: string) => {
    setSku(nextSku);
    const prod = products.find((p) => p.sku === nextSku);
    if (prod) setUnitPrice(String(prod.sellingPrice));
  };

  const handleCustomerPick = (name: string) => {
    setCustomerName(name);
    const match = existingCustomers.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (match) {
      setTerritory(match.territory);
      if (match.phone) setCustomerPhone(match.phone);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!customerName.trim()) {
      setError('Customer or sub-dealer name is required.');
      return;
    }
    if (!editingOrder && !selectedProduct) {
      setError('Select a product SKU.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Quantity must be at least 1.');
      return;
    }
    if (!editingOrder && selectedProduct && qty > selectedProduct.stock) {
      setError(
        `Only ${selectedProduct.stock} units of ${selectedProduct.sku} available in stock.`
      );
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError('Unit price must be a valid non-negative number.');
      return;
    }

    if (editingOrder && onUpdateSO) {
      onUpdateSO({
        ...editingOrder,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        territory,
        date,
        sku,
        productName: selectedProduct?.name || editingOrder.productName,
        quantity: Math.round(qty),
        unitPrice: Math.round(price),
        paymentStatus,
        deliveryStatus,
        paidDate:
          paymentStatus === 'Paid'
            ? editingOrder.paidDate || getTodayISO()
            : undefined,
        notes: notes.trim() || undefined,
      });
    } else if (selectedProduct) {
      onCreateSO({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        territory,
        date,
        sku: selectedProduct.sku,
        quantity: Math.round(qty),
        unitPrice: Math.round(price),
        paymentStatus,
        notes: notes.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingOrder ? `Edit ${editingOrder.soNumber}` : 'New Sales Order'}
      subtitle={
        editingOrder
          ? 'Update customer, pricing, payment, or delivery status.'
          : 'Inventory stock is deducted automatically on save.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {!editingOrder && products.length === 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Add at least one product in Inventory first before creating a Sales Order.
          </p>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Customer / Sub-Dealer *
          </label>
          <input
            type="text"
            list="erp-customer-list"
            required
            value={customerName}
            onChange={(e) => handleCustomerPick(e.target.value)}
            placeholder="e.g. Myat Noe Electrical Mart"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
          />
          <datalist id="erp-customer-list">
            {existingCustomers.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Territory
            </label>
            <select
              value={territory}
              onChange={(e) => setTerritory(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {TERRITORY_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Phone (Optional)
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="09-xxxxxxxxx"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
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
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            {products.map((p) => (
              <option key={p.id} value={p.sku}>
                {p.sku} — {p.name} (Avail: {p.stock})
              </option>
            ))}
            {editingOrder && !products.some((p) => p.sku === editingOrder.sku) && (
              <option value={editingOrder.sku}>
                {editingOrder.sku} — {editingOrder.productName}
              </option>
            )}
          </select>
          {!editingOrder && selectedProduct && selectedProduct.stock === 0 && (
            <p className="mt-1 text-xs font-medium text-red-700">
              This item is currently out of stock. Restock via Inventory or PO
              first.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Quantity *
            </label>
            <input
              type="number"
              min={1}
              max={
                !editingOrder && selectedProduct
                  ? Math.max(1, selectedProduct.stock)
                  : undefined
              }
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Unit Price (MMK) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Order Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Payment Status
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="Unpaid">Unpaid (Credit / COD)</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
        </div>

        {editingOrder && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Delivery Status
            </label>
            <select
              value={deliveryStatus}
              onChange={(e) =>
                setDeliveryStatus(e.target.value as DeliveryStatus)
              }
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="Pending">Pending</option>
              <option value="In Transit">In Transit</option>
              <option value="Delivered">Delivered</option>
            </select>
          </div>
        )}

        <div className="flex items-center justify-between border-y border-slate-200 py-3 text-sm">
          <span className="font-medium text-slate-600">Order Total</span>
          <span className="font-mono text-base font-semibold text-brand-900 tabular-nums">
            {formatMMK(totalMMK)}
          </span>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery instruction or payment ref..."
            className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!editingOrder && products.length === 0}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {editingOrder ? 'Save Changes' : 'Create Sales Order'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
