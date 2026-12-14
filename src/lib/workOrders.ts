/**
 * Work-order lifecycle (assignment lifecycle guide): decline, cancel assignment, complete →
 * admin review, status PATCH and delete summaries.
 *
 * Use the /work-orders/:id/... routes, never /assignments/:id/cancel or /reject: those only
 * touch the assignment and leave the work order pointing at the worker.
 */
import { ApiError, api } from "./api";

export const WORK_ORDER_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "PAUSED",
  "AWAITING_REVIEW",
  "COMPLETED",
  "CANCELLED",
] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export interface LastAssignmentOutcome {
  status: "REJECTED" | "CANCELLED";
  workerId: string;
  reason?: string | null;
  at: string;
}

/** GET /work-orders items, GET /tasks items and GET /work-orders/:id. */
export interface WorkOrderView {
  workOrderId: string;
  projectId: string;
  title: string;
  priority: string;
  status: WorkOrderStatus;
  dueAt: string | null;
  requiredSkills: string[];
  version?: number;
  dispatchedWorkerId?: string | null;
  completionNotes?: string | null;
  evidenceRefs?: string[];
  submittedForReviewAt?: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  lastAssignmentOutcome?: LastAssignmentOutcome | null;
}

export interface WorkOrderPage {
  items: WorkOrderView[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

const wo = (id: string) => `/work-orders/${encodeURIComponent(id)}`;
const reasonBody = (reason?: string) => (reason?.trim() ? { reason: reason.trim() } : {});

export function listWorkOrders(
  query: { status?: string; priority?: string; page?: number; pageSize?: number },
  signal?: AbortSignal,
) {
  return api<WorkOrderPage>("/work-orders", { query, ...(signal ? { signal } : {}) });
}

export function getWorkOrder(id: string, signal?: AbortSignal) {
  return api<WorkOrderView>(wo(id), signal ? { signal } : {});
}

/* ----------------------------------------- Worker ----------------------------------------- */

/** Only while the assignment is PENDING_ACCEPTANCE. Retry-safe. */
export function declineWorkOrder(id: string, reason?: string) {
  return api<WorkOrderView>(`${wo(id)}/decline`, { method: "POST", body: reasonBody(reason) });
}

export interface CompleteInput {
  completionNotes: string;
  evidenceRefs?: string[];
}

export interface CompleteResult {
  workOrderId: string;
  status: "AWAITING_REVIEW" | "COMPLETED";
  completionNotes: string;
  evidenceRefs: string[];
  submittedForReviewAt?: string;
  completedAt?: string;
}

/** Worker: sends the job to admin review. Admin: completes directly (no review). */
export function completeWorkOrder(id: string, input: CompleteInput) {
  const body: Record<string, unknown> = { completionNotes: input.completionNotes.trim() };
  const refs = (input.evidenceRefs ?? []).map((r) => r.trim()).filter(Boolean);
  if (refs.length) body["evidenceRefs"] = refs;
  return api<CompleteResult>(`${wo(id)}/complete`, { method: "POST", body });
}

/**
 * The job was cancelled, declined, deleted or closed under the worker (guide §4.4): a 403/404 on
 * /updates or /complete, or the 400 for a cancelled/completed work order.
 */
export function isJobGone(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 403 || err.status === 404) return true;
  return err.status === 400 && /cannot be completed/i.test(err.message);
}

/* ----------------------------------------- Admin ------------------------------------------ */

/** Only while the assignment is PENDING_ACCEPTANCE or ACCEPTED. Work order goes back to OPEN. */
export function cancelAssignment(id: string, reason?: string) {
  return api<WorkOrderView>(`${wo(id)}/cancel-assignment`, {
    method: "POST",
    body: reasonBody(reason),
  });
}

export type ReviewAction = "approve" | "send_back";

export function reviewWorkOrder(id: string, action: ReviewAction, note?: string) {
  const body: Record<string, unknown> = { action };
  if (note?.trim()) body["note"] = note.trim();
  return api<{
    workOrderId: string;
    status: "COMPLETED" | "IN_PROGRESS";
    reviewedAt: string;
    reviewedBy: string;
    reviewNote?: string | null;
  }>(`${wo(id)}/review`, { method: "POST", body });
}

/** Statuses an admin may PATCH to. COMPLETED/AWAITING_REVIEW go through /complete and /review. */
export const PATCHABLE_STATUSES = ["OPEN", "IN_PROGRESS", "PAUSED", "CANCELLED"] as const;
export type PatchableStatus = (typeof PATCHABLE_STATUSES)[number];

export function updateWorkOrderStatus(
  id: string,
  status: PatchableStatus,
  reason?: string,
  expectedVersion?: number,
) {
  const body: Record<string, unknown> = { status, ...reasonBody(reason) };
  if (typeof expectedVersion === "number") body["expectedVersion"] = expectedVersion;
  return api<WorkOrderView>(`${wo(id)}/status`, { method: "PATCH", body });
}

export interface DeleteSummary {
  success: boolean;
  message: string;
  cancelledAssignments?: number;
  openInventoryRequests?: string[];
  deletedWorkOrders?: number;
}

export function deleteWorkOrder(id: string) {
  return api<DeleteSummary>(wo(id), { method: "DELETE" });
}

/* ----------------------------------------- Helpers ---------------------------------------- */

export const isFinalWorkOrder = (s: string) => s === "COMPLETED" || s === "CANCELLED";

/** Statuses an admin can move this work order to with PATCH (never the current one). */
export function patchTargets(status: string): PatchableStatus[] {
  if (isFinalWorkOrder(status) || status === "AWAITING_REVIEW") return [];
  return PATCHABLE_STATUSES.filter((s) => s !== status);
}

/** "Declined by Sam: too far" / "Assignment cancelled: customer postponed". */
export function outcomeText(
  outcome: LastAssignmentOutcome,
  workerName: (id: string) => string,
): string {
  const reason = outcome.reason?.trim() ? `: ${outcome.reason.trim()}` : "";
  return outcome.status === "REJECTED"
    ? `Declined by ${workerName(outcome.workerId)}${reason}`
    : `Assignment cancelled${reason}`;
}

/** Friendly text for the dispatch/assign 409. */
export function dispatchErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.status === 409) {
    return "Already assigned: this work order has an open assignment. Cancel that assignment first to dispatch someone else.";
  }
  return err instanceof Error ? err.message : fallback;
}

/** Plural helper for delete summaries. */
export function deleteSummaryText(s: DeleteSummary): string {
  const parts: string[] = [];
  if (s.deletedWorkOrders !== undefined) {
    parts.push(`${s.deletedWorkOrders} work order${s.deletedWorkOrders === 1 ? "" : "s"} deleted`);
  }
  const n = s.cancelledAssignments ?? 0;
  parts.push(`${n} assignment${n === 1 ? "" : "s"} cancelled`);
  return parts.join(", ");
}
