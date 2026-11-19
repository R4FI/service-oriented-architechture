import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      style={{
        overflow: "hidden",
        borderRadius: "0.625rem",
        border: "1px solid hsl(var(--border))",
        backgroundColor: "hsl(var(--card))",
        boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
      }}
      className={className}
    >
      {title && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid hsl(var(--border))",
            padding: "0.75rem 1rem",
          }}
        >
          <h3 style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  delta,
  sub,
}: {
  label: string;
  value: ReactNode;
  delta?: string;
  sub?: ReactNode;
}) {
  return (
    <div style={{ padding: "1rem" }}>
      <p style={{ fontSize: "0.875rem", color: "hsl(var(--muted-foreground))", margin: 0 }}>
        {label}
      </p>
      <div
        style={{
          marginTop: "0.75rem",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            fontSize: "1.5rem",
            fontWeight: 600,
            letterSpacing: "-0.025em",
          }}
        >
          {value}
        </span>
        {delta && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.125rem",
              borderRadius: "0.375rem",
              backgroundColor: "hsl(var(--success-soft))",
              color: "hsl(var(--success))",
              paddingLeft: "0.375rem",
              paddingRight: "0.375rem",
              paddingTop: "0.125rem",
              paddingBottom: "0.125rem",
              fontSize: "0.75rem",
              fontWeight: 500,
              whiteSpace: "nowrap",
            }}
          >
            <ArrowUpRight style={{ width: "0.75rem", height: "0.75rem" }} />
            {delta}
          </span>
        )}
      </div>
      {sub && (
        <p
          style={{
            marginTop: "0.5rem",
            fontSize: "0.75rem",
            color: "hsl(var(--muted-foreground))",
            margin: 0,
          }}
        >
          {sub}
        </p>
      )}
    </div>
  );
}

const tones = {
  info: {
    bg: "hsl(var(--info-soft))",
    text: "hsl(var(--info))",
  },
  success: {
    bg: "hsl(var(--success-soft))",
    text: "hsl(var(--success))",
  },
  warning: {
    bg: "hsl(var(--warning-soft))",
    text: "hsl(var(--warning))",
  },
  danger: {
    bg: "hsl(var(--danger-soft))",
    text: "hsl(var(--danger))",
  },
  brand: {
    bg: "hsl(var(--brand-soft))",
    text: "hsl(var(--brand))",
  },
  muted: {
    bg: "hsl(var(--muted))",
    text: "hsl(var(--muted-foreground))",
  },
  default: {
    bg: "hsl(var(--muted))",
    text: "hsl(var(--muted-foreground))",
  },
} as const;
export type Tone = keyof typeof tones;

export function Pill({ tone = "muted", children }: { tone?: Tone; children: ReactNode }) {
  const colors = tones[tone] || tones.default;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        whiteSpace: "nowrap",
        borderRadius: "0.375rem",
        paddingLeft: "0.375rem",
        paddingRight: "0.375rem",
        paddingTop: "0.125rem",
        paddingBottom: "0.125rem",
        fontSize: "0.75rem",
        fontWeight: 500,
        backgroundColor: colors.bg,
        color: colors.text,
      }}
    >
      {children}
    </span>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div>
      <span style={{ fontSize: "0.75rem" }}>{value}%</span>
      <div
        style={{
          marginTop: "0.25rem",
          height: "0.25rem",
          width: "100%",
          borderRadius: "9999px",
          backgroundColor: "hsl(var(--muted))",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "0.25rem",
            borderRadius: "9999px",
            backgroundColor: "hsl(var(--brand))",
            width: `${value}%`,
            transition: "width 0.2s ease",
          }}
        />
      </div>
    </div>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div
      style={{
        display: "inline-flex",
        borderRadius: "0.5rem",
        backgroundColor: "hsl(var(--muted))",
        padding: "0.125rem",
        fontSize: "0.875rem",
      }}
    >
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          style={{
            borderRadius: "0.375rem",
            paddingLeft: "0.75rem",
            paddingRight: "0.75rem",
            paddingTop: "0.25rem",
            paddingBottom: "0.25rem",
            border: "none",
            backgroundColor: value === o ? "hsl(var(--background))" : "transparent",
            color: value === o ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
            fontWeight: value === o ? 500 : 400,
            boxShadow: value === o ? "0 1px 2px 0 rgba(0, 0, 0, 0.05)" : "none",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
          onMouseEnter={(e) => {
            if (value !== o) {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--foreground))";
            }
          }}
          onMouseLeave={(e) => {
            if (value !== o) {
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
            }
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const i = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <div
      style={{
        display: "grid",
        width: "2rem",
        height: "2rem",
        flexShrink: 0,
        placeItems: "center",
        borderRadius: "9999px",
        backgroundColor: "hsl(var(--primary))",
        color: "hsl(var(--primary-foreground))",
        fontSize: "0.75rem",
        fontWeight: 600,
      }}
      className={className}
    >
      {i}
    </div>
  );
}

export function ShowAll() {
  return (
    <button
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.25rem",
        fontSize: "0.875rem",
        fontWeight: 500,
        background: "none",
        border: "none",
        color: "hsl(var(--foreground))",
        cursor: "pointer",
        textDecoration: "none",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.textDecoration = "underline";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.textDecoration = "none";
      }}
    >
      Show All <ArrowUpRight style={{ width: "0.875rem", height: "0.875rem" }} />
    </button>
  );
}
