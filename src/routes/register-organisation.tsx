import { useState } from "react";
import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { getAuthState } from "@/lib/auth";
import {
  MIN_PASSWORD_LENGTH,
  RegisterOrganisationError,
  registerOrganisation,
  type RegisterOrganisationInput,
  type RegisteredOrganisation,
} from "@/lib/organisations";

export const Route = createFileRoute("/register-organisation")({
  head: () => ({ meta: [{ title: "Register organisation — Structura" }] }),
  // Public page, but there is no reason to show it to someone already signed in.
  beforeLoad: () => {
    if (getAuthState().status === "authenticated") throw redirect({ to: "/" });
  },
  component: RegisterOrganisation,
});

const labelStyle = {
  display: "block",
  fontSize: "0.875rem",
  fontWeight: 500,
  marginBottom: "0.375rem",
  color: "hsl(var(--foreground))",
} as const;

const inputStyle = {
  width: "100%",
  padding: "0.75rem",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.5rem",
  fontSize: "0.875rem",
  backgroundColor: "hsl(var(--background))",
  color: "hsl(var(--foreground))",
  boxSizing: "border-box",
} as const;

const sectionTitleStyle = {
  margin: 0,
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: "hsl(var(--muted-foreground))",
} as const;

const primaryButtonStyle = {
  display: "block",
  textAlign: "center",
  padding: "0.75rem",
  backgroundColor: "hsl(var(--primary))",
  color: "hsl(var(--primary-foreground))",
  border: "none",
  borderRadius: "0.5rem",
  fontSize: "0.875rem",
  fontWeight: 600,
  textDecoration: "none",
} as const;

type FormState = RegisterOrganisationInput;

const EMPTY: FormState = {
  name: "",
  companyType: "",
  contactEmail: "",
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  confirmPassword: "",
};

interface FieldProps {
  field: keyof FormState;
  label: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  hint?: string;
  minLength?: number;
  form: FormState;
  errors: Record<string, string>;
  onChange: (field: keyof FormState, value: string) => void;
}

function Field({
  field,
  label,
  type = "text",
  autoComplete,
  placeholder,
  hint,
  minLength,
  form,
  errors,
  onChange,
}: FieldProps) {
  const id = `reg-${field}`;
  const error = errors[field];
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <label htmlFor={id} style={labelStyle}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        required
        value={form[field]}
        onChange={(e) => onChange(field, e.target.value)}
        {...(autoComplete ? { autoComplete } : {})}
        {...(placeholder ? { placeholder } : {})}
        {...(minLength ? { minLength } : {})}
        aria-invalid={error ? true : undefined}
        style={{
          ...inputStyle,
          ...(error ? { borderColor: "hsl(var(--danger))" } : {}),
        }}
      />
      {error ? (
        <p style={{ margin: "0.375rem 0 0", fontSize: "0.75rem", color: "hsl(var(--danger))" }}>
          {error}
        </p>
      ) : hint ? (
        <p
          style={{
            margin: "0.375rem 0 0",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function RegisterOrganisation() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<RegisteredOrganisation | null>(null);

  const onChange = (field: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    // Clear a field's error as soon as the user edits it.
    if (fieldErrors[field]) {
      setFieldErrors(({ [field]: _removed, ...rest }) => rest);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setLoading(true);
    try {
      setCreated(await registerOrganisation(form));
      setForm(EMPTY); // don't keep the password in memory longer than needed
    } catch (err) {
      if (err instanceof RegisterOrganisationError) setFieldErrors(err.fieldErrors);
      setError(err instanceof Error ? err.message : "Could not register organisation.");
    } finally {
      setLoading(false);
    }
  };

  const fieldProps = { form, errors: fieldErrors, onChange };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "hsl(var(--background))",
        padding: "1rem",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          padding: "2rem",
          backgroundColor: "hsl(var(--card))",
          border: "1px solid hsl(var(--border))",
          borderRadius: "0.75rem",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <h1
            style={{
              fontSize: "1.75rem",
              fontWeight: 700,
              color: "hsl(var(--foreground))",
              margin: "0 0 0.5rem",
            }}
          >
            Register your organisation
          </h1>
          <p style={{ fontSize: "0.875rem", color: "hsl(var(--muted-foreground))", margin: 0 }}>
            Set up your company and its administrator account
          </p>
        </div>

        {created ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div
              role="status"
              style={{
                padding: "0.75rem",
                backgroundColor: "hsl(var(--muted) / 0.5)",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                lineHeight: 1.5,
              }}
            >
              <strong>{created.name}</strong> is registered. Sign in as{" "}
              <strong>{created.adminEmail}</strong> with the password you just chose.
            </div>

            {created.organisationId && (
              <p style={{ margin: 0, fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                Organisation ID:{" "}
                <code style={{ userSelect: "all", color: "hsl(var(--foreground))" }}>
                  {created.organisationId}
                </code>
              </p>
            )}

            <Link to="/signin" style={primaryButtonStyle}>
              Go to sign in
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            <p style={sectionTitleStyle}>Organisation</p>
            <Field
              {...fieldProps}
              field="name"
              label="Organisation name"
              autoComplete="organization"
              placeholder="TradeOps Inc"
            />
            <Field
              {...fieldProps}
              field="companyType"
              label="Company type"
              placeholder="Construction"
            />
            <Field
              {...fieldProps}
              field="contactEmail"
              label="Company contact email"
              type="email"
              placeholder="contact@tradeops.com"
              hint="General contact address for the organisation."
            />

            <p style={{ ...sectionTitleStyle, marginTop: "0.5rem" }}>Your administrator account</p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <Field
                {...fieldProps}
                field="firstName"
                label="First name"
                autoComplete="given-name"
              />
              <Field
                {...fieldProps}
                field="lastName"
                label="Last name"
                autoComplete="family-name"
              />
            </div>
            <Field
              {...fieldProps}
              field="email"
              label="Your email"
              type="email"
              autoComplete="email"
              placeholder="john@tradeops.com"
              hint="You'll use this to sign in."
            />
            <Field
              {...fieldProps}
              field="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            />
            <Field
              {...fieldProps}
              field="confirmPassword"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
            />

            {error && (
              <div
                role="alert"
                style={{
                  padding: "0.75rem",
                  backgroundColor: "hsl(var(--danger) / 0.1)",
                  border: "1px solid hsl(var(--danger))",
                  borderRadius: "0.5rem",
                  color: "hsl(var(--danger))",
                  fontSize: "0.875rem",
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                ...primaryButtonStyle,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.6 : 1,
              }}
            >
              {loading ? "Registering..." : "Register organisation"}
            </button>

            <p
              style={{
                margin: 0,
                textAlign: "center",
                fontSize: "0.75rem",
                color: "hsl(var(--muted-foreground))",
              }}
            >
              Already registered?{" "}
              <Link
                to="/signin"
                style={{ color: "hsl(var(--primary))", textDecoration: "none", fontWeight: 500 }}
              >
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
