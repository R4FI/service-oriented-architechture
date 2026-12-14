/**
 * Client for the gateway APIs described in NEW_API_FRONTENDS.md (material, purchase orders,
 * budget, tasks, worker start/updates).
 *
 * - Sends only `Authorization` + `X-Organisation-ID` (the backend ignores X-Role/X-User-ID/X-Worker-ID
 *   and asks clients not to send them).
 * - Unwraps the `{ success, message, data }` envelope when present; routes without an envelope
 *   (GET /tasks, worker routes) are returned as-is.
 * - Normalises errors (`message` may be a string or an array of strings) into `ApiError`.
 * - A 401 signs the user out and sends them to /signin.
 */
import { API_BASE, getSession, handleUnauthorized } from "./auth";

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type QueryValue = string | number | boolean | null | undefined;

export interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** `undefined`, `null` and `""` values are left out of the query string. */
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /** Extra headers, e.g. the legacy role headers some older services (GET /workers) still read. */
  headers?: Record<string, string>;
}

export function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_BASE}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** Turns any backend error body into one readable line (validation arrays are joined). */
export function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const message = (body as Record<string, unknown>)["message"];
    if (Array.isArray(message)) {
      const parts = message.filter((m): m is string => typeof m === "string");
      if (parts.length) return parts.join("\n");
    }
    if (typeof message === "string" && message) return message;
  }
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "Not found.";
  return `Request failed (${status}).`;
}

export function apiHeaders(withBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (withBody) headers["Content-Type"] = "application/json";
  const session = getSession();
  if (session) {
    headers["Authorization"] = `Bearer ${session.token}`;
    headers["X-Organisation-ID"] = session.organisationId;
  }
  return headers;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal, headers } = options;
  const init: RequestInit = {
    method,
    headers: { ...apiHeaders(body !== undefined), ...headers },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  if (signal) init.signal = signal;

  const res = await fetch(buildUrl(path, query), init);
  const data: unknown = await res.json().catch(() => null);

  if (res.status === 401) handleUnauthorized();
  if (!res.ok) throw new ApiError(errorMessage(data, res.status), res.status);

  if (data && typeof data === "object" && "success" in data && "data" in data) {
    return (data as { data: T }).data;
  }
  return data as T;
}

/** `true` when an error came from an aborted request (e.g. a filter changed mid-flight). */
export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasMore: boolean;
}
