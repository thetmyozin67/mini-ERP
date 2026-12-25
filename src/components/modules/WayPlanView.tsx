import { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  TERRITORY_OPTIONS,
  WayPlan,
  WayPlanStatus,
} from '../../types/erp';
import { exportRowsToExcel } from '../../utils/exportSheet';
import { formatShortDate, getTodayISO } from '../../utils/format';
import { BulkActionBar } from '../ui/BulkActionBar';
import { ConfirmDialog, Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface WayPlanViewProps {
  wayPlans: WayPlan[];
  onToggleStop: (planId: string, stopId: string) => void;
  onStartRoute: (planId: string) => void;
  onCreateWayPlan: (payload: {
    driverName: string;
    vehicle: string;
    territory: string;
    date: string;
    notes?: string;
    stops: { stopName: string; address: string; contact?: string }[];
  }) => void;
  onUpdateWayPlan: (plan: WayPlan) => void;
  onDeleteWayPlan: (id: string) => void;
  onBulkDeleteWayPlans: (ids: string[]) => void;
}

export function WayPlanView({
  wayPlans,
  onToggleStop,
  onStartRoute,
  onCreateWayPlan,
  onUpdateWayPlan,
  onDeleteWayPlan,
  onBulkDeleteWayPlans,
}: WayPlanViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | WayPlanStatus>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WayPlan | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<WayPlan | null>(null);

  const [driverName, setDriverName] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [territory, setTerritory] = useState<string>(TERRITORY_OPTIONS[0]);
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [stops, setStops] = useState([
    { id: '', stopName: '', address: '', contact: '', completed: false, completedAt: undefined as string | undefined },
    { id: '', stopName: '', address: '', contact: '', completed: false, completedAt: undefined as string | undefined },
  ]);
  const [error, setError] = useState('');

  const openModal = () => {
    setEditingPlan(null);
    setDriverName('');
    setVehicle('');
    setTerritory(TERRITORY_OPTIONS[0]);
    setDate(getTodayISO());
    setNotes('');
    setStops([
      { id: '', stopName: '', address: '', contact: '', completed: false, completedAt: undefined },
      { id: '', stopName: '', address: '', contact: '', completed: false, completedAt: undefined },
    ]);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (plan: WayPlan) => {
    setEditingPlan(plan);
    setDriverName(plan.driverName);
    setVehicle(plan.vehicle);
    setTerritory(plan.territory);
    setDate(plan.date);
    setNotes(plan.notes || '');
    setStops(
      plan.stops.map((s) => ({
        id: s.id,
        stopName: s.stopName,
        address: s.address,
        contact: s.contact || '',
        completed: s.completed,
        completedAt: s.completedAt,
      }))
    );
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim() || !vehicle.trim()) {
      setError('Driver name and vehicle are required.');
      return;
    }
    const cleanStops = stops
      .map((s) => ({
        ...s,
        stopName: s.stopName.trim(),
        address: s.address.trim(),
        contact: s.contact.trim() || undefined,
      }))
      .filter((s) => s.stopName && s.address);

    if (cleanStops.length === 0) {
      setError('Add at least one stop with both name and address.');
      return;
    }

    if (editingPlan) {
      const updatedStops = cleanStops.map((s, idx) => ({
        id: s.id || `ST-${Date.now()}-${idx}`,
        stopName: s.stopName,
        address: s.address,
        contact: s.contact,
        completed: s.completed,
        completedAt: s.completedAt,
      }));
      const allDone = updatedStops.every((s) => s.completed);
      onUpdateWayPlan({
        ...editingPlan,
        driverName: driverName.trim(),
        vehicle: vehicle.trim(),
        territory,
        date,
        notes: notes.trim() || undefined,
        stops: updatedStops,
        status: allDone ? 'Completed' : editingPlan.status,
      });
    } else {
      onCreateWayPlan({
        driverName: driverName.trim(),
        vehicle: vehicle.trim(),
        territory,
        date,
        notes: notes.trim() || undefined,
        stops: cleanStops.map((s) => ({
          stopName: s.stopName,
          address: s.address,
          contact: s.contact,
        })),
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return wayPlans;
    return wayPlans.filter((w) => w.status === statusFilter);
  }, [wayPlans, statusFilter]);

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filtered.some((w) => w.id === id)),
    [selectedIds, filtered]
  );
  const allSelected =
    filtered.length > 0 && validSelectedIds.length === filtered.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : filtered.map((w) => w.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportSheet = () => {
    const rows = filtered.flatMap((wp) =>
      wp.stops.map((st, idx) => ({
        'Route Code': wp.routeCode,
        Date: wp.date,
        Driver: wp.driverName,
        Vehicle: wp.vehicle,
        Territory: wp.territory,
        'Route Status': wp.status,
        'Stop #': idx + 1,
        'Stop Name': st.stopName,
        Address: st.address,
        Contact: st.contact || '',
        'SO Ref': st.soNumber || '',
        Completed: st.completed ? 'Yes' : 'No',
        'Completed At': st.completedAt || '',
        Notes: wp.notes || '',
      }))
    );
    exportRowsToExcel('Way_Plans', rows, 'TradeLedger-Way-Plans');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div
          className="inline-flex rounded-lg bg-slate-200/70 p-1 self-start"
          role="group"
          aria-label="Filter route status"
        >
          {(['All', 'Planned', 'In Transit', 'Completed'] as const).map((tab) => (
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
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Way Plan</span>
        </button>
      </div>

      <BulkActionBar
        totalCount={filtered.length}
        selectedCount={validSelectedIds.length}
        allSelected={allSelected}
        onToggleSelectAll={toggleSelectAll}
        onDeleteSelected={() => setBulkDeleteConfirm(true)}
        onExportExcel={handleExportSheet}
        itemLabel="routes"
      />

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No delivery routes in this status.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filtered.map((plan) => {
            const doneCount = plan.stops.filter((s) => s.completed).length;
            const totalStops = plan.stops.length;
            const progressPct =
              totalStops > 0 ? Math.round((doneCount / totalStops) * 100) : 0;
            const isSelected = validSelectedIds.includes(plan.id);

            return (
              <article
                key={plan.id}
                className={`flex flex-col rounded-xl border bg-white p-5 transition-colors ${
                  isSelected ? 'border-brand-600 bg-brand-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(plan.id)}
                      aria-label={`Select ${plan.routeCode}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-brand-900">
                        {plan.routeCode} · {formatShortDate(plan.date)}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {plan.driverName} — {plan.territory}
                      </h3>
                      <p className="text-xs text-slate-500">{plan.vehicle}</p>
                    </div>
                  </div>
                  <StatusText
                    label={plan.status}
                    tone={
                      plan.status === 'Completed'
                        ? 'success'
                        : plan.status === 'In Transit'
                        ? 'info'
                        : 'neutral'
                    }
                  />
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                    <span>
                      {doneCount} of {totalStops} stops completed
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        plan.status === 'Completed'
                          ? 'bg-emerald-600'
                          : 'bg-brand-600'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Stop Checklist */}
                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                  {plan.stops.map((stop, idx) => (
                    <li key={stop.id}>
                      <button
                        type="button"
                        onClick={() => onToggleStop(plan.id, stop.id)}
                        className="flex min-h-[48px] w-full items-start gap-3 py-3 text-left transition-colors hover:bg-slate-50"
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            stop.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                          aria-hidden="true"
                        >
                          {stop.completed && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium ${
                              stop.completed
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {idx + 1}. {stop.stopName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {stop.address}
                            {stop.soNumber ? ` · ${stop.soNumber}` : ''}
                            {stop.contact ? ` · ${stop.contact}` : ''}
                          </p>
                        </div>
                        {stop.completedAt && (
                          <span className="shrink-0 font-mono text-xs text-emerald-700 tabular-nums">
                            {stop.completedAt}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>

                {plan.notes && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    {plan.notes}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(plan)}
                      aria-label={`Edit ${plan.routeCode}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(plan)}
                      aria-label={`Delete ${plan.routeCode}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {plan.status === 'Planned' && (
                    <button
                      type="button"
                      onClick={() => onStartRoute(plan.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Start Route</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New / Edit Way Plan Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlan ? `Edit ${editingPlan.routeCode}` : 'New Way Plan'}
        subtitle="Checking every stop automatically marks the route Completed."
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
                Driver Name *
              </label>
              <input
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="e.g. Ko Aung Kyaw"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Vehicle / Plate *
              </label>
              <input
                type="text"
                required
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                placeholder="e.g. Hijet · YGN-4E-2211"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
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
                Route Date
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

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Route Stops *
              </label>
              <button
                type="button"
                onClick={() =>
                  setStops((prev) => [
                    ...prev,
                    { id: '', stopName: '', address: '', contact: '', completed: false, completedAt: undefined },
                  ])
                }
                className="text-xs font-semibold text-brand-700 hover:text-brand-900"
              >
                + Add Stop
              </button>
            </div>

            {stops.map((stop, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 border-b border-slate-100 pb-2.5 sm:grid-cols-[1fr_1fr_auto]"
              >
                <input
                  type="text"
                  value={stop.stopName}
                  onChange={(e) =>
                    setStops((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, stopName: e.target.value } : s
                      )
                    )
                  }
                  placeholder={`Stop ${idx + 1} name`}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={stop.address}
                  onChange={(e) =>
                    setStops((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, address: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Address / Township"
                  className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
                {stops.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setStops((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove stop"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dispatch cutoff or cash collection notes..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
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
              {editingPlan ? 'Save Changes' : 'Create Way Plan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteWayPlan(deleteTarget.id);
        }}
        title="Delete Way Plan?"
        description={
          deleteTarget
            ? `Delete route ${deleteTarget.routeCode} (${deleteTarget.driverName})?`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onClose={() => setBulkDeleteConfirm(false)}
        onConfirm={() => {
          onBulkDeleteWayPlans(validSelectedIds);
          setSelectedIds([]);
        }}
        title={`Delete ${validSelectedIds.length} Selected Route(s)?`}
        description="The selected delivery way plans will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
      />
    </div>
  );
}
