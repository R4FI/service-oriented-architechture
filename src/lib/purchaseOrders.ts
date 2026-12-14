/**
 * Purchase orders (ADMIN only). See NEW_API_FRONTENDS.md §2.
 *
 * Status flow:
 *   draft → submitted → approved → (partially_received →) received → invoiced
 * submitted/approved/invoiced are set with PATCH /:id/status; partially_received/received are set
 * automatically by POST /:id/receipts.
 */
import { api, type Pagination } from "./api";

export type PurchaseOrderStatus =
  "draft" | "submitted" | "approved" | "partially_received" | "received" | "invoiced";

/** Filter labels accepted by GET /purchase-orders?status=… */
export const STATUS_FILTERS = [
  "All",
  "Draft",
  "Submitted",
  "Approved",
  "Partially Received",
  "Received",
  "Invoiced",
] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const DATE_RANGES = ["All Time", "This Month", "This Week"] as const;
export type DateRange = (typeof DATE_RANGES)[number];

export interface PurchaseOrderSummary {
  id: string;
  supplierId: string;
  supplierName: string | null;
  status: PurchaseOrderStatus;
  totalAmount: number;
  lineItems: number;
  requestedDeliveryDate: string;
  createdAt: string;
}

export interface PurchaseOrderList {
  purchaseOrders: PurchaseOrderSummary[];
  stats: {
    totalPendingOrders: number;
    totalPoPipeline: string;
    averageLeadTime: string;
  };
  pagination: Pagination;
}

export interface PurchaseOrderLine {
  id: number;
  itemId: number;
  itemName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  quantityReceived: number;
  quantityAccepted: number;
}

export interface PurchaseOrderHistoryEntry {
  status: string;
  timestamp: string;
  actor?: string | null;
  note?: string | null;
}

export interface PurchaseOrderDetail {
  id: string;
  supplierId: string;
  supplierName: string | null;
  supplierContact: string | null;
  status: PurchaseOrderStatus;
  totalAmount: number;
  createdAt: string;
  requestedDeliveryDate: string;
  receivedAt: string | null;
  lines: PurchaseOrderLine[];
  history: PurchaseOrderHistoryEntry[];
}

export interface ListParams {
  status?: StatusFilter;
  dateRange?: DateRange;
  supplier?: string;
  page?: number;
  limit?: number;
}

export function listPurchaseOrders(params: ListParams = {}, signal?: AbortSignal) {
  return api<PurchaseOrderList>("/purchase-orders", {
    query: {
      // "All" / "All Time" are the backend defaults; leaving them out keeps URLs clean.
      status: params.status && params.status !== "All" ? params.status : undefined,
      dateRange: params.dateRange && params.dateRange !== "All Time" ? params.dateRange : undefined,
      supplier: params.supplier,
      page: params.page,
      limit: params.limit,
    },
    ...(signal ? { signal } : {}),
  });
}

export function getPurchaseOrder(orderId: string, signal?: AbortSignal) {
  return api<PurchaseOrderDetail>(`/purchase-orders/${encodeURIComponent(orderId)}`, {
    ...(signal ? { signal } : {}),
  });
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  supplierName?: string;
  supplierContact?: string;
  /** ISO date string. */
  requestedDeliveryDate: string;
  lines: Array<{ itemId: number; quantity: number; unitPrice: number }>;
}

export interface CreatedPurchaseOrder {
  id: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  totalAmount: number;
  createdAt: string;
}

export function createPurchaseOrder(input: CreatePurchaseOrderInput) {
  const body: Record<string, unknown> = {
    supplierId: input.supplierId.trim(),
    requestedDeliveryDate: input.requestedDeliveryDate,
    lines: input.lines,
  };
  if (input.supplierName?.trim()) body["supplierName"] = input.supplierName.trim();
  if (input.supplierContact?.trim()) body["supplierContact"] = input.supplierContact.trim();
  return api<CreatedPurchaseOrder>("/purchase-orders", { method: "POST", body });
}

export type StatusAction = "submitted" | "approved" | "invoiced";

export function updatePurchaseOrderStatus(orderId: string, status: StatusAction, note?: string) {
  const body: Record<string, unknown> = { status };
  if (note?.trim()) body["note"] = note.trim();
  return api<{ id: string; previousStatus: PurchaseOrderStatus; status: PurchaseOrderStatus }>(
    `/purchase-orders/${encodeURIComponent(orderId)}/status`,
    { method: "PATCH", body },
  );
}

export interface ReceiptLineInput {
  itemId: number;
  quantityReceived: number;
  quantityAccepted: number;
  notes?: string;
}

export interface ReceiptResult {
  purchaseOrderId: string;
  status: PurchaseOrderStatus;
  itemsReceived: number;
  movementsGenerated: number;
  inventoryUpdated: boolean;
  receivedAt: string;
}

export class ReceiptValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReceiptValidationError";
  }
}

/**
 * Builds the receipts body: lines with nothing received are left out, notes are trimmed, and
 * accepted may not exceed received. Throws ReceiptValidationError for invalid input.
 */
export function buildReceiptBody(lines: ReceiptLineInput[], receiverName?: string) {
  const receivedLines = lines
    .filter((l) => l.quantityReceived > 0)
    .map((l) => {
      if (l.quantityAccepted < 0 || l.quantityAccepted > l.quantityReceived) {
        throw new ReceiptValidationError(
          `Item ${l.itemId}: accepted quantity must be between 0 and the quantity received.`,
        );
      }
      const line: Record<string, unknown> = {
        itemId: l.itemId,
        quantityReceived: l.quantityReceived,
        quantityAccepted: l.quantityAccepted,
      };
      if (l.notes?.trim()) line["notes"] = l.notes.trim();
      return line;
    });
  if (receivedLines.length === 0) {
    throw new ReceiptValidationError("Enter a received quantity for at least one line.");
  }
  const body: Record<string, unknown> = { receivedLines };
  if (receiverName?.trim()) body["receiverName"] = receiverName.trim();
  return body;
}

export function receivePurchaseOrder(
  orderId: string,
  lines: ReceiptLineInput[],
  receiverName?: string,
) {
  const body = buildReceiptBody(lines, receiverName);
  return api<ReceiptResult>(`/purchase-orders/${encodeURIComponent(orderId)}/receipts`, {
    method: "POST",
    body,
  });
}

/** What the drawer offers next for a given status. */
export function nextAction(
  status: PurchaseOrderStatus,
):
  | { kind: "status"; status: StatusAction; label: string }
  | { kind: "receive"; label: string }
  | null {
  switch (status) {
    case "draft":
      return { kind: "status", status: "submitted", label: "Submit" };
    case "submitted":
      return { kind: "status", status: "approved", label: "Approve" };
    case "approved":
    case "partially_received":
      return { kind: "receive", label: "Receive delivery" };
    case "received":
      return { kind: "status", status: "invoiced", label: "Mark invoiced" };
    default:
      return null;
  }
}
