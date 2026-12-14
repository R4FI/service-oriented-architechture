/**
 * Project updates (project-operations service): PATCH /projects/:projectId, ADMIN only.
 *
 * The backend accepts `name`, `description`, `status` and `targetDate`. It does not validate the
 * status or the transition, ignores empty values (so a description can't be cleared), and never
 * changes `siteId` or `startDate`. The allowed transitions below are enforced here instead.
 */
import { authHeaders } from "./auth";
import { api } from "./api";
import type { DeleteSummary } from "./workOrders";

export const PROJECT_STATUSES = [
  "PLANNED",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
] as const;
/** `ON_HOLD` is what older frontend code wrote; treat it as `PAUSED`. */
export type ProjectStatus = (typeof PROJECT_STATUSES)[number] | "ON_HOLD";

export interface ProjectUpdate {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  /** YYYY-MM-DD */
  targetDate?: string;
}

export interface UpdatedProject {
  projectId: string;
  siteId: string;
  name: string;
  description: string;
  startDate: string;
  targetDate: string;
  status: ProjectStatus;
  version: number;
}

export function updateProject(projectId: string, update: ProjectUpdate) {
  return api<UpdatedProject>(`/projects/${encodeURIComponent(projectId)}`, {
    method: "PATCH",
    body: update,
    // Same older-service header set the rest of the Projects page sends.
    headers: authHeaders(),
  });
}

export const isProjectClosed = (status: string) => status === "COMPLETED" || status === "CANCELLED";

/** Status actions, in display order. `from` lists the statuses each action is allowed from. */
export const PROJECT_ACTIONS = [
  { key: "start", label: "Start", to: "IN_PROGRESS", from: ["PLANNED"] },
  { key: "resume", label: "Resume", to: "IN_PROGRESS", from: ["PAUSED", "ON_HOLD"] },
  { key: "pause", label: "Pause", to: "PAUSED", from: ["IN_PROGRESS"] },
  { key: "complete", label: "Complete", to: "COMPLETED", from: ["IN_PROGRESS"] },
  {
    key: "cancel",
    label: "Cancel",
    to: "CANCELLED",
    from: ["PLANNED", "IN_PROGRESS", "PAUSED", "ON_HOLD"],
  },
] as const satisfies ReadonlyArray<{
  key: string;
  label: string;
  to: ProjectStatus;
  from: readonly ProjectStatus[];
}>;
export type ProjectAction = (typeof PROJECT_ACTIONS)[number];

export function canApply(action: ProjectAction, status: string): boolean {
  return (action.from as readonly string[]).includes(status);
}

/** Why an action is unavailable, for the disabled button's tooltip. */
export function blockedReason(action: ProjectAction, status: string): string | undefined {
  if (canApply(action, status)) return undefined;
  if (isProjectClosed(status))
    return `This project is ${status.toLowerCase()} and can't change status.`;
  if (action.key === "start") return "Only planned projects can be started.";
  if (action.key === "resume") return "Only paused projects can be resumed.";
  return "Only in-progress projects can be paused or completed.";
}

/**
 * Deletes the project and its work orders; open assignments are cancelled first. The summary
 * lists inventory requests whose stock is still checked out (not auto-returned).
 */
export function deleteProject(projectId: string) {
  return api<DeleteSummary>(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
}
