export type NavSection =
  | 'dashboard'
  | 'inventory'
  | 'procurement'
  | 'dispatch'
  | 'sales'
  | 'wayplan'
  | 'expenses';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  branch: string;
  unit: string;
  stock: number;
  reorderLevel: number;
  costPrice: number;
  sellingPrice: number;
  updatedAt: string;
}

export type PoStatus = 'Ordered' | 'Received';
export type QcStatus = 'Pending' | 'Pass' | 'Fail';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  poDate: string;
  sku: string;
  productName: string;
  quantity: number;
  unitCost: number;
  status: PoStatus;
  qcStatus: QcStatus;
  receivedQuantity?: number;
  receivedDate?: string;
  notes?: string;
}

export type DispatchStatus = 'Pending' | 'Dispatched' | 'Received';

export interface DispatchItem {
  sku: string;
  productName: string;
  quantity: number;
  receivedQuantity?: number;
}

export interface BranchDispatch {
  id: string;
  dispatchNumber: string;
  sourceBranch: string;
  destinationBranch: string;
  date: string;
  items: DispatchItem[];
  status: DispatchStatus;
  dispatchedDate?: string;
  receivedDate?: string;
  notes?: string;
}

export type PaymentStatus = 'Unpaid' | 'Paid';
export type DeliveryStatus = 'Pending' | 'In Transit' | 'Delivered';

export interface SalesOrder {
  id: string;
  soNumber: string;
  customerName: string;
  customerPhone?: string;
  territory: string;
  date: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  paidDate?: string;
  notes?: string;
}

export type WayPlanStatus = 'Planned' | 'In Transit' | 'Completed';

export interface RouteStop {
  id: string;
  stopName: string;
  address: string;
  contact?: string;
  soNumber?: string;
  completed: boolean;
  completedAt?: string;
}

export interface WayPlan {
  id: string;
  routeCode: string;
  driverName: string;
  vehicle: string;
  territory: string;
  date: string;
  status: WayPlanStatus;
  stops: RouteStop[];
  notes?: string;
}

export type ExpenseCategory =
  | 'Fuel'
  | 'Transport'
  | 'Office Supplies'
  | 'Warehouse'
  | 'Other';

export type PaymentMethod =
  | 'KBZPay'
  | 'WavePay'
  | 'Cash'
  | 'Bank Transfer'
  | 'AYAPay';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  reference?: string;
  notes: string;
}

export interface StockAdjustmentLog {
  id: string;
  date: string;
  sku: string;
  productName: string;
  delta: number;
  reason: string;
}

export interface ErpState {
  version: number;
  currency: 'MMK';
  lastUpdated: string;
  products: Product[];
  purchaseOrders: PurchaseOrder[];
  dispatches: BranchDispatch[];
  salesOrders: SalesOrder[];
  wayPlans: WayPlan[];
  expenses: Expense[];
  stockLogs: StockAdjustmentLog[];
}

export type StorageProviderName = 'localStorage' | 'googleSheets' | 'supabase' | 'restApi';

export interface ErpDataAdapter {
  provider: StorageProviderName;
  label: string;
  load: () => ErpState | null;
  save: (state: ErpState) => void;
  reset: (seed: ErpState) => ErpState;
}

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
}

export const BRANCH_OPTIONS = [
  'Yangon HQ',
  'Mandalay Hub',
  'Naypyitaw Branch',
  'Taunggyi Depot',
  'Pathein Outlet',
] as const;

export const CATEGORY_OPTIONS = [
  'Electrical',
  'FMCG Beverage',
  'Hardware Tools',
  'Packaging',
  'Solar & Power',
  'Household',
] as const;

export const TERRITORY_OPTIONS = [
  'Yangon East',
  'Yangon West',
  'Mandalay North',
  'Mandalay Central',
  'Naypyitaw Metro',
  'Shan South',
  'Ayeyarwady',
] as const;

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Fuel',
  'Transport',
  'Office Supplies',
  'Warehouse',
  'Other',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'KBZPay',
  'WavePay',
  'Cash',
  'Bank Transfer',
  'AYAPay',
];
