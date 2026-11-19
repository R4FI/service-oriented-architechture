import { useEffect, useState, type ReactNode } from "react";
import { Bell, ChevronRight, Menu } from "lucide-react";
import { AppSidebar } from "./AppSidebar";
import { createContext, useContext } from "react";

const SidebarCtx = createContext<{ toggle: () => void; open: boolean }>({
  toggle: () => {},
  open: true,
});
export const useSidebarToggle = () => useContext(SidebarCtx);

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <SidebarCtx.Provider value={{ toggle: () => setOpen((o) => !o), open }}>
      <div
        style={{
          display: "flex",
          minHeight: "100vh",
          width: "100%",
          backgroundColor: "hsl(var(--shell))",
        }}
      >
        <AppSidebar open={open} onClose={() => setOpen(false)} />
        <main
          style={{
            minWidth: 0,
            flex: 1,
            padding: "0.5rem",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              minHeight: "calc(100vh - 1.5rem)",
              borderRadius: "1rem",
              border: "1px solid hsl(var(--border))",
              backgroundColor: "hsl(var(--background))",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {children}
          </div>
        </main>
      </div>
    </SidebarCtx.Provider>
  );
}

export function PageHeader({ section = "Navigation", title }: { section?: string; title: string }) {
  const { toggle } = useSidebarToggle();
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid hsl(var(--border))",
        paddingLeft: "1.25rem",
        paddingRight: "1.25rem",
        paddingTop: "1rem",
        paddingBottom: "1rem",
        gap: "1rem",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          fontSize: "0.875rem",
          flex: 1,
          minWidth: 0,
        }}
      >
        <button
          onClick={toggle}
          aria-label="Toggle menu"
          style={{
            borderRadius: "0.5rem",
            border: "1px solid hsl(var(--border))",
            padding: "0.375rem",
            color: "hsl(var(--muted-foreground))",
            backgroundColor: "hsl(var(--background))",
            cursor: "pointer",
            transition: "all 0.15s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            width: "2.25rem",
            height: "2.25rem",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.backgroundColor = "hsl(var(--accent))";
            (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--foreground))";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.backgroundColor = "hsl(var(--background))";
            (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
          }}
        >
          <Menu style={{ width: "1rem", height: "1rem" }} />
        </button>
        <span style={{ color: "hsl(var(--muted-foreground))" }}>{section}</span>
        <ChevronRight
          style={{
            width: "0.875rem",
            height: "0.875rem",
            color: "hsl(var(--muted-foreground))",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontWeight: 500,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </span>
      </div>
      <button
        aria-label="Notifications"
        style={{
          position: "relative",
          borderRadius: "0.5rem",
          padding: "0.375rem",
          color: "hsl(var(--muted-foreground))",
          backgroundColor: "transparent",
          border: "none",
          cursor: "pointer",
          transition: "all 0.15s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "2.25rem",
          height: "2.25rem",
          flexShrink: 0,
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.backgroundColor = "hsl(var(--accent))";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.backgroundColor = "transparent";
        }}
      >
        <Bell style={{ width: "1rem", height: "1rem" }} />
        <span
          style={{
            position: "absolute",
            right: "0.375rem",
            top: "0.375rem",
            width: "0.375rem",
            height: "0.375rem",
            borderRadius: "9999px",
            backgroundColor: "hsl(var(--danger))",
          }}
        />
      </button>
    </header>
  );
}
