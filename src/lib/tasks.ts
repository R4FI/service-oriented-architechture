/**
 * Tasks = work orders (project-operations service). `taskId` is the `workOrderId` (`wo_…`).
 * See NEW_API_FRONTENDS.md section 4.
 */
import { authHeaders } from "./auth";
import { api } from "./api";
import type { LastAssignmentOutcome } from "./workOrders";

export interface Task {
  workOrderId: string;
  projectId: string;
  title: string;
  priority: string;
  status: string;
  dueAt: string | null;
  requiredSkills: string[];
  /** Set while a worker holds the job; cleared on decline/cancel. */
  dispatchedWorkerId?: string | null;
  lastAssignmentOutcome?: LastAssignmentOutcome | null;
}

/** GET /tasks has no envelope; same shape as GET /work-orders. */
export interface TaskList {
  items: Task[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/** Statuses that close a work order. A closed work order cannot be assigned or dispatched again. */
export const CLOSED_TASK_STATUSES: ReadonlySet<string> = new Set([
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
]);

export function isTaskClosed(status: string | null | undefined): boolean {
  return CLOSED_TASK_STATUSES.has((status ?? "").toUpperCase());
}

/**
 * Whether a work order can take a (new) assignment: not closed, not awaiting review, and (when
 * known) not already held by a worker. A second dispatch while one is open returns 409.
 */
export function isTaskAssignable(
  status: string | null | undefined,
  dispatchedWorkerId?: string | null,
): boolean {
  if (isTaskClosed(status)) return false;
  if ((status ?? "").toUpperCase() === "AWAITING_REVIEW") return false;
  return !dispatchedWorkerId;
}

/** Why a work order can't be dispatched, for button labels/tooltips. */
export function notAssignableReason(
  status: string | null | undefined,
  dispatchedWorkerId?: string | null,
): string | undefined {
  const s = (status ?? "").toUpperCase();
  if (isTaskClosed(s))
    return `${s.charAt(0)}${s.slice(1).toLowerCase()} work orders can't be assigned`;
  if (s === "AWAITING_REVIEW") return "Waiting for your review";
  if (dispatchedWorkerId) return "Already assigned. Cancel the assignment to reassign it.";
  return undefined;
}

export interface ListTasksParams {
  status?: string | undefined;
  projectId?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export function listTasks(params: ListTasksParams = {}, signal?: AbortSignal): Promise<TaskList> {
  return api<TaskList>("/tasks", {
    query: {
      status: params.status,
      projectId: params.projectId,
      page: params.page,
      pageSize: params.pageSize,
    },
    ...(signal ? { signal } : {}),
  });
}

export interface DispatchInput {
  /** Worker id (`wrk_…`) from GET /workers, not the user id. */
  technicianId: string;
  /** ISO date string. */
  dispatchTime: string;
  /** Minutes, integer 1–10080. Omitted when not set. */
  estimatedDuration?: number | undefined;
}

export interface DispatchResult {
  taskId: string;
  technicianId: string;
  dispatchTime: string;
  estimatedDuration?: number;
  assignmentId: string;
  assignmentStatus: string;
  dispatchedAt: string;
}

export const MAX_DURATION_MINUTES = 10080;

export function dispatchTask(taskId: string, input: DispatchInput): Promise<DispatchResult> {
  const body: Record<string, unknown> = {
    technicianId: input.technicianId,
    dispatchTime: input.dispatchTime,
  };
  if (typeof input.estimatedDuration === "number" && Number.isFinite(input.estimatedDuration)) {
    body["estimatedDuration"] = input.estimatedDuration;
  }
  return api<DispatchResult>(`/tasks/${encodeURIComponent(taskId)}/dispatch`, {
    method: "POST",
    body,
  });
}

export interface PickerWorker {
  workerId: string;
  name: string;
  skills: string[];
  status: string;
}

/** Active workers for the technician picker. */
export async function listWorkersForPicker(signal?: AbortSignal): Promise<PickerWorker[]> {
  const res = await api<{ items?: Array<Record<string, unknown>> }>("/workers", {
    query: { pageSize: 100, status: "ACTIVE" },
    // GET /workers lives in the older workers service, which still reads X-Role / X-User-ID
    // (the Workers page sends the same). The new gateway APIs ignore these headers.
    headers: authHeaders(null),
    ...(signal ? { signal } : {}),
  });
  return (res.items ?? [])
    .filter((w) => typeof w["workerId"] === "string")
    .map((w) => ({
      workerId: w["workerId"] as string,
      name: typeof w["name"] === "string" && w["name"] ? w["name"] : (w["workerId"] as string),
      skills: Array.isArray(w["skills"])
        ? (w["skills"] as unknown[]).filter((s): s is string => typeof s === "string")
        : [],
      status: typeof w["status"] === "string" ? w["status"] : "",
    }));
}

/** Workers whose skills cover every required skill come first (case-insensitive). */
export function matchesSkills(worker: PickerWorker, required: string[]): boolean {
  if (required.length === 0) return false;
  const have = new Set(worker.skills.map((s) => s.toLowerCase()));
  return required.every((s) => have.has(s.toLowerCase()));
}

export function sortWorkersForTask(workers: PickerWorker[], required: string[]): PickerWorker[] {
  return [...workers].sort((a, b) => {
    const ma = matchesSkills(a, required) ? 0 : 1;
    const mb = matchesSkills(b, required) ? 0 : 1;
    return ma - mb || a.name.localeCompare(b.name);
  });
}

export interface PickerProject {
  projectId: string;
  name: string;
  siteId: string;
  status: string;
}

/** Projects for dropdowns (GET /projects), so admins pick a project instead of typing its id. */
export async function listProjectsForPicker(signal?: AbortSignal): Promise<PickerProject[]> {
  const res = await api<{ items?: Array<Record<string, unknown>> }>("/projects", {
    query: { page: 1, pageSize: 100 },
    // Same older-service header requirement as GET /workers.
    headers: authHeaders(null),
    ...(signal ? { signal } : {}),
  });
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return (res.items ?? [])
    .filter((p) => typeof p["projectId"] === "string")
    .map((p) => ({
      projectId: p["projectId"] as string,
      name: str(p["name"]) || (p["projectId"] as string),
      siteId: str(p["siteId"]),
      status: str(p["status"]),
    }));
}
