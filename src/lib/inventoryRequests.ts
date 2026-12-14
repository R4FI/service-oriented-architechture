/**
 * Inventory requests (procurement service, "Inventory Requests" section of the API guide).
 *
 * A worker asks for stock for one of their ACCEPTED / IN_PROGRESS assignments. An admin approves
 * it (stock is issued, `checkedOut` goes up), then records what comes back (`return`) and writes
 * off anything lost or damaged (`write-off`).
 */
import { api, type Pagination, type QueryValue } from "./api";

export const REQUEST_STATUSES = [
  "PENDING",
  "APPROVING",
  "ISSUED",
  "PARTIALLY_RETURNED",
  "RETURNED",
  "CLOSED_WITH_LOSS",
  "REJECTED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type Tone = "success" | "warning" | "danger" | "info" | "muted" | "brand";

export const REQUEST_STATUS_TONE: Record<RequestStatus, Tone> = {
  PENDING: "warning",
  APPROVING: "info",
  ISSUED: "brand",
  PARTIALLY_RETURNED: "info",
  RETURNED: "success",
  CLOSED_WITH_LOSS: "danger",
  REJECTED: "danger",
  CANCELLED: "muted",
};

export function requestStatusTone(status: string): Tone {
  return REQUEST_STATUS_TONE[status as RequestStatus] ?? "muted";
}

/** Quantities are formatted with the item's unit, e.g. "5 lengths". */
export interface RequestLine {
  itemId: number;
  name: string;
  sku: string;
  requested: string;
  issued: string;
  returned: string;
  lost: string;
  damaged: string;
  outstanding: string;
}

export interface InventoryRequest {
  requestId: string;
  workerId: string;
  assignmentId: string;
  workOrderId: string;
  status: RequestStatus;
  version: number;
  note?: string | null;
  decisionNote?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
  cancelledAt?: string | null;
  closedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  lines: RequestLine[];
}

export interface RequestList {
  requests: InventoryRequest[];
  pagination: Pagination;
}

export interface LineInput {
  itemId: number;
  quantity: number;
}

export interface WriteOffLineInput extends LineInput {
  outcome: "LOST" | "DAMAGED";
  note?: string;
}

/** Leading integer of a formatted quantity: "5 lengths" → 5, "0 coils" → 0. */
export function qty(formatted: string | number | null | undefined): number {
  if (typeof formatted === "number") return formatted;
  const n = parseInt(String(formatted ?? "").replace(/,/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

/** Unit of a formatted quantity: "5 lengths" → "lengths". */
export function unitOf(formatted: string | null | undefined): string {
  return String(formatted ?? "")
    .replace(/^[\d.,\s-]+/, "")
    .trim();
}

export const canCancel = (r: Pick<InventoryRequest, "status">) => r.status === "PENDING";
export const canDecide = (r: Pick<InventoryRequest, "status">) => r.status === "PENDING";
export const hasOutstanding = (r: Pick<InventoryRequest, "status">) =>
  r.status === "ISSUED" || r.status === "PARTIALLY_RETURNED";

export interface RequestFilters {
  status?: RequestStatus | "All" | "";
  workerId?: string;
  assignmentId?: string;
  itemId?: number;
  page?: number;
  limit?: number;
}

function toQuery(f: RequestFilters): Record<string, QueryValue> {
  return {
    status: f.status && f.status !== "All" ? f.status : undefined,
    workerId: f.workerId,
    assignmentId: f.assignmentId,
    itemId: f.itemId,
    page: f.page,
    limit: f.limit,
  };
}

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});
const path = (id: string) => `/inventory-requests/${encodeURIComponent(id)}`;

/* ---------------------------------------- Worker + admin ---------------------------------- */

export interface CreateRequestInput {
  assignmentId: string;
  lines: LineInput[];
  note?: string;
  /** ADMIN only, required when an admin creates a request on a worker's behalf. */
  workerId?: string;
}

export function createInventoryRequest(input: CreateRequestInput) {
  const body: Record<string, unknown> = { assignmentId: input.assignmentId, lines: input.lines };
  if (input.note?.trim()) body["note"] = input.note.trim();
  if (input.workerId) body["workerId"] = input.workerId;
  return api<InventoryRequest>("/inventory-requests", { method: "POST", body });
}

export function listMyRequests(filters: RequestFilters = {}, signal?: AbortSignal) {
  const { workerId: _ignored, ...rest } = filters;
  return api<RequestList>("/me/inventory-requests", {
    query: toQuery(rest),
    ...withSignal(signal),
  });
}

export interface CheckedOutItem {
  itemId: number;
  name: string;
  sku: string;
  quantity: string;
  requests: Array<{
    requestId: string;
    assignmentId: string;
    workOrderId: string;
    quantity: string;
    since: string;
  }>;
}

export function listMyCheckedOut(signal?: AbortSignal) {
  return api<{ items: CheckedOutItem[] }>("/me/checked-out", withSignal(signal));
}

export function getInventoryRequest(requestId: string, signal?: AbortSignal) {
  return api<InventoryRequest>(path(requestId), withSignal(signal));
}

export function cancelInventoryRequest(requestId: string) {
  return api<InventoryRequest>(`${path(requestId)}/cancel`, { method: "POST" });
}

/* ---------------------------------------- Admin only -------------------------------------- */

export function listInventoryRequests(filters: RequestFilters = {}, signal?: AbortSignal) {
  return api<RequestList>("/inventory-requests", {
    query: toQuery(filters),
    ...withSignal(signal),
  });
}

const noteBody = (note?: string) => (note?.trim() ? { note: note.trim() } : {});

/** `lines` overrides the approved quantity for those items; unlisted items are approved in full. */
export function approveInventoryRequest(requestId: string, lines?: LineInput[], note?: string) {
  const body: Record<string, unknown> = noteBody(note);
  if (lines?.length) body["lines"] = lines;
  return api<InventoryRequest>(`${path(requestId)}/approve`, { method: "POST", body });
}

export function rejectInventoryRequest(requestId: string, note?: string) {
  return api<InventoryRequest>(`${path(requestId)}/reject`, {
    method: "POST",
    body: noteBody(note),
  });
}

export function returnInventory(requestId: string, lines: LineInput[], note?: string) {
  return api<InventoryRequest>(`${path(requestId)}/return`, {
    method: "POST",
    body: { lines, ...noteBody(note) },
  });
}

export function writeOffInventory(requestId: string, lines: WriteOffLineInput[]) {
  const clean = lines.map((l) => {
    const line: Record<string, unknown> = {
      itemId: l.itemId,
      quantity: l.quantity,
      outcome: l.outcome,
    };
    if (l.note?.trim()) line["note"] = l.note.trim();
    return line;
  });
  return api<InventoryRequest>(`${path(requestId)}/write-off`, {
    method: "POST",
    body: { lines: clean },
  });
}

export function reconcileInventory() {
  return api<{ itemsAdjusted: number; requestsUnstuck: number }>("/inventory-requests/reconcile", {
    method: "POST",
  });
}

/** Assignments a request can be made for. */
export const REQUESTABLE_ASSIGNMENT_STATUSES = new Set(["ACCEPTED", "IN_PROGRESS"]);
