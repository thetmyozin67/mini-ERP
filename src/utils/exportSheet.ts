import * as XLSX from 'xlsx';
import { ErpState } from '../types/erp';

function getStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Exports all Mini-ERP modules into a single multi-sheet .xlsx workbook
 * compatible with Microsoft Excel and Google Sheets.
 */
export function exportAllToExcel(state: ErpState): void {
  const wb = XLSX.utils.book_new();

  const inventoryRows = state.products.map((p) => ({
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
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      inventoryRows.length > 0 ? inventoryRows : [{ Info: 'No inventory records' }]
    ),
    'Inventory'
  );

  const poRows = state.purchaseOrders.map((po) => ({
    'PO Number': po.poNumber,
    Date: po.poDate,
    Supplier: po.supplierName,
    SKU: po.sku,
    'Product Name': po.productName,
    Quantity: po.quantity,
    'Received Qty': po.receivedQuantity ?? (po.status === 'Received' ? po.quantity : ''),
    'Unit Cost (MMK)': po.unitCost,
    'Total Cost (MMK)': po.quantity * po.unitCost,
    Status: po.status,
    'QC Status': po.qcStatus,
    'Received Date': po.receivedDate || '',
    Notes: po.notes || '',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      poRows.length > 0 ? poRows : [{ Info: 'No purchase orders' }]
    ),
    'Procurement_PO'
  );

  const dispatchRows = state.dispatches.map((d) => ({
    'Dispatch No': d.dispatchNumber,
    Date: d.date,
    'Source Branch': d.sourceBranch,
    'Destination Branch': d.destinationBranch,
    Items: d.items
      .map((i) => {
        const recvPart =
          i.receivedQuantity !== undefined && i.receivedQuantity !== i.quantity
            ? ` (recv ${i.receivedQuantity})`
            : '';
        return `${i.sku} (${i.productName}) x${i.quantity}${recvPart}`;
      })
      .join('; '),
    'Total Qty': d.items.reduce((sum, i) => sum + i.quantity, 0),
    'Received Qty':
      d.status === 'Received'
        ? d.items.reduce((sum, i) => sum + (i.receivedQuantity ?? i.quantity), 0)
        : '',
    Status: d.status,
    'Dispatched Date': d.dispatchedDate || '',
    'Received Date': d.receivedDate || '',
    Notes: d.notes || '',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      dispatchRows.length > 0 ? dispatchRows : [{ Info: 'No dispatch records' }]
    ),
    'Branch_Dispatch'
  );

  const soRows = state.salesOrders.map((so) => ({
    'SO Number': so.soNumber,
    Date: so.date,
    Customer: so.customerName,
    Phone: so.customerPhone || '',
    Territory: so.territory,
    SKU: so.sku,
    'Product Name': so.productName,
    Quantity: so.quantity,
    'Unit Price (MMK)': so.unitPrice,
    'Total (MMK)': so.quantity * so.unitPrice,
    'Payment Status': so.paymentStatus,
    'Paid Date': so.paidDate || '',
    'Delivery Status': so.deliveryStatus,
    Notes: so.notes || '',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      soRows.length > 0 ? soRows : [{ Info: 'No sales orders' }]
    ),
    'Sales_Orders'
  );

  const wayPlanRows = state.wayPlans.flatMap((wp) =>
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
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      wayPlanRows.length > 0 ? wayPlanRows : [{ Info: 'No way plans' }]
    ),
    'Way_Plans'
  );

  const expenseRows = state.expenses.map((exp) => ({
    Date: exp.date,
    Category: exp.category,
    'Amount (MMK)': exp.amount,
    'Payment Method': exp.paymentMethod,
    Reference: exp.reference || '',
    Notes: exp.notes,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      expenseRows.length > 0 ? expenseRows : [{ Info: 'No expenses' }]
    ),
    'Expenses'
  );

  const logRows = state.stockLogs.map((l) => ({
    Date: l.date,
    SKU: l.sku,
    'Product Name': l.productName,
    Change: l.delta,
    Reason: l.reason,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      logRows.length > 0 ? logRows : [{ Info: 'No stock movements' }]
    ),
    'Stock_Logs'
  );

  XLSX.writeFile(wb, `TradeLedger-Full-Export-${getStamp()}.xlsx`);
}

/**
 * Exports a single module dataset as an .xlsx spreadsheet file.
 */
export function exportRowsToExcel(
  sheetName: string,
  rows: Record<string, string | number>[],
  filePrefix: string
): void {
  const wb = XLSX.utils.book_new();
  const safeRows = rows.length > 0 ? rows : [{ Info: 'No records' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filePrefix}-${getStamp()}.xlsx`);
}

/**
 * Exports a single module dataset as a UTF-8 CSV file (with BOM for Excel/Burmese compatibility).
 */
export function exportRowsToCsv(
  rows: Record<string, string | number>[],
  filePrefix: string
): void {
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ Info: 'No records' }]
  );
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([`\uFEFF${csv}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filePrefix}-${getStamp()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
