import { useState, useEffect } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { ChevronDown, MoreHorizontal, X, LogOut } from "lucide-react";
import { navGroups } from "./nav";
import { useSecureStorage } from "@/hooks/useSecureStorage";

interface AppSidebarProps {
  open: boolean;
  onClose: () => void;
}

export function AppSidebar({ open, onClose }: AppSidebarProps) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { getAuthInfo, clearAll } = useSecureStorage();
  const authInfo = getAuthInfo();

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    Navigation: true,
    Resources: true,
  });
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" && window.innerWidth >= 1024,
  );
  const [userInitials, setUserInitials] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    // Generate initials from user name
    if (authInfo?.name) {
      const names = authInfo.name.split(" ");
      const initials = names.map((n) => n.charAt(0).toUpperCase()).join("");
      setUserInitials(initials.slice(0, 2));
    }
  }, [authInfo]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    const token = authInfo?.token;

    try {
      // Call sign-out endpoint if token exists
      if (token) {
        await fetch("http://localhost/api/v1/auth/signout", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "X-User-ID": authInfo.userId,
          },
        });
      }
    } catch (error) {
      console.error("Sign out request failed:", error);
    } finally {
      // Clear all stored data regardless of API response
      clearAll();
      setIsSigningOut(false);

      // Close sidebar if on mobile
      if (!isDesktop) {
        onClose();
      }

      // Redirect to signin
      navigate({ to: "/signin" });
    }
  };

  const getLinkStyle = (to: string) => ({
    display: "flex",
    alignItems: "center",
    gap: "0.625rem",
    borderRadius: "0.5rem",
    paddingLeft: "0.625rem",
    paddingRight: "0.625rem",
    paddingTop: "0.375rem",
    paddingBottom: "0.375rem",
    fontSize: "0.875rem",
    transition: "all 0.15s ease",
    cursor: "pointer",
    textDecoration: "none",
    color:
      path === to
        ? "hsl(var(--sidebar-accent-foreground))"
        : "hsl(var(--sidebar-foreground) / 0.8)",
    backgroundColor: path === to ? "hsl(var(--sidebar-accent))" : "transparent",
    fontWeight: path === to ? 500 : 400,
    boxShadow:
      path === to
        ? "0 1px 2px 0 rgba(0, 0, 0, 0.05), inset 0 0 0 1px hsl(var(--sidebar-border))"
        : "none",
  });

  return (
    <>
      {/* Mobile overlay */}
      {!isDesktop && (
        <div
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 30,
            backgroundColor: "hsl(var(--foreground) / 0.2)",
            transition: "opacity 0.15s ease",
            opacity: open ? 1 : 0,
            pointerEvents: open ? "auto" : "none",
          }}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{
          position: isDesktop ? "sticky" : "fixed",
          top: 0,
          left: 0,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          width: isDesktop ? (open ? "16rem" : "0") : "16rem",
          backgroundColor: "hsl(var(--sidebar))",
          padding: isDesktop ? (open ? "0.75rem" : "0") : "0.75rem",
          transition: isDesktop ? "width 0.3s ease, padding 0.3s ease" : "transform 0.3s ease",
          transform: !isDesktop && !open ? "translateX(-100%)" : "translateX(0)",
          height: "100vh",
          overflow: isDesktop && !open ? "hidden" : "auto",
          flexShrink: 0,
          borderRight: isDesktop && open ? "1px solid hsl(var(--sidebar-border))" : "none",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingLeft: "0.5rem",
            paddingRight: "0.5rem",
            paddingTop: "0.5rem",
            paddingBottom: "0.5rem",
            opacity: isDesktop && !open ? 0 : 1,
            transition: "opacity 0.3s ease",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <img
              src="/logo.png"
              alt="Structura Logo"
              style={{
                width: "2.75rem",
                height: "2.75rem",
                borderRadius: "0.5rem",
                objectFit: "contain",
                flexShrink: 0,
              }}
            />
            <span style={{ fontWeight: 600, letterSpacing: "-0.025em", whiteSpace: "nowrap" }}>
              Structura
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              borderRadius: "0.375rem",
              padding: "0.25rem",
              color: "hsl(var(--muted-foreground))",
              backgroundColor: "transparent",
              border: "none",
              cursor: "pointer",
              transition: "all 0.15s ease",
              display: isDesktop ? "none" : "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor = "hsl(var(--accent))";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.backgroundColor = "transparent";
            }}
            aria-label="Close menu"
          >
            <X style={{ width: "1rem", height: "1rem" }} />
          </button>
          <MoreHorizontal
            style={{
              width: "1rem",
              height: "1rem",
              color: "hsl(var(--muted-foreground))",
              display: isDesktop ? "block" : "none",
              flexShrink: 0,
            }}
          />
        </div>

        {/* Navigation */}
        <nav
          style={{
            marginTop: "1rem",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
            opacity: isDesktop && !open ? 0 : 1,
            transition: "opacity 0.3s ease",
          }}
        >
          {navGroups.map((g) => (
            <div key={g.title}>
              <button
                onClick={() => setExpanded((e) => ({ ...e, [g.title]: !e[g.title] }))}
                style={{
                  display: "flex",
                  width: "100%",
                  alignItems: "center",
                  gap: "0.625rem",
                  borderRadius: "0.5rem",
                  paddingLeft: "0.625rem",
                  paddingRight: "0.625rem",
                  paddingTop: "0.375rem",
                  paddingBottom: "0.375rem",
                  fontSize: "0.875rem",
                  color: "hsl(var(--sidebar-foreground))",
                  backgroundColor: "transparent",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                    "hsl(var(--sidebar-accent) / 0.7)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.backgroundColor = "transparent";
                }}
              >
                <g.icon style={{ width: "1rem", height: "1rem", flexShrink: 0 }} />
                <span style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap" }}>{g.title}</span>
                <ChevronDown
                  style={{
                    width: "0.875rem",
                    height: "0.875rem",
                    transition: "transform 0.15s ease",
                    transform: expanded[g.title] ? "rotate(180deg)" : "rotate(0deg)",
                    flexShrink: 0,
                  }}
                />
              </button>
              {expanded[g.title] && (
                <div
                  style={{
                    marginLeft: "0.75rem",
                    marginTop: "0.25rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.125rem",
                    paddingLeft: "0.375rem",
                  }}
                >
                  {g.items.map((i) => (
                    <Link
                      key={i.to}
                      to={i.to}
                      style={getLinkStyle(i.to) as React.CSSProperties}
                      onClick={() => {
                        if (!isDesktop) onClose();
                      }}
                      onMouseEnter={(e) => {
                        if (path !== i.to) {
                          (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                            "hsl(var(--sidebar-accent) / 0.7)";
                          (e.currentTarget as HTMLAnchorElement).style.color =
                            "hsl(var(--sidebar-accent-foreground))";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (path !== i.to) {
                          (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                            "transparent";
                          (e.currentTarget as HTMLAnchorElement).style.color =
                            "hsl(var(--sidebar-foreground) / 0.8)";
                        }
                      }}
                    >
                      <i.icon style={{ width: "1rem", height: "1rem", flexShrink: 0 }} />
                      <span style={{ flex: 1, whiteSpace: "nowrap" }}>{i.title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        {/* Footer - User Info & Sign Out */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.125rem",
            paddingTop: "0.5rem",
            borderTop: "1px solid hsl(var(--sidebar-border))",
            marginTop: "0.5rem",
            opacity: isDesktop && !open ? 0 : 1,
            transition: "opacity 0.3s ease",
          }}
        >
          {authInfo && (
            <div
              style={{
                marginTop: "0.75rem",
                paddingTop: "0.75rem",
                paddingBottom: "0.5rem",
                display: "flex",
                alignItems: "center",
                gap: "0.625rem",
                paddingLeft: "0.625rem",
                paddingRight: "0.625rem",
                borderTop: "1px solid hsl(var(--sidebar-border))",
              }}
            >
              <div
                style={{
                  display: "grid",
                  width: "1.75rem",
                  height: "1.75rem",
                  placeItems: "center",
                  borderRadius: "9999px",
                  backgroundColor: "hsl(var(--brand-soft))",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "hsl(var(--brand))",
                  flexShrink: 0,
                }}
              >
                {userInitials || "U"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    margin: 0,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {authInfo.name || "User"}
                </p>
                <p
                  style={{
                    fontSize: "0.75rem",
                    color: "hsl(var(--muted-foreground))",
                    margin: "0.125rem 0 0 0",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {authInfo.userRole}
                </p>
              </div>
              <button
                onClick={handleSignOut}
                disabled={isSigningOut}
                style={{
                  backgroundColor: "transparent",
                  border: "none",
                  color: "hsl(var(--muted-foreground))",
                  cursor: isSigningOut ? "not-allowed" : "pointer",
                  padding: "0.375rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "0.375rem",
                  transition: "all 0.15s ease",
                  flexShrink: 0,
                  opacity: isSigningOut ? 0.5 : 1,
                }}
                onMouseEnter={(e) => {
                  if (!isSigningOut) {
                    (e.currentTarget as HTMLButtonElement).style.backgroundColor =
                      "hsl(var(--accent))";
                    (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--foreground))";
                  }
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.backgroundColor = "transparent";
                  (e.currentTarget as HTMLButtonElement).style.color =
                    "hsl(var(--muted-foreground))";
                }}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut style={{ width: "1rem", height: "1rem" }} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
