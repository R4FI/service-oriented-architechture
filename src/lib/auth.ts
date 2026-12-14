/**
 * Single source of truth for authentication.
 *
 * Login is a small state machine driven by the backend flags:
 *
 *   anonymous --login--> otp --verifyOtp--> password --changePassword--> anonymous (log in again)
 *                  \                  \
 *                   \                  `--(no password change)--> authenticated
 *                    `--(no OTP) --> password | authenticated
 *
 * Only the "authenticated" state counts as signed in. The temporary token held during the
 * otp/password stages is never used for app API calls, so those steps cannot be skipped by
 * typing a URL.
 *
 * State lives in sessionStorage under one key so a refresh keeps you signed in but closing
 * the tab signs you out. Anything readable by JS is exposed to XSS; the real fix is an
 * HttpOnly cookie issued by the backend, which needs backend changes.
 */
import { useSyncExternalStore } from "react";

export const API_BASE = "http://localhost/api/v1";
const STORAGE_KEY = "structura.auth";

export type Role = "ADMIN" | "WORKER";

export interface Session {
  token: string;
  userId: string;
  userRole: Role;
  organisationId: string;
  workerId?: string;
  email: string;
  name: string;
  /** Epoch ms from the JWT `exp` claim, or null if the token has none. */
  expiresAt: number | null;
}

interface PendingStep {
  email: string;
  token: string;
  expiresAt: number | null;
  /** Where to send the user once they are fully signed in. */
  redirectTo: string;
}

export type AuthState =
  | { status: "anonymous" }
  | ({ status: "otp" } & PendingStep)
  | ({ status: "password" } & PendingStep)
  | { status: "authenticated"; session: Session };

export class AuthError extends Error {
  readonly code: string | undefined;
  readonly status: number | undefined;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
  }
}

/* ------------------------------------------------------------------------------------------ */
/* Store                                                                                       */
/* ------------------------------------------------------------------------------------------ */

const ANONYMOUS: AuthState = { status: "anonymous" };
const listeners = new Set<() => void>();
let current: AuthState | null = null;

const hasWindow = () => typeof window !== "undefined";

function isExpired(expiresAt: number | null): boolean {
  return expiresAt !== null && Date.now() >= expiresAt;
}

function stateExpiry(state: AuthState): number | null {
  if (state.status === "anonymous") return null;
  if (state.status === "authenticated") return state.session.expiresAt;
  return state.expiresAt;
}

function readStorage(): AuthState {
  if (!hasWindow()) return ANONYMOUS;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return ANONYMOUS;
    const parsed = JSON.parse(raw) as AuthState;
    if (!parsed || typeof parsed !== "object" || !("status" in parsed)) return ANONYMOUS;
    return parsed;
  } catch {
    return ANONYMOUS;
  }
}

function writeStorage(state: AuthState) {
  if (!hasWindow()) return;
  try {
    if (state.status === "anonymous") window.sessionStorage.removeItem(STORAGE_KEY);
    else window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable (private mode quotas); the in-memory state still works.
  }
}

/** Removes every key older versions of the app scattered across storage and cookies. */
function clearLegacyStorage() {
  if (!hasWindow()) return;
  try {
    for (const key of ["access_token", "user_email", "user", "orgId", "organizationId"]) {
      window.localStorage.removeItem(key);
    }
    for (const key of ["auth_token", "user_info"]) window.sessionStorage.removeItem(key);
    document.cookie = "token=; path=/; max-age=0";
  } catch {
    // ignore
  }
}

function setState(next: AuthState) {
  current = next;
  writeStorage(next);
  listeners.forEach((l) => l());
}

export function getAuthState(): AuthState {
  if (current === null) {
    clearLegacyStorage();
    current = readStorage();
  }
  if (current.status !== "anonymous" && isExpired(stateExpiry(current))) {
    setState(ANONYMOUS);
  }
  return current;
}

