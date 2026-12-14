import { API_BASE } from "./auth";

/**
 * Registers an organisation together with its first administrator account.
 * Public endpoint: POST /api/v1/organisations (no token).
 */
export interface RegisterOrganisationInput {
  name: string;
  /** Free text for now (e.g. "Construction"); the backend has not published a fixed list. */
  companyType: string;
  contactEmail: string;
  /** The first admin user, who signs in with `email` + `password` afterwards. */
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegisteredOrganisation {
  /** Undefined if the backend response did not include an ID we recognise. */
  organisationId: string | undefined;
  name: string;
  adminEmail: string;
}

export const MIN_PASSWORD_LENGTH = 8;

export class RegisterOrganisationError extends Error {
  /** Per-field messages, keyed by request field name (from the backend or local checks). */
  readonly fieldErrors: Record<string, string>;
  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "RegisterOrganisationError";
    this.fieldErrors = fieldErrors;
  }
}

/** Checks we can do before calling the backend. Returns field errors (empty if valid). */
export function validateRegistration(input: RegisterOrganisationInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors["password"] = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (input.password !== input.confirmPassword) {
    errors["confirmPassword"] = "Passwords do not match.";
  }
  return errors;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export async function registerOrganisation(
  input: RegisterOrganisationInput,
): Promise<RegisteredOrganisation> {
  const localErrors = validateRegistration(input);
  if (Object.keys(localErrors).length > 0) {
    throw new RegisterOrganisationError("Please fix the highlighted fields.", localErrors);
  }

  const res = await fetch(`${API_BASE}/organisations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name.trim(),
      companyType: input.companyType.trim(),
      contactEmail: input.contactEmail.trim(),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim(),
      // Passwords are sent exactly as typed; trimming would silently change them.
      password: input.password,
      confirmPassword: input.confirmPassword,
    }),
  });

  const data: unknown = await res.json().catch(() => ({}));
  const body = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  if (!res.ok) {
    const fieldErrors: Record<string, string> = {};
    if (Array.isArray(body["details"])) {
      for (const d of body["details"] as Array<Record<string, unknown>>) {
        const field = str(d["field"]);
        const message = str(d["message"]);
        if (field && message) fieldErrors[field] = message;
      }
    }
    throw new RegisterOrganisationError(
      str(body["message"]) ?? `Could not register organisation (${res.status}).`,
      fieldErrors,
    );
  }

  // The response shape for the combined org + admin call is not documented yet, so accept
  // the spellings this backend already uses elsewhere, top-level or nested.
  const nested = body["organisation"] ?? body["organization"];
  const org = (nested && typeof nested === "object" ? nested : body) as Record<string, unknown>;
  return {
    organisationId:
      str(org["organisationId"]) ?? str(org["organizationId"]) ?? str(org["organization_id"]),
    name: str(org["name"]) ?? input.name.trim(),
    adminEmail: input.email.trim(),
  };
}
