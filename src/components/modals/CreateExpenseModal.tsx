import { useEffect, useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  PAYMENT_METHODS,
  PaymentMethod,
} from '../../types/erp';
import { formatMMK, getTodayISO } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface CreateExpenseModalProps {
  open: boolean;
  onClose: () => void;
  editingExpense?: Expense | null;
  onCreateExpense: (payload: {
    category: ExpenseCategory;
    amount: number;
    date: string;
    paymentMethod: PaymentMethod;
    reference?: string;
    notes: string;
  }) => void;
  onUpdateExpense?: (expense: Expense) => void;
}

export function CreateExpenseModal({
  open,
  onClose,
  editingExpense,
  onCreateExpense,
  onUpdateExpense,
}: CreateExpenseModalProps) {
  const [category, setCategory] = useState<ExpenseCategory>('Fuel');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('KBZPay');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setCategory(editingExpense.category);
      setAmount(String(editingExpense.amount));
      setDate(editingExpense.date);
      setPaymentMethod(editingExpense.paymentMethod);
      setReference(editingExpense.reference || '');
      setNotes(editingExpense.notes);
      setError('');
      return;
    }
    setCategory('Fuel');
    setAmount('');
    setDate(getTodayISO());
    setPaymentMethod('KBZPay');
    setReference('');
    setNotes('');
    setError('');
  }, [open, editingExpense]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount greater than 0 MMK.');
      return;
    }
    if (!notes.trim()) {
      setError('Add a brief note describing this expense.');
      return;
    }
    if (editingExpense && onUpdateExpense) {
      onUpdateExpense({
        ...editingExpense,
        category,
        amount: Math.round(numericAmount),
        date,
        paymentMethod,
        reference: reference.trim() || undefined,
        notes: notes.trim(),
      });
    } else {
      onCreateExpense({
        category,
        amount: Math.round(numericAmount),
        date,
        paymentMethod,
        reference: reference.trim() || undefined,
        notes: notes.trim(),
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingExpense ? 'Edit Expense' : 'Log Expense'}
      subtitle="Record operational spend in MMK."
      maxWidthClass="max-w-md"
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
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Amount (MMK) *
          </label>
          <input
            type="number"
            min={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 55000"
            className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums text-slate-900"
          />
          {Number(amount) > 0 && (
            <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              {formatMMK(Number(amount))}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Receipt / Ref (Optional)
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="KP-123456"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Notes *
          </label>
          <textarea
            rows={2}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Fuel refill, toll fee, warehouse supplies..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            {editingExpense ? 'Save Changes' : 'Save Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
