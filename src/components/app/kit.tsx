/**
 * Small UI kit shared by the operations screens (inventory, purchase orders, budget, dispatch,
 * worker assignments). Tailwind utilities are not generated in this app, so everything uses
 * inline styles and the CSS variables from styles.css.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, Loader, X } from "lucide-react";
import { controlStyle } from "./kitHooks";

/* ------------------------------------------------------------------------------------------ */
/* Layout                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export function PageBody({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
      {children}
    </div>
  );
}

/** Title row with optional description on the left and actions on the right. */
export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: "1rem",
        flexWrap: "wrap",
      }}
    >
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0, letterSpacing: "-0.01em" }}>
          {title}
        </h1>
        {description && (
          <p
            style={{
              margin: "0.25rem 0 0",
              fontSize: "0.875rem",
              color: "hsl(var(--muted-foreground))",
            }}
          >
            {description}
          </p>
        )}
      </div>
      {actions && <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>{actions}</div>}
    </div>
  );
}

/** Responsive grid of stat cards. */
export function StatGrid({ children, min = 180 }: { children: ReactNode; min?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
        gap: "0.75rem",
      }}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "warning" | "danger" | "success";
}) {
  return (
    <div
      style={{
        padding: "1rem",
        borderRadius: "0.625rem",
        border: "1px solid hsl(var(--border))",
        backgroundColor: "hsl(var(--card))",
        boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.8125rem", color: "hsl(var(--muted-foreground))" }}>
        {label}
      </p>
      <p
        style={{
          margin: "0.5rem 0 0",
          fontSize: "1.5rem",
          fontWeight: 600,
          letterSpacing: "-0.02em",
          fontVariantNumeric: "tabular-nums",
          color: tone ? `hsl(var(--${tone}))` : "hsl(var(--foreground))",
        }}
      >
        {value}
      </p>
      {hint && (
        <p
          style={{
            margin: "0.25rem 0 0",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

/** Horizontal bar of filters above a table. */
export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Buttons                                                                                     */
/* ------------------------------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";

const buttonColors: Record<ButtonVariant, CSSProperties> = {
  primary: {
    backgroundColor: "hsl(var(--primary))",
    color: "hsl(var(--primary-foreground))",
    border: "1px solid transparent",
  },
  secondary: {
    backgroundColor: "hsl(var(--background))",
    color: "hsl(var(--foreground))",
    border: "1px solid hsl(var(--border))",
  },
  ghost: {
    backgroundColor: "transparent",
    color: "hsl(var(--muted-foreground))",
    border: "1px solid transparent",
  },
  danger: {
    backgroundColor: "hsl(var(--danger-soft))",
    color: "hsl(var(--danger))",
    border: "1px solid hsl(var(--danger) / 0.3)",
  },
  success: {
    backgroundColor: "hsl(var(--success-soft))",
    color: "hsl(var(--success))",
    border: "1px solid hsl(var(--success) / 0.3)",
  },
};

export function Button({
  variant = "secondary",
  size = "md",
  busy = false,
  icon,
  children,
  disabled,
  style,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  busy?: boolean;
  icon?: ReactNode;
}) {
  const off = disabled || busy;
  return (
    <button
      type="button"
      {...rest}
      disabled={off}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.375rem",
        borderRadius: "0.5rem",
        padding: size === "sm" ? "0.25rem 0.625rem" : "0.5rem 0.875rem",
        fontSize: size === "sm" ? "0.75rem" : "0.875rem",
        fontWeight: 500,
        whiteSpace: "nowrap",
        cursor: off ? "not-allowed" : "pointer",
        opacity: off ? 0.6 : 1,
        transition: "opacity 0.15s ease, background-color 0.15s ease",
        ...buttonColors[variant],
        ...style,
      }}
    >
      {busy ? <Loader style={{ width: "0.875rem", height: "0.875rem" }} /> : icon}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Form controls                                                                               */
/* ------------------------------------------------------------------------------------------ */

/** Label + control + hint/error. Pass the control as children. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  style,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null | undefined;
  required?: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: "0.375rem", minWidth: 0, ...style }}
    >
      <label htmlFor={htmlFor} style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
        {label}
        {required && <span style={{ color: "hsl(var(--danger))" }}> *</span>}
      </label>
      {children}
      {error ? (
        <span style={{ fontSize: "0.75rem", color: "hsl(var(--danger))" }}>{error}</span>
      ) : hint ? (
        <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>{hint}</span>
      ) : null}
    </div>
  );
}

export function Input({ style, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} style={{ ...controlStyle, ...style }} />;
}

export function TextArea({ style, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...rest} style={{ ...controlStyle, resize: "vertical", ...style }} />;
}

export function Select({
  options,
  style,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: ReadonlyArray<string | { value: string; label: string }>;
}) {
  return (
    <select {...rest} style={{ ...controlStyle, width: rest.multiple ? "100%" : "auto", ...style }}>
      {options.map((o) => {
        const opt = typeof o === "string" ? { value: o, label: o } : o;
        return (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        );
      })}
    </select>
  );
}

/** Two (or more) fields side by side, wrapping on narrow screens. */
export function FormRow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
        gap: "0.75rem",
      }}
    >
      {children}
    </div>
  );
}

/** Search box with an icon-free, compact style for toolbars. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="search"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      style={{ ...controlStyle, width: "16rem", maxWidth: "100%" }}
    />
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Feedback                                                                                    */
/* ------------------------------------------------------------------------------------------ */

const bannerTones = {
  error: { color: "--danger", Icon: AlertCircle },
  success: { color: "--success", Icon: CheckCircle2 },
  info: { color: "--info", Icon: Info },
} as const;

export function Banner({
  tone = "error",
  children,
  onDismiss,
}: {
  tone?: keyof typeof bannerTones;
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const { color, Icon } = bannerTones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      style={{
        display: "flex",
        gap: "0.5rem",
        alignItems: "flex-start",
        padding: "0.75rem",
        borderRadius: "0.5rem",
        border: `1px solid hsl(var(${color}) / 0.35)`,
        backgroundColor: `hsl(var(${color}) / 0.08)`,
        color: `hsl(var(${color}))`,
        fontSize: "0.875rem",
        whiteSpace: "pre-line",
      }}
    >
      <Icon style={{ width: "1rem", height: "1rem", flexShrink: 0, marginTop: "0.125rem" }} />
      <div style={{ flex: 1 }}>{children}</div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          style={{
            background: "none",
            border: "none",
            color: "inherit",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <X style={{ width: "0.875rem", height: "0.875rem" }} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div style={{ padding: "3rem 1rem", textAlign: "center" }}>
      <p style={{ margin: 0, fontWeight: 500 }}>{title}</p>
      {children && (
        <div
          style={{
            marginTop: "0.375rem",
            fontSize: "0.875rem",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.5rem",
        padding: "3rem 1rem",
        color: "hsl(var(--muted-foreground))",
        fontSize: "0.875rem",
      }}
    >
      <Loader style={{ width: "1rem", height: "1rem" }} />
      {label}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Tables                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export function Table({ children, minWidth = 720 }: { children: ReactNode; minWidth?: number }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", minWidth, borderCollapse: "collapse", fontSize: "0.875rem" }}>
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  align = "left",
  style,
}: {
  children?: ReactNode;
  align?: "left" | "right" | "center";
  style?: CSSProperties;
}) {
  return (
    <th
      style={{
        textAlign: align,
        padding: "0.625rem 1rem",
        fontSize: "0.75rem",
        fontWeight: 600,
        letterSpacing: "0.02em",
        textTransform: "uppercase",
        color: "hsl(var(--muted-foreground))",
        borderBottom: "1px solid hsl(var(--border))",
        backgroundColor: "hsl(var(--muted) / 0.4)",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "left",
  muted,
  mono,
  style,
}: {
  children?: ReactNode;
  align?: "left" | "right" | "center";
  muted?: boolean;
  mono?: boolean;
  style?: CSSProperties;
}) {
  return (
    <td
      style={{
        textAlign: align,
        padding: "0.75rem 1rem",
        borderBottom: "1px solid hsl(var(--border))",
        color: muted ? "hsl(var(--muted-foreground))" : undefined,
        fontFamily: mono ? "ui-monospace, SFMono-Regular, Menlo, monospace" : undefined,
        fontSize: mono ? "0.8125rem" : undefined,
        fontVariantNumeric: align === "right" ? "tabular-nums" : undefined,
        verticalAlign: "middle",
        ...style,
      }}
    >
      {children}
    </td>
  );
}

/** A clickable table row (opens a drawer, etc.) with hover feedback and keyboard support. */
export function RowButton({
  onClick,
  children,
  selected,
}: {
  onClick: () => void;
  children: ReactNode;
  selected?: boolean;
}) {
  const [hover, setHover] = useState(false);
  return (
    <tr
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        cursor: "pointer",
        backgroundColor: selected
          ? "hsl(var(--accent))"
          : hover
            ? "hsl(var(--muted) / 0.5)"
            : "transparent",
        transition: "background-color 0.1s ease",
      }}
    >
      {children}
    </tr>
  );
}

/** Prev/next for `{ page, pages, total }` (procurement lists) or `{ page, totalPages }`. */
export function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total?: number;
  onPage: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0.75rem 1rem",
        fontSize: "0.8125rem",
        color: "hsl(var(--muted-foreground))",
      }}
    >
      <span>
        Page {page} of {pages}
        {typeof total === "number" ? ` · ${total} total` : ""}
      </span>
      <div style={{ display: "flex", gap: "0.375rem" }}>
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Drawer                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Right-hand side panel for detail views. Closes on backdrop click or Escape. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 560,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div
        onClick={onClose}
        style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.35)", zIndex: 40 }}
      />
      <aside
        role="dialog"
        aria-modal="true"
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: `min(${width}px, 100vw)`,
          backgroundColor: "hsl(var(--background))",
          borderLeft: "1px solid hsl(var(--border))",
          boxShadow: "-10px 0 30px rgba(0,0,0,0.12)",
          zIndex: 50,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "1rem",
            padding: "1.25rem 1.5rem",
            borderBottom: "1px solid hsl(var(--border))",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 600 }}>{title}</h2>
            {subtitle && (
              <div
                style={{
                  marginTop: "0.25rem",
                  fontSize: "0.8125rem",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "hsl(var(--muted-foreground))",
              padding: "0.25rem",
            }}
          >
            <X style={{ width: "1.25rem", height: "1.25rem" }} />
          </button>
        </header>
        <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem 1.5rem" }}>{children}</div>
        {footer && (
          <footer
            style={{
              display: "flex",
              gap: "0.5rem",
              justifyContent: "flex-end",
              flexWrap: "wrap",
              padding: "1rem 1.5rem",
              borderTop: "1px solid hsl(var(--border))",
            }}
          >
            {footer}
          </footer>
        )}
      </aside>
    </>
  );
}

/** Label/value pairs in a two-column grid, for detail panels. */
export function DetailList({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
        gap: "0.875rem 1.25rem",
        margin: 0,
      }}
    >
      {items.map(([label, value]) => (
        <div key={label}>
          <dt style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>{label}</dt>
          <dd style={{ margin: "0.125rem 0 0", fontSize: "0.875rem", fontWeight: 500 }}>
            {value ?? "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SubHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "1.5rem 0 0.625rem",
      }}
    >
      <h3
        style={{
          margin: 0,
          fontSize: "0.75rem",
          fontWeight: 600,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          color: "hsl(var(--muted-foreground))",
        }}
      >
        {children}
      </h3>
      {action}
    </div>
  );
}
