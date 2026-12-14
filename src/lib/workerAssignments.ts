/**
 * Worker flow after dispatch (NEW_API_FRONTENDS.md §5):
 *   GET /me/assignments → accept → POST /work-orders/:id/start → POST /work-orders/:id/updates
 * The token identifies the worker; no X-Worker-ID header is needed.
 */
import { api, type QueryValue } from "./api";

export type AssignmentStatus =
  | "PENDING_ACCEPTANCE"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "AWAITING_REVIEW"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

/** The worker still has the job. */
export const OPEN_ASSIGNMENT_STATUSES: ReadonlySet<AssignmentStatus> = new Set([
  "PENDING_ACCEPTANCE",
  "ACCEPTED",
  "IN_PROGRESS",
  "AWAITING_REVIEW",
]);

export interface Assignment {
  assignmentId: string;
  workOrderId: string;
  workOrderTitle: string;
  projectName: string;
  workerId?: string;
  plannedStart: string;
  status: AssignmentStatus;
}

export interface AssignmentPage {
  items: Assignment[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface AssignmentFilters {
  page?: number;
  pageSize?: number;
  status?: AssignmentStatus | "";
  workOrderId?: string;
}

export function listMyAssignments(filters: AssignmentFilters, signal?: AbortSignal) {
  const query: Record<string, QueryValue> = {
    page: filters.page,
    pageSize: filters.pageSize,
    status: filters.status,
    workOrderId: filters.workOrderId,
  };
  return api<AssignmentPage>("/me/assignments", { query, ...(signal ? { signal } : {}) });
}

/** ADMIN: assignments across the organisation (GET /assignments), optionally for one worker. */
export function listAllAssignments(
  filters: {
    workerId?: string;
    workOrderId?: string;
    status?: AssignmentStatus | "";
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal,
) {
  return api<AssignmentPage>("/assignments", {
    query: {
      workerId: filters.workerId,
      workOrderId: filters.workOrderId,
      status: filters.status,
      page: filters.page,
      pageSize: filters.pageSize,
    },
    ...(signal ? { signal } : {}),
  });
}

export function acceptAssignment(assignmentId: string, comment?: string) {
  return api<{ assignmentId: string; status: AssignmentStatus; acceptedAt: string }>(
    `/assignments/${encodeURIComponent(assignmentId)}/accept`,
    { method: "POST", body: comment?.trim() ? { comment: comment.trim() } : {} },
  );
}

export function startWorkOrder(
  workOrderId: string,
  input: { startedAt: string; locationRef?: string },
) {
  const body: Record<string, string> = { startedAt: input.startedAt };
  if (input.locationRef?.trim()) body["locationRef"] = input.locationRef.trim();
  return api<{ workOrderId: string; status: string; startedAt: string }>(
    `/work-orders/${encodeURIComponent(workOrderId)}/start`,
    { method: "POST", body },
  );
}

export interface WorkUpdate {
  updateId: string;
  workOrderId: string;
  status: string;
  note: string;
  evidenceRefs: string[];
  submittedAt: string;
}

/**
 * Progress log only. Finishing work goes through POST /work-orders/:id/complete (posting
 * status COMPLETED here returns 400).
 */
export function postWorkUpdate(
  workOrderId: string,
  input: { status: string; note: string; evidenceRefs?: string[] },
) {
  const body: Record<string, unknown> = { status: input.status, note: input.note.trim() };
  const refs = (input.evidenceRefs ?? []).map((r) => r.trim()).filter(Boolean);
  if (refs.length) body["evidenceRefs"] = refs;
  return api<WorkUpdate>(`/work-orders/${encodeURIComponent(workOrderId)}/updates`, {
    method: "POST",
    body,
  });
}

/** The backend answers like this when the signed-in user has no worker profile. */
export function isMissingWorkerProfile(message: string | null | undefined): boolean {
  const msg = (message ?? "").toLowerCase();
  return msg.includes("worker profile") || msg.includes("worker id is required");
}
