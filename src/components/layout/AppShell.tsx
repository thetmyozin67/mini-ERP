import { ReactNode, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ClipboardCheck,
  Database,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Receipt,
  Route,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { NavSection } from '../../types/erp';
import { ConfirmDialog, Modal } from '../ui/Modal';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  lowStockCount: number;
  pendingPoCount: number;
  unpaidSoCount: number;
  onQuickNewSO: () => void;
  onQuickNewExpense: () => void;
  onClearAllData: () => void;
  onLoadDemoData: () => void;
  onExportExcelAll: () => void;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => void;
  storageLabel: string;
  children: ReactNode;
}

const sectionTitles: Record<NavSection, string> = {
  dashboard: 'Overview',
  inventory: 'Inventory',
  procurement: 'Procurement & QC',
  dispatch: 'Branch Dispatch',
  sales: 'Sales Orders & CRM',
  wayplan: 'Way Plan',
  expenses: 'Expenses',
};

export function AppShell({
  activeSection,
  onSelectSection,
  lowStockCount,
  pendingPoCount,
  unpaidSoCount,
  onQuickNewSO,
  onQuickNewExpense,
  onClearAllData,
  onLoadDemoData,
  onExportExcelAll,
  onExportBackup,
  onImportBackup,
  storageLabel,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
    {
      id: 'inventory',
      label: 'Inventory',
      shortLabel: 'Stock',
      icon: Package,
      badgeCount: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'procurement',
      label: 'Procurement & QC',
      shortLabel: 'PO & QC',
      icon: ClipboardCheck,
      badgeCount: pendingPoCount > 0 ? pendingPoCount : undefined,
    },
    { id: 'dispatch', label: 'Branch Dispatch', shortLabel: 'Dispatch', icon: ArrowLeftRight },
    {
      id: 'sales',
      label: 'Sales & CRM',
      shortLabel: 'Sales',
      icon: ShoppingCart,
      badgeCount: unpaidSoCount > 0 ? unpaidSoCount : undefined,
    },
    { id: 'wayplan', label: 'Way Plan', shortLabel: 'Routes', icon: Route },
    { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  ];

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    setDrawerOpen(false);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
        setDataModalOpen(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-900 text-sm font-bold text-white">
            T
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            TradeLedger
          </span>
        </button>
        {isMobile && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Main navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-brand-50 text-brand-900'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    active ? 'text-brand-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badgeCount !== undefined && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    item.id === 'inventory'
                      ? 'font-semibold text-amber-700'
                      : 'font-medium text-slate-500'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            onExportExcelAll();
          }}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50 whitespace-nowrap"
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Export All (.xlsx)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setDataModalOpen(true);
          }}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
        >
          <Database className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Data & Backup</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setClearConfirmOpen(true);
          }}
          className="flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 whitespace-nowrap"
        >
          <Trash2 className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Clear All Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60 lg:border-r lg:border-slate-200">
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="animate-drawer-enter relative z-10 w-72 max-w-[82vw] border-r border-slate-200 shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:h-16 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg whitespace-nowrap">
              {sectionTitles[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportExcelAll}
              className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-600 hover:text-emerald-700 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Export Sheet</span>
            </button>
            <button
              type="button"
              onClick={onQuickNewExpense}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-slate-500" />
              <span>Expense</span>
            </button>
            <button
              type="button"
              onClick={onQuickNewSO}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New SO</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>

      {/* Clear All Data Confirmation */}
      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={onClearAllData}
        title="Clear All Data?"
        description="This will permanently delete all products, purchase orders, dispatches, sales orders, way plans, and expenses from browser storage."
        confirmLabel="Clear Everything"
        destructive
      />

      {/* Data & Backup Modal */}
      <Modal
        open={dataModalOpen}
        onClose={() => setDataModalOpen(false)}
        title="Data Storage & Export"
        subtitle="Export Excel sheets (.xlsx) or manage JSON backups."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <p className="text-xs font-semibold text-slate-500">
              Active Persistence Adapter
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {storageLabel}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              All records start empty and are saved locally in your browser.
              Export to <span className="font-semibold text-slate-700">.xlsx</span>{' '}
              anytime to open in Excel or Google Sheets.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onExportExcelAll();
              setDataModalOpen(false);
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export All Modules to Excel (.xlsx)</span>
          </button>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-brand-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <div className="border-t border-slate-200 pt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onLoadDemoData();
                setDataModalOpen(false);
              }}
              className="text-xs font-semibold text-brand-700 hover:text-brand-900"
            >
              Load Sample Data
            </button>
            <button
              type="button"
              onClick={() => {
                setDataModalOpen(false);
                setClearConfirmOpen(true);
              }}
              className="text-xs font-semibold text-red-700 hover:text-red-900"
            >
              Clear All Data
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
