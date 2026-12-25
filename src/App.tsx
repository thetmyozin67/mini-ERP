/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { CreateExpenseModal } from './components/modals/CreateExpenseModal';
import { CreateSoModal } from './components/modals/CreateSoModal';
import { DashboardView } from './components/modules/DashboardView';
import { DispatchView } from './components/modules/DispatchView';
import { ExpensesView } from './components/modules/ExpensesView';
import { InventoryView } from './components/modules/InventoryView';
import { ProcurementView } from './components/modules/ProcurementView';
import { SalesView } from './components/modules/SalesView';
import { WayPlanView } from './components/modules/WayPlanView';
import { ToastContainer } from './components/ui/ToastContainer';
import { createEmptyState, createSeedData } from './data/seedData';
import {
  activeAdapter,
  exportErpBackupJson,
  parseErpBackupJson,
} from './services/dataAdapter';
import {
  BranchDispatch,
  DeliveryStatus,
  DispatchItem,
  DispatchStatus,
  ErpState,
  Expense,
  ExpenseCategory,
  NavSection,
  PaymentMethod,
  PaymentStatus,
  Product,
  PurchaseOrder,
  SalesOrder,
  ToastMessage,
  ToastType,
  WayPlan,
} from './types/erp';
import { exportAllToExcel } from './utils/exportSheet';
import {
  formatMMK,
  generateDocNumber,
  generateId,
  getTodayISO,
} from './utils/format';

function loadInitialState(): ErpState {
  const existing = activeAdapter.load();
  if (existing) return existing;
  const empty = createEmptyState();
  activeAdapter.save(empty);
  return empty;
}

/**
 * Ensures a Sales Order marked "In Transit" appears inside Way Plan automatically.
 * Reuses an active route in the same territory when available, otherwise creates one.
 */
function ensureSoInWayPlan(
  wayPlans: WayPlan[],
  so: SalesOrder
): { wayPlans: WayPlan[]; added: boolean; routeCode?: string } {
  const alreadyLinked = wayPlans.some((wp) =>
    wp.stops.some((st) => st.soNumber === so.soNumber)
  );
  if (alreadyLinked) {
    return { wayPlans, added: false };
  }

  const newStop = {
    id: generateId('ST'),
    stopName: so.customerName,
    address: `${so.territory} · ${so.productName} × ${so.quantity}`,
    contact: so.customerPhone,
    soNumber: so.soNumber,
    completed: false,
  };

  const targetRouteIndex = wayPlans.findIndex(
    (wp) => wp.territory === so.territory && wp.status !== 'Completed'
  );

  if (targetRouteIndex !== -1) {
    const targetRoute = wayPlans[targetRouteIndex];
    const updatedPlans = wayPlans.map((wp, idx) =>
      idx === targetRouteIndex
        ? {
            ...wp,
            status: 'In Transit' as const,
            stops: [...wp.stops, newStop],
          }
        : wp
    );
    return { wayPlans: updatedPlans, added: true, routeCode: targetRoute.routeCode };
  }

  const codePrefix = so.territory.slice(0, 3).toUpperCase();
  const routeCode = `RT-${codePrefix}-${String(wayPlans.length + 1).padStart(3, '0')}`;
  const createdRoute: WayPlan = {
    id: generateId('WP'),
    routeCode,
    driverName: 'Unassigned Driver',
    vehicle: 'Pending Vehicle',
    territory: so.territory,
    date: getTodayISO(),
    status: 'In Transit',
    notes: `Auto-created from ${so.soNumber}. Edit to assign driver & vehicle.`,
    stops: [newStop],
  };

  return {
    wayPlans: [createdRoute, ...wayPlans],
    added: true,
    routeCode,
  };
}