export function getSession(): Session | null {
  const state = getAuthState();
  return state.status === "authenticated" ? state.session : null;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuthState(): AuthState {
  return useSyncExternalStore(subscribe, getAuthState, () => ANONYMOUS);
}

export function useSession(): Session | null {
  const state = useAuthState();
  return state.status === "authenticated" ? state.session : null;
}

/** Test helper: forget in-memory state so the next read comes from storage. */
export function __resetAuthForTests() {
  current = null;
  listeners.clear();
}

/* ------------------------------------------------------------------------------------------ */
/* Helpers                                                                                     */
/* ------------------------------------------------------------------------------------------ */

const AUTH_PAGES = ["/signin", "/verify-otp", "/change-password", "/register-organisation"];

/**
 * Only allow same-origin relative paths as post-login targets, so `?redirect=` cannot be used
 * to bounce users to another site (`//evil.com`, `/\evil.com`, `https://…`).
 */
export function safeRedirect(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  // Reject control characters (e.g. newlines/tabs some browsers strip, turning "/\t/x" into "//x").
  if ([...value].some((c) => c.charCodeAt(0) < 0x20)) return "/";
  const path = value.split(/[?#]/)[0] ?? "/";
  if (AUTH_PAGES.includes(path)) return "/";
  return value;
}

export function decodeJwt(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function tokenExpiry(token: string): number | null {
  const exp = decodeJwt(token)?.["exp"];
  return typeof exp === "number" ? exp * 1000 : null;
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function errorFrom(res: Response, data: Record<string, unknown>, fallback: string): AuthError {
  const nested = data["error"];
  const nestedMsg =
    nested && typeof nested === "object"
      ? str((nested as Record<string, unknown>)["message"])
      : undefined;
  return new AuthError(
    str(data["message"]) ?? nestedMsg ?? fallback,
    str(data["errorCode"]),
    res.status,
  );
}

async function postJson(path: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return { res, data: await readJson(res) };
}

/* ------------------------------------------------------------------------------------------ */
/* Flow                                                                                        */
/* ------------------------------------------------------------------------------------------ */

/** The token may carry backend role names (organisation_admin / field_worker) or ADMIN / WORKER. */
function normaliseRole(raw: string | undefined): Role | undefined {
  switch (raw?.toLowerCase()) {
    case "admin":
    case "organisation_admin":
    case "organization_admin":
      return "ADMIN";
    case "worker":
    case "field_worker":
      return "WORKER";
    default:
      return undefined;
  }
}

/**
 * Turns a fully verified token into a session: JWT gives userId/role, /auth/me gives the
 * organisation, and /workers/me gives the workerId for WORKER accounts.
 */
async function establishSession(token: string, email: string): Promise<Session> {
  const payload = decodeJwt(token);
  const userId = str(payload?.["sub"]);
  const role = normaliseRole(str(payload?.["role"]));
  if (!userId) {
    throw new AuthError("The server returned an invalid session token.");
  }
  if (!role) {
    throw new AuthError(
      "Your role in this organisation has no access to this app. Ask an administrator to make you an admin or a field worker.",
      "ROLE_NOT_ALLOWED",
    );
  }

  const meRes = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}`, "X-User-ID": userId },
  });
  const me = await readJson(meRes);
  if (!meRes.ok) throw errorFrom(meRes, me, "Could not load your profile.");

  const organisationId =
    str(me["organization_id"]) ?? str(me["organizationId"]) ?? str(me["organisationId"]);
  if (!organisationId) throw new AuthError("Your account is not linked to an organisation.");

  const session: Session = {
    token,
    userId,
    userRole: role,
    organisationId,
    email: str(me["email"]) ?? email,
    name: str(me["name"]) ?? email,
    expiresAt: tokenExpiry(token),
  };

  if (role === "WORKER") {
    const workerId = await fetchWorkerId(session);
    if (workerId) session.workerId = workerId;
  }
  return session;
}

async function fetchWorkerId(session: Session): Promise<string | undefined> {
  try {
    const res = await fetch(`${API_BASE}/workers/me`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        "X-User-ID": session.userId,
        "X-Organisation-ID": session.organisationId,
        "X-Role": "WORKER",
      },
    });
    if (!res.ok) return undefined;
    const data = await readJson(res);
    return str(data["workerId"]) ?? str(data["id"]);
  } catch {
    return undefined;
  }
}

/** Returns the path the UI should navigate to next. */
async function advance(
  token: string,
  email: string,
  flags: { otp: boolean; password: boolean },
  redirectTo: string,
): Promise<string> {
  const pending = { email, token, expiresAt: tokenExpiry(token), redirectTo };
  if (flags.otp) {
    setState({ status: "otp", ...pending });
    return "/verify-otp";
  }
  if (flags.password) {
    setState({ status: "password", ...pending });
    return "/change-password";
  }
  try {
    const session = await establishSession(token, email);
    setState({ status: "authenticated", session });
    return redirectTo;
  } catch (err) {
    setState(ANONYMOUS);
    throw err;
  }
}

export async function login(email: string, password: string, redirectTo = "/"): Promise<string> {
  const { res, data } = await postJson("/auth/login", { email, password });
  if (!res.ok) throw errorFrom(res, data, "Invalid email or password.");

  const token = str(data["access_token"]);
  if (!token) throw new AuthError("The server did not return a token.");

  return advance(
    token,
    email,
    {
      otp: data["requires_otp_verification"] === true,
      password: data["requires_password_change"] === true,
    },
    safeRedirect(redirectTo),
  );
}

/** The backend sends numeric one-time codes of exactly this many digits. */
export const OTP_LENGTH = 6;
const OTP_PATTERN = new RegExp(`^\\d{${OTP_LENGTH}}$`);

export async function verifyOtp(otp: string): Promise<string> {
  const state = getAuthState();
  if (state.status !== "otp") throw new AuthError("Your sign-in session expired. Sign in again.");

  // Sent as a string so codes with leading zeros ("012345") survive.
  const code = otp.trim();
  if (!OTP_PATTERN.test(code)) {
    throw new AuthError(`Enter the ${OTP_LENGTH}-digit code from your email.`, "OTP_FORMAT");
  }

  const { res, data } = await postJson("/auth/verify-otp", { email: state.email, otp: code });
  if (!res.ok) {
    const err = errorFrom(res, data, "Invalid code.");
    if (err.code === "OTP_BLOCKED") setState(ANONYMOUS);
    throw err;
  }

  const token = str(data["access_token"]);
  if (!token) throw new AuthError("The server did not return a token.");

  return advance(
    token,
    state.email,
    { otp: false, password: data["requires_password_change"] === true },
    state.redirectTo,
  );
}

export async function resendOtp(): Promise<void> {
  const state = getAuthState();
  if (state.status !== "otp") throw new AuthError("Your sign-in session expired. Sign in again.");
  const { res, data } = await postJson("/auth/request-otp", { email: state.email });
  if (!res.ok) throw errorFrom(res, data, "Could not send a new code.");
}

/**
 * Forced first-login password change. The backend invalidates the token afterwards, so the
 * user must sign in again with the new password. Returns the redirect target to carry over.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): Promise<string> {
  const state = getAuthState();
  if (state.status !== "password") {
    throw new AuthError("Your sign-in session expired. Sign in again.");
  }
  const { res, data } = await postJson(
    "/auth/change-password",
    { currentPassword, newPassword, confirmPassword },
    state.token,
  );
  if (!res.ok) throw errorFrom(res, data, "Could not change password.");
  setState(ANONYMOUS);
  return state.redirectTo;
}

/** Abandon a half-finished login (e.g. "Back to sign in"). */
export function cancelLogin() {
  if (getAuthState().status !== "authenticated") setState(ANONYMOUS);
}

export function logout() {
  const session = getSession();
  setState(ANONYMOUS);
  clearLegacyStorage();
  if (session) {
    // Best effort: revoke server-side, but never block or fail sign-out on it.
    fetch(`${API_BASE}/auth/signout`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.token}`,
        "X-User-ID": session.userId,
      },
    }).catch(() => {});
  }
}

/* ------------------------------------------------------------------------------------------ */
/* API access                                                                                  */
/* ------------------------------------------------------------------------------------------ */

/** Headers the backend role guard expects. Pass `null` to omit Content-Type (GET). */
export function authHeaders(
  contentType: string | null = "application/json",
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (contentType) headers["Content-Type"] = contentType;
  const session = getSession();
  if (!session) return headers;
  headers["Authorization"] = `Bearer ${session.token}`;
  headers["X-User-ID"] = session.userId;
  headers["X-Role"] = session.userRole;
  headers["X-Organisation-ID"] = session.organisationId;
  if (session.userRole === "WORKER") headers["X-Worker-ID"] = session.workerId ?? "";
  return headers;
}

let onUnauthorized: (() => void) | null = null;

/** The router registers this so an expired session sends the user back to /signin. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export function handleUnauthorized() {
  if (getAuthState().status !== "authenticated") return;
  setState(ANONYMOUS);
  onUnauthorized?.();
}

/** `fetch` that signs the user out when the backend rejects their token. */
export async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  if (res.status === 401) handleUnauthorized();
  return res;
}
