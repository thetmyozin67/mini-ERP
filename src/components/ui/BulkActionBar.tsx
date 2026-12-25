import { Download, Trash2 } from 'lucide-react';

interface BulkActionBarProps {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  onToggleSelectAll: () => void;
  onDeleteSelected: () => void;
  onExportExcel?: () => void;
  itemLabel?: string;
}

export function BulkActionBar({
  totalCount,
  selectedCount,
  allSelected,
  onToggleSelectAll,
  onDeleteSelected,
  onExportExcel,
  itemLabel = 'items',
}: BulkActionBarProps) {
  if (totalCount === 0 && !onExportExcel) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        {totalCount > 0 && (
          <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 select-none">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
            />
            <span>
              {selectedCount > 0
                ? `${selectedCount} of ${totalCount} selected`
                : `Select All (${totalCount} ${itemLabel})`}
            </span>
          </label>
        )}

        {selectedCount > 0 && (
          <button
            type="button"
            onClick={onDeleteSelected}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Selected ({selectedCount})</span>
          </button>
        )}
      </div>

      {onExportExcel && (
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-600 hover:text-brand-700 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Sheet (.xlsx)</span>
        </button>
      )}
    </div>
  );
}