export default function App() {
  const [state, setState] = useState<ErpState>(loadInitialState);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Global quick modals
  const [soModalOpen, setSoModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [soPrefillCustomer, setSoPrefillCustomer] = useState<{
    name: string;
    phone?: string;
    territory: string;
  } | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [poPrefillSku, setPoPrefillSku] = useState<string | null>(null);

  // Persist every state change through the pluggable adapter
  useEffect(() => {
    activeAdapter.save(state);
  }, [state]);

  const notify = useCallback(
    (title: string, description?: string, type: ToastType = 'success') => {
      const id = generateId('TST');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Derived sidebar badges
  const lowStockCount = useMemo(
    () => state.products.filter((p) => p.stock <= p.reorderLevel).length,
    [state.products]
  );
  const pendingPoCount = useMemo(
    () => state.purchaseOrders.filter((po) => po.status === 'Ordered').length,
    [state.purchaseOrders]
  );
  const unpaidSoCount = useMemo(
    () => state.salesOrders.filter((so) => so.paymentStatus === 'Unpaid').length,
    [state.salesOrders]
  );

  const existingCustomers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone?: string; territory: string }
    >();
    for (const so of state.salesOrders) {
      if (!map.has(so.customerName)) {
        map.set(so.customerName, {
          name: so.customerName,
          phone: so.customerPhone,
          territory: so.territory,
        });
      }
    }
    return Array.from(map.values());
  }, [state.salesOrders]);

  // Inventory Handlers
  const handleAddProduct = useCallback(
    (payload: Omit<Product, 'id' | 'updatedAt'>) => {
      const today = getTodayISO();
      const newProduct: Product = {
        ...payload,
        id: generateId('PRD'),
        updatedAt: today,
      };
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        products: [newProduct, ...prev.products],
        stockLogs: [
          {
            id: generateId('LOG'),
            date: today,
            sku: newProduct.sku,
            productName: newProduct.name,
            delta: newProduct.stock,
            reason: 'Initial product entry',
          },
          ...prev.stockLogs,
        ],
      }));
      notify(
        'Product added',
        `${newProduct.name} (${newProduct.sku}) saved to inventory.`
      );
    },
    [notify]
  );

  const handleUpdateProduct = useCallback(
    (updated: Product) => {
      const today = getTodayISO();
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        products: prev.products.map((p) =>
          p.id === updated.id ? { ...updated, updatedAt: today } : p
        ),
      }));
      notify('Product updated', `${updated.name} (${updated.sku}) saved.`);
    },
    [notify]
  );

  const handleDeleteProduct = useCallback(
    (id: string) => {
      const target = state.products.find((p) => p.id === id);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        products: prev.products.filter((p) => p.id !== id),
      }));
      if (target) {
        notify('Product removed', `${target.sku} deleted from catalog.`, 'info');
      }
    },
    [state.products, notify]
  );

  const handleBulkDeleteProducts = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        products: prev.products.filter((p) => !set.has(p.id)),
      }));
      notify('Products deleted', `Removed ${ids.length} selected item(s).`, 'info');
    },
    [notify]
  );

  const handleAdjustStock = useCallback(
    (productId: string, delta: number, reason: string) => {
      const today = getTodayISO();
      const target = state.products.find((p) => p.id === productId);
      if (!target) return;
      const nextStock = Math.max(0, target.stock + delta);
      const actualDelta = nextStock - target.stock;
      if (actualDelta === 0) return;

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, stock: nextStock, updatedAt: today } : p
        ),
        stockLogs: [
          {
            id: generateId('LOG'),
            date: today,
            sku: target.sku,
            productName: target.name,
            delta: actualDelta,
            reason,
          },
          ...prev.stockLogs,
        ],
      }));
      notify(
        'Stock adjusted',
        `${target.sku}: ${actualDelta > 0 ? `+${actualDelta}` : actualDelta} → ${nextStock} in stock.`,
        nextStock <= target.reorderLevel ? 'warning' : 'success'
      );
    },
    [state.products, notify]
  );

  // Procurement Handlers
  const handleCreatePO = useCallback(
    (payload: {
      supplierName: string;
      poDate: string;
      sku: string;
      quantity: number;
      unitCost: number;
      notes?: string;
    }) => {
      const prod = state.products.find((p) => p.sku === payload.sku);
      if (!prod) return;
      const poNumber = generateDocNumber('PO', state.purchaseOrders.length);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: [
          {
            id: generateId('PO'),
            poNumber,
            supplierName: payload.supplierName,
            poDate: payload.poDate,
            sku: prod.sku,
            productName: prod.name,
            quantity: payload.quantity,
            unitCost: payload.unitCost,
            status: 'Ordered',
            qcStatus: 'Pending',
            notes: payload.notes,
          },
          ...prev.purchaseOrders,
        ],
      }));
      notify(
        `Purchase Order ${poNumber} created`,
        `${payload.quantity} × ${prod.sku} ordered from ${payload.supplierName}.`
      );
    },
    [state.products, state.purchaseOrders.length, notify]
  );

  const handleUpdatePO = useCallback(
    (updated: PurchaseOrder) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.id === updated.id ? updated : po
        ),
      }));
      notify(`${updated.poNumber} updated`, 'Purchase order saved.');
    },
    [notify]
  );

  const handleDeletePO = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: prev.purchaseOrders.filter((po) => po.id !== id),
      }));
      notify('Purchase order deleted', undefined, 'info');
    },
    [notify]
  );

  const handleBulkDeletePOs = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: prev.purchaseOrders.filter((po) => !set.has(po.id)),
      }));
      notify('POs deleted', `Removed ${ids.length} selected purchase order(s).`, 'info');
    },
    [notify]
  );

  const handleQcPassAndReceive = useCallback(
    (
      poId: string,
      receivedQuantity: number,
      unitCost?: number,
      notes?: string
    ) => {
      const po = state.purchaseOrders.find((p) => p.id === poId);
      if (!po || po.status === 'Received') return;
      const today = getTodayISO();
      const safeQty = Math.max(0, Math.round(receivedQuantity));
      const finalUnitCost =
        unitCost !== undefined ? Math.max(0, Math.round(unitCost)) : po.unitCost;

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: prev.purchaseOrders.map((item) =>
          item.id === poId
            ? {
                ...item,
                status: 'Received',
                qcStatus: 'Pass',
                receivedQuantity: safeQty,
                unitCost: finalUnitCost,
                notes: notes ?? item.notes,
                receivedDate: today,
              }
            : item
        ),
        products: prev.products.map((prod) =>
          prod.sku === po.sku
            ? {
                ...prod,
                stock: prod.stock + safeQty,
                costPrice: finalUnitCost,
                updatedAt: today,
              }
            : prod
        ),
        stockLogs: [
          {
            id: generateId('LOG'),
            date: today,
            sku: po.sku,
            productName: po.productName,
            delta: safeQty,
            reason:
              safeQty !== po.quantity
                ? `${po.poNumber} QC Pass & Received (${safeQty} of ${po.quantity})`
                : `${po.poNumber} QC Pass & Received`,
          },
          ...prev.stockLogs,
        ],
      }));
      notify(
        `${po.poNumber} received`,
        `QC passed. +${safeQty} units added to ${po.sku} stock${
          safeQty !== po.quantity ? ` (ordered ${po.quantity})` : ''
        }.`
      );
    },
    [state.purchaseOrders, notify]
  );

  const handleQcFail = useCallback(
    (poId: string) => {
      const po = state.purchaseOrders.find((p) => p.id === poId);
      if (!po) return;
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        purchaseOrders: prev.purchaseOrders.map((item) =>
          item.id === poId ? { ...item, qcStatus: 'Fail' } : item
        ),
      }));
      notify(
        `${po.poNumber} marked QC Fail`,
        'Stock was held and not added to inventory.',
        'warning'
      );
    },
    [state.purchaseOrders, notify]
  );

  // Branch Dispatch Handlers
  const handleCreateDispatch = useCallback(
    (payload: {
      sourceBranch: string;
      destinationBranch: string;
      date: string;
      items: DispatchItem[];
      notes?: string;
    }) => {
      const dispatchNumber = generateDocNumber('DSP', state.dispatches.length);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: [
          {
            id: generateId('DSP'),
            dispatchNumber,
            sourceBranch: payload.sourceBranch,
            destinationBranch: payload.destinationBranch,
            date: payload.date,
            items: payload.items,
            status: 'Pending',
            notes: payload.notes,
          },
          ...prev.dispatches,
        ],
      }));
      notify(
        `Dispatch ${dispatchNumber} created`,
        `${payload.items.length} line item(s) queued for ${payload.destinationBranch}.`
      );
    },
    [state.dispatches.length, notify]
  );

  const handleUpdateDispatch = useCallback(
    (updated: BranchDispatch) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: prev.dispatches.map((d) =>
          d.id === updated.id ? updated : d
        ),
      }));
      notify(`${updated.dispatchNumber} updated`, 'Dispatch record saved.');
    },
    [notify]
  );

  const handleDeleteDispatch = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: prev.dispatches.filter((d) => d.id !== id),
      }));
      notify('Dispatch deleted', undefined, 'info');
    },
    [notify]
  );

  const handleBulkDeleteDispatches = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: prev.dispatches.filter((d) => !set.has(d.id)),
      }));
      notify('Dispatches deleted', `Removed ${ids.length} selected transfer(s).`, 'info');
    },
    [notify]
  );

  const handleUpdateDispatchStatus = useCallback(
    (dispatchId: string, nextStatus: DispatchStatus) => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return;
      const today = getTodayISO();

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: prev.dispatches.map((d) =>
          d.id === dispatchId
            ? {
                ...d,
                status: nextStatus,
                dispatchedDate:
                  nextStatus === 'Dispatched' ? today : d.dispatchedDate,
                receivedDate:
                  nextStatus === 'Received' ? today : d.receivedDate,
              }
            : d
        ),
      }));
      notify(
        `${target.dispatchNumber} marked ${nextStatus}`,
        `Transfer to ${target.destinationBranch} updated.`
      );
    },
    [state.dispatches, notify]
  );

  const handleReceiveDispatch = useCallback(
    (dispatchId: string, receivedItems: DispatchItem[]) => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return;
      const today = getTodayISO();
      const totalRecv = receivedItems.reduce(
        (sum, i) => sum + (i.receivedQuantity ?? i.quantity),
        0
      );
      const totalSent = receivedItems.reduce((sum, i) => sum + i.quantity, 0);

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        dispatches: prev.dispatches.map((d) =>
          d.id === dispatchId
            ? {
                ...d,
                items: receivedItems,
                status: 'Received',
                receivedDate: today,
              }
            : d
        ),
      }));
      notify(
        `${target.dispatchNumber} received`,
        totalRecv !== totalSent
          ? `Received ${totalRecv} of ${totalSent} dispatched units at ${target.destinationBranch}.`
          : `All ${totalRecv} units received at ${target.destinationBranch}.`
      );
    },
    [state.dispatches, notify]
  );

  // Sales Order Handlers
  const handleCreateSO = useCallback(
    (payload: {
      customerName: string;
      customerPhone?: string;
      territory: string;
      date: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      paymentStatus: PaymentStatus;
      notes?: string;
    }) => {
      const prod = state.products.find((p) => p.sku === payload.sku);
      if (!prod) return;
      const today = getTodayISO();
      const soNumber = generateDocNumber('SO', state.salesOrders.length);
      const nextStock = Math.max(0, prod.stock - payload.quantity);

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        salesOrders: [
          {
            id: generateId('SO'),
            soNumber,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            territory: payload.territory,
            date: payload.date,
            sku: prod.sku,
            productName: prod.name,
            quantity: payload.quantity,
            unitPrice: payload.unitPrice,
            paymentStatus: payload.paymentStatus,
            deliveryStatus: 'Pending',
            paidDate: payload.paymentStatus === 'Paid' ? today : undefined,
            notes: payload.notes,
          },
          ...prev.salesOrders,
        ],
        products: prev.products.map((p) =>
          p.sku === prod.sku ? { ...p, stock: nextStock, updatedAt: today } : p
        ),
        stockLogs: [
          {
            id: generateId('LOG'),
            date: today,
            sku: prod.sku,
            productName: prod.name,
            delta: -payload.quantity,
            reason: `Sales Order ${soNumber} created`,
          },
          ...prev.stockLogs,
        ],
      }));
      notify(
        `Sales Order ${soNumber} saved`,
        `${formatMMK(payload.quantity * payload.unitPrice)} · ${payload.quantity} deducted from ${prod.sku}.`,
        nextStock <= prod.reorderLevel ? 'warning' : 'success'
      );
    },
    [state.products, state.salesOrders.length, notify]
  );

  const handleUpdateSO = useCallback(
    (updated: SalesOrder) => {
      let syncedRouteCode: string | undefined;
      setState((prev) => {
        const nextSalesOrders = prev.salesOrders.map((s) =>
          s.id === updated.id ? updated : s
        );
        let nextWayPlans = prev.wayPlans;
        if (updated.deliveryStatus === 'In Transit') {
          const result = ensureSoInWayPlan(prev.wayPlans, updated);
          nextWayPlans = result.wayPlans;
          if (result.added) syncedRouteCode = result.routeCode;
        }
        return {
          ...prev,
          lastUpdated: new Date().toISOString(),
          salesOrders: nextSalesOrders,
          wayPlans: nextWayPlans,
        };
      });
      notify(
        `${updated.soNumber} updated`,
        syncedRouteCode
          ? `Added to Way Plan (${syncedRouteCode}).`
          : 'Sales order saved.'
      );
    },
    [notify]
  );

  const handleDeleteSO = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        salesOrders: prev.salesOrders.filter((s) => s.id !== id),
      }));
      notify('Sales order deleted', undefined, 'info');
    },
    [notify]
  );

  const handleBulkDeleteSOs = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        salesOrders: prev.salesOrders.filter((s) => !set.has(s.id)),
      }));
      notify('Sales orders deleted', `Removed ${ids.length} selected order(s).`, 'info');
    },
    [notify]
  );

  const handleMarkSoPaid = useCallback(
    (soId: string) => {
      const so = state.salesOrders.find((s) => s.id === soId);
      if (!so) return;
      const today = getTodayISO();
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        salesOrders: prev.salesOrders.map((s) =>
          s.id === soId
            ? { ...s, paymentStatus: 'Paid', paidDate: today }
            : s
        ),
      }));
      notify(
        `${so.soNumber} marked Paid`,
        `Collected ${formatMMK(so.quantity * so.unitPrice)} from ${so.customerName}.`
      );
    },
    [state.salesOrders, notify]
  );

  const handleUpdateDeliveryStatus = useCallback(
    (soId: string, deliveryStatus: DeliveryStatus) => {
      const so = state.salesOrders.find((s) => s.id === soId);
      if (!so) return;

      let syncedRouteCode: string | undefined;
      setState((prev) => {
        const updatedSo = { ...so, deliveryStatus };
        let nextWayPlans = prev.wayPlans;
        if (deliveryStatus === 'In Transit') {
          const result = ensureSoInWayPlan(prev.wayPlans, updatedSo);
          nextWayPlans = result.wayPlans;
          if (result.added) syncedRouteCode = result.routeCode;
        }
        return {
          ...prev,
          lastUpdated: new Date().toISOString(),
          salesOrders: prev.salesOrders.map((s) =>
            s.id === soId ? updatedSo : s
          ),
          wayPlans: nextWayPlans,
        };
      });
      notify(
        `${so.soNumber} set to ${deliveryStatus}`,
        deliveryStatus === 'In Transit' && syncedRouteCode
          ? `Added stop to Way Plan ${syncedRouteCode}.`
          : `Delivery status updated to ${deliveryStatus}.`,
        'info'
      );
    },
    [state.salesOrders, notify]
  );

  // Way Plan Handlers
  const handleToggleStop = useCallback(
    (planId: string, stopId: string) => {
      const plan = state.wayPlans.find((w) => w.id === planId);
      if (!plan) return;
      const nowTime = new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const toggledStop = plan.stops.find((s) => s.id === stopId);
      const willComplete = toggledStop ? !toggledStop.completed : false;

      const updatedStops = plan.stops.map((stop) => {
        if (stop.id !== stopId) return stop;
        return {
          ...stop,
          completed: willComplete,
          completedAt: willComplete ? nowTime : undefined,
        };
      });

      const allDone =
        updatedStops.length > 0 && updatedStops.every((s) => s.completed);
      const anyDone = updatedStops.some((s) => s.completed);
      const nextStatus = allDone
        ? 'Completed'
        : anyDone || plan.status === 'In Transit'
        ? 'In Transit'
        : 'Planned';

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: prev.wayPlans.map((w) =>
          w.id === planId
            ? { ...w, stops: updatedStops, status: nextStatus }
            : w
        ),
        salesOrders:
          toggledStop?.soNumber && willComplete
            ? prev.salesOrders.map((so) =>
                so.soNumber === toggledStop.soNumber
                  ? { ...so, deliveryStatus: 'Delivered' }
                  : so
              )
            : prev.salesOrders,
      }));

      if (allDone && plan.status !== 'Completed') {
        notify(
          `Route ${plan.routeCode} completed`,
          `All ${updatedStops.length} delivery stops checked off by ${plan.driverName}.`
        );
      } else if (toggledStop?.soNumber && willComplete) {
        notify(
          `${toggledStop.soNumber} delivered`,
          `Stop checked off in ${plan.routeCode}.`
        );
      }
    },
    [state.wayPlans, notify]
  );

  const handleStartRoute = useCallback(
    (planId: string) => {
      const plan = state.wayPlans.find((w) => w.id === planId);
      if (!plan) return;
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: prev.wayPlans.map((w) =>
          w.id === planId ? { ...w, status: 'In Transit' } : w
        ),
      }));
      notify(
        `Route ${plan.routeCode} started`,
        `${plan.driverName} is now In Transit.`,
        'info'
      );
    },
    [state.wayPlans, notify]
  );

  const handleCreateWayPlan = useCallback(
    (payload: {
      driverName: string;
      vehicle: string;
      territory: string;
      date: string;
      notes?: string;
      stops: { stopName: string; address: string; contact?: string }[];
    }) => {
      const codePrefix = payload.territory.slice(0, 3).toUpperCase();
      const routeCode = `RT-${codePrefix}-${String(
        state.wayPlans.length + 1
      ).padStart(3, '0')}`;

      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: [
          {
            id: generateId('WP'),
            routeCode,
            driverName: payload.driverName,
            vehicle: payload.vehicle,
            territory: payload.territory,
            date: payload.date,
            status: 'Planned',
            notes: payload.notes,
            stops: payload.stops.map((s) => ({
              id: generateId('ST'),
              stopName: s.stopName,
              address: s.address,
              contact: s.contact,
              completed: false,
            })),
          },
          ...prev.wayPlans,
        ],
      }));
      notify(
        `Way Plan ${routeCode} created`,
        `${payload.stops.length} stops assigned to ${payload.driverName}.`
      );
    },
    [state.wayPlans.length, notify]
  );

  const handleUpdateWayPlan = useCallback(
    (updated: WayPlan) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: prev.wayPlans.map((w) =>
          w.id === updated.id ? updated : w
        ),
      }));
      notify(`${updated.routeCode} updated`, 'Way plan saved.');
    },
    [notify]
  );

  const handleDeleteWayPlan = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: prev.wayPlans.filter((w) => w.id !== id),
      }));
      notify('Way plan deleted', undefined, 'info');
    },
    [notify]
  );

  const handleBulkDeleteWayPlans = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        wayPlans: prev.wayPlans.filter((w) => !set.has(w.id)),
      }));
      notify('Way plans deleted', `Removed ${ids.length} selected route(s).`, 'info');
    },
    [notify]
  );

  // Expenses Handlers
  const handleCreateExpense = useCallback(
    (payload: {
      category: ExpenseCategory;
      amount: number;
      date: string;
      paymentMethod: PaymentMethod;
      reference?: string;
      notes: string;
    }) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        expenses: [
          {
            id: generateId('EXP'),
            ...payload,
          },
          ...prev.expenses,
        ],
      }));
      notify(
        'Expense logged',
        `${payload.category} · ${formatMMK(payload.amount)} via ${payload.paymentMethod}.`
      );
    },
    [notify]
  );

  const handleUpdateExpense = useCallback(
    (updated: Expense) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        expenses: prev.expenses.map((e) =>
          e.id === updated.id ? updated : e
        ),
      }));
      notify('Expense updated', `${updated.category} · ${formatMMK(updated.amount)}`);
    },
    [notify]
  );

  const handleDeleteExpense = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      notify('Expense removed', 'Record deleted from ledger.', 'info');
    },
    [notify]
  );

  const handleBulkDeleteExpenses = useCallback(
    (ids: string[]) => {
      const set = new Set(ids);
      setState((prev) => ({
        ...prev,
        lastUpdated: new Date().toISOString(),
        expenses: prev.expenses.filter((e) => !set.has(e.id)),
      }));
      notify('Expenses deleted', `Removed ${ids.length} selected entry(s).`, 'info');
    },
    [notify]
  );

  // Clear / Demo / Export / Backup Handlers
  const handleClearAllData = useCallback(() => {
    const empty = activeAdapter.reset(createEmptyState());
    setState(empty);
    notify('All data cleared', 'Workspace is now empty and ready for your records.', 'info');
  }, [notify]);

  const handleLoadDemoData = useCallback(() => {
    const fresh = activeAdapter.reset(createSeedData());
    setState(fresh);
    notify('Sample data loaded', 'You can edit or bulk delete any records anytime.', 'info');
  }, [notify]);

  const handleExportExcelAll = useCallback(() => {
    exportAllToExcel(state);
    notify('Excel file exported', 'Downloaded multi-sheet .xlsx workbook.');
  }, [state, notify]);

  const handleExportBackup = useCallback(() => {
    exportErpBackupJson(state);
    notify('Backup exported', 'Downloaded JSON snapshot of all ERP records.');
  }, [state, notify]);

  const handleImportBackup = useCallback(
    (raw: string) => {
      const parsed = parseErpBackupJson(raw);
      if (!parsed) {
        notify(
          'Import failed',
          'Selected file is not a valid TradeLedger JSON backup.',
          'error'
        );
        return;
      }
      setState(parsed);
      notify(
        'Backup restored',
        `Loaded ${parsed.products.length} products and ${parsed.salesOrders.length} sales orders.`
      );
    },
    [notify]
  );

  const openNewSO = useCallback(
    (prefillCustomer?: { name: string; phone?: string; territory: string }) => {
      setEditingOrder(null);
      setSoPrefillCustomer(prefillCustomer || null);
      setSoModalOpen(true);
    },
    []
  );

  const openEditSO = useCallback((order: SalesOrder) => {
    setSoPrefillCustomer(null);
    setEditingOrder(order);
    setSoModalOpen(true);
  }, []);

  const openNewExpense = useCallback(() => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  }, []);

  const openEditExpense = useCallback((exp: Expense) => {
    setEditingExpense(exp);
    setExpenseModalOpen(true);
  }, []);

  const handleQuickRestock = useCallback((product: Product) => {
    setPoPrefillSku(product.sku);
    setActiveSection('procurement');
  }, []);

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      lowStockCount={lowStockCount}
      pendingPoCount={pendingPoCount}
      unpaidSoCount={unpaidSoCount}
      onQuickNewSO={() => openNewSO()}
      onQuickNewExpense={openNewExpense}
      onClearAllData={handleClearAllData}
      onLoadDemoData={handleLoadDemoData}
      onExportExcelAll={handleExportExcelAll}
      onExportBackup={handleExportBackup}
      onImportBackup={handleImportBackup}
      storageLabel={activeAdapter.label}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          products={state.products}
          purchaseOrders={state.purchaseOrders}
          dispatches={state.dispatches}
          salesOrders={state.salesOrders}
          wayPlans={state.wayPlans}
          expenses={state.expenses}
          onNavigate={setActiveSection}
          onQuickRestock={handleQuickRestock}
          onOpenNewSO={() => openNewSO()}
          onOpenNewExpense={openNewExpense}
        />
      )}

      {activeSection === 'inventory' && (
        <InventoryView
          products={state.products}
          stockLogs={state.stockLogs}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onBulkDeleteProducts={handleBulkDeleteProducts}
          onAdjustStock={handleAdjustStock}
        />
      )}

      {activeSection === 'procurement' && (
        <ProcurementView
          purchaseOrders={state.purchaseOrders}
          products={state.products}
          prefillSku={poPrefillSku}
          onClearPrefill={() => setPoPrefillSku(null)}
          onCreatePO={handleCreatePO}
          onUpdatePO={handleUpdatePO}
          onDeletePO={handleDeletePO}
          onBulkDeletePOs={handleBulkDeletePOs}
          onQcPassAndReceive={handleQcPassAndReceive}
          onQcFail={handleQcFail}
        />
      )}

      {activeSection === 'dispatch' && (
        <DispatchView
          dispatches={state.dispatches}
          products={state.products}
          onCreateDispatch={handleCreateDispatch}
          onUpdateDispatch={handleUpdateDispatch}
          onDeleteDispatch={handleDeleteDispatch}
          onBulkDeleteDispatches={handleBulkDeleteDispatches}
          onUpdateStatus={handleUpdateDispatchStatus}
          onReceiveDispatch={handleReceiveDispatch}
        />
      )}

      {activeSection === 'sales' && (
        <SalesView
          salesOrders={state.salesOrders}
          onOpenNewSO={openNewSO}
          onEditSO={openEditSO}
          onDeleteSO={handleDeleteSO}
          onBulkDeleteSOs={handleBulkDeleteSOs}
          onMarkPaid={handleMarkSoPaid}
          onUpdateDeliveryStatus={handleUpdateDeliveryStatus}
        />
      )}

      {activeSection === 'wayplan' && (
        <WayPlanView
          wayPlans={state.wayPlans}
          onToggleStop={handleToggleStop}
          onStartRoute={handleStartRoute}
          onCreateWayPlan={handleCreateWayPlan}
          onUpdateWayPlan={handleUpdateWayPlan}
          onDeleteWayPlan={handleDeleteWayPlan}
          onBulkDeleteWayPlans={handleBulkDeleteWayPlans}
        />
      )}

      {activeSection === 'expenses' && (
        <ExpensesView
          expenses={state.expenses}
          onOpenNewExpense={openNewExpense}
          onEditExpense={openEditExpense}
          onDeleteExpense={handleDeleteExpense}
          onBulkDeleteExpenses={handleBulkDeleteExpenses}
        />
      )}

      {/* Global Quick Modals */}
      <CreateSoModal
        open={soModalOpen}
        onClose={() => {
          setSoModalOpen(false);
          setEditingOrder(null);
        }}
        products={state.products}
        existingCustomers={existingCustomers}
        prefillCustomer={soPrefillCustomer}
        editingOrder={editingOrder}
        onCreateSO={handleCreateSO}
        onUpdateSO={handleUpdateSO}
      />

      <CreateExpenseModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        editingExpense={editingExpense}
        onCreateExpense={handleCreateExpense}
        onUpdateExpense={handleUpdateExpense}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
}
