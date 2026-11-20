import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Phone, UserPlus, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Avatar, Panel, Pill, Segmented, Stat, type Tone } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";
import { Modal } from "@/components/app/Modal";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: "Team & Technicians — Structura" },
      {
        name: "description",
        content: "Field technician roster, shifts, utilization and credentials.",
      },
      { property: "og:title", content: "Team & Technicians — Structura" },
      {
        property: "og:description",
        content: "Field technician roster, shifts, utilization and credentials.",
      },
    ],
  }),
  component: Team,
});

const crew: {
  n: string;
  role: string;
  trade: string;
  status: string;
  tone: Tone;
  hours: number;
  pay: string;
  bill: string;
  rating: number;
  certs: string[];
}[] = [
  {
    n: "Marcus Sterling",
    role: "Master Plumber & Gas Fitter",
    trade: "Plumbing",
    status: "En Route",
    tone: "info",
    hours: 5.2,
    pay: "$55",
    bill: "$115",
    rating: 4.9,
    certs: ["Backflow Assembly", "Medical Gas 6010", "OSHA-10"],
  },
  {
    n: "Carlos Mendez",
    role: "Lead Commercial Electrician",
    trade: "Electrical",
    status: "On Site",
    tone: "success",
    hours: 6.5,
    pay: "$58",
    bill: "$125",
    rating: 4.8,
    certs: ["OSHA-30", "480V Arc Flash", "NFPA 70E"],
  },
  {
    n: "Sarah Jenkins",
    role: "Senior HVAC Specialist II",
    trade: "HVAC",
    status: "On Site",
    tone: "success",
    hours: 4.8,
    pay: "$52",
    bill: "$120",
    rating: 4.9,
    certs: ["EPA Universal", "R-410A Safety"],
  },
  {
    n: "David Vance",
    role: "Lead Pipefitter & Hydraulic Rig",
    trade: "Plumbing",
    status: "Central Hub",
    tone: "warning",
    hours: 2.5,
    pay: "$65",
    bill: "$130",
    rating: 4.7,
    certs: ["ASME IX Welder", "COI Verified"],
  },
  {
    n: "Elena Rostova",
    role: "BMS Controls Tech Lead",
    trade: "Electrical",
    status: "Standby",
    tone: "muted",
    hours: 1.0,
    pay: "$62",
    bill: "$140",
    rating: 5.0,
    certs: ["BACnet Certified", "Niagara 4"],
  },
];

function Team() {
  const [f, setF] = useState("All Crew");
  const [sel, setSel] = useState<string>("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    trades: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch data from API
  const { data: teamData, loading: teamLoading, error: teamError } = useApi<any>("/team");

  // Fallback to default data if API data not available
  const teamList = teamData?.data || [];

  // Set initial selected member when data loads
  useEffect(() => {
    if (teamList.length > 0 && !sel) {
      setSel(teamList[0].n);
    }
  }, [teamList, sel]);

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch("http://localhost/api/v1/team", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify({
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          phone: formData.phone,
          trades: formData.trades.split(",").map((t) => t.trim()),
        }),
      });

      if (response.ok) {
        setShowAddModal(false);
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          trades: "",
        });
        window.location.reload();
      } else {
        const error = await response.json();
        alert(`Error: ${error.message || "Failed to add team member"}`);
      }
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : "Failed to add team member"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const list = teamList.filter((c: any) => f === "All Crew" || c.trade === f);
  const p = teamList.find((c: any) => c.n === sel);
  return (
    <>
      <PageHeader section="Resources" title="Team" />
      {teamError && (
        <div
          style={{
            padding: "1rem",
            marginLeft: "1.25rem",
            marginRight: "1.25rem",
            marginTop: "1rem",
            backgroundColor: "hsl(var(--danger) / 0.1)",
            border: "1px solid hsl(var(--danger))",
            borderRadius: "0.5rem",
            color: "hsl(var(--danger))",
            fontSize: "0.875rem",
          }}
        >
          ⚠️ Error loading team: {teamError}
        </div>
      )}
      {teamLoading && (
        <div
          style={{
            padding: "1rem",
            marginLeft: "1.25rem",
            marginRight: "1.25rem",
            marginTop: "1rem",
            textAlign: "center",
            color: "hsl(var(--muted-foreground))",
          }}
        >
          Loading team...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.015em" }}>
              Team & Field Technicians
            </h1>
            <p style={{ fontSize: "0.875rem", color: `hsl(var(--muted-foreground))` }}>
              Austin Regional District · MEP
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Add Team Member
            </button>
            <button
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <UserPlus style={{ width: "1rem", height: "1rem" }} />
              Onboard Technician
            </button>
          </div>
        </div>
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1rem",
              width: "100%",
            }}
          >
            <Stat label="Active Field Force" value="18" delta="2" sub="14 dispatched" />
            <Stat label="Billable Utilization" value="91.4%" sub="Target 85%" />
            <Stat label="Safety & Compliance" value="100%" sub="2 renewals due" />
            <Stat label="CSAT Score" value="4.92" sub="142 rated" />
            <Stat label="Labor Run-Rate" value="$56.40/hr" sub="52.4% margin" />
          </div>
        </Panel>
        <Segmented
          options={["All Crew", "Plumbing", "Electrical", "HVAC"]}
          value={f}
          onChange={setF}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {list.map((c) => (
              <button
                key={c.n}
                onClick={() => setSel(c.n)}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                  gap: "1rem",
                  width: "100%",
                  borderRadius: "calc(var(--radius) * 1.75)",
                  border: `1px solid hsl(var(--border))`,
                  backgroundColor: sel === c.n ? `hsl(var(--brand) / 0.08)` : `hsl(var(--card))`,
                  padding: "1rem",
                  textAlign: "left",
                  cursor: "pointer",
                  boxShadow: sel === c.n ? `0 0 0 2px hsl(var(--brand))` : "none",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (sel !== c.n) {
                    e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.4)`;
                  }
                }}
                onMouseLeave={(e) => {
                  if (sel !== c.n) {
                    e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                  }
                }}
              >
                <Avatar name={c.n} />
                <div
                  style={{
                    minWidth: 0,
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.375rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{c.n}</span>
                    <Pill tone={c.tone}>{c.status}</Pill>
                    <span style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                      ★ {c.rating}
                    </span>
                  </div>
                  <p style={{ fontSize: "0.875rem", color: `hsl(var(--muted-foreground))` }}>
                    {c.role}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
                    {c.certs.map((x) => (
                      <Pill key={x}>{x}</Pill>
                    ))}
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: "0.875rem" }}>
                  <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                    Today's shift
                  </p>
                  <p style={{ fontWeight: 600 }}>
                    {c.hours}h{" "}
                    <span style={{ fontWeight: 400, color: `hsl(var(--muted-foreground))` }}>
                      / 8.0
                    </span>
                  </p>
                  <p style={{ fontSize: "0.75rem" }}>
                    Pay {c.pay}/h · Bill{" "}
                    <span style={{ color: `hsl(var(--brand))` }}>{c.bill}/h</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
          {p ? (
            <Panel style={{ height: "fit-content" }}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                  padding: "1rem",
                  fontSize: "0.875rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <Avatar name={p.n} style={{ width: "3rem", height: "3rem" }} />
                  <div>
                    <p style={{ fontWeight: 600 }}>{p.n}</p>
                    <p style={{ color: `hsl(var(--muted-foreground))` }}>{p.role}</p>
                  </div>
                </div>
                <button
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                    width: "100%",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    border: `1px solid hsl(var(--border))`,
                    paddingTop: "0.5rem",
                    paddingBottom: "0.5rem",
                    backgroundColor: "transparent",
                    cursor: "pointer",
                    transition: "background-color 0.15s ease",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.backgroundColor = `hsl(var(--accent))`)
                  }
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  <Phone style={{ width: "1rem", height: "1rem" }} />
                  (512) 555-0194
                </button>
                <p
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: `hsl(var(--muted-foreground))`,
                  }}
                >
                  Verified credentials
                </p>
                {p.certs.map((x) => (
                  <div
                    key={x}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      paddingLeft: "0.75rem",
                      paddingRight: "0.75rem",
                      paddingTop: "0.5rem",
                      paddingBottom: "0.5rem",
                    }}
                  >
                    <span>{x}</span>
                    <Pill tone="success">Valid</Pill>
                  </div>
                ))}
                <button
                  style={{
                    width: "100%",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    backgroundColor: `hsl(var(--primary))`,
                    paddingTop: "0.5rem",
                    paddingBottom: "0.5rem",
                    fontWeight: 500,
                    color: `hsl(var(--primary-foreground))`,
                    border: "none",
                    cursor: "pointer",
                    transition: "opacity 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                >
                  View Full Timesheet
                </button>
              </div>
            </Panel>
          ) : (
            <Panel style={{ height: "fit-content" }}>
              <div
                style={{
                  padding: "2rem",
                  textAlign: "center",
                  color: `hsl(var(--muted-foreground))`,
                }}
              >
                No data found
              </div>
            </Panel>
          )}
        </div>
      </div>

      {/* Add Team Member Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Team Member">
        <form
          onSubmit={handleAddTeam}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              First Name
            </label>
            <input
              type="text"
              value={formData.firstName}
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              placeholder="Enter first name"
              required
              style={{
                width: "100%",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 0.75rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Last Name
            </label>
            <input
              type="text"
              value={formData.lastName}
              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              placeholder="Enter last name"
              required
              style={{
                width: "100%",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 0.75rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Email
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="Enter email address"
              required
              style={{
                width: "100%",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 0.75rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Phone
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="Enter phone number"
              required
              style={{
                width: "100%",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 0.75rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.375rem",
                color: "hsl(var(--foreground))",
              }}
            >
              Trades (comma-separated)
            </label>
            <input
              type="text"
              value={formData.trades}
              onChange={(e) => setFormData({ ...formData, trades: e.target.value })}
              placeholder="e.g., Plumbing, Electrical, HVAC"
              required
              style={{
                width: "100%",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 0.75rem",
                fontSize: "0.875rem",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                boxSizing: "border-box",
              }}
            />
            <p
              style={{
                fontSize: "0.75rem",
                color: "hsl(var(--muted-foreground))",
                marginTop: "0.375rem",
              }}
            >
              Enter trades separated by commas (e.g., Plumbing, Electrical)
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: "0.75rem",
              paddingTop: "1rem",
              borderTop: "1px solid hsl(var(--border))",
            }}
          >
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              style={{
                flex: 1,
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                padding: "0.5rem 1rem",
                backgroundColor: "transparent",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "background-color 0.15s ease",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.5)`)
              }
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => {
                if (!isSubmitting) (e.currentTarget as HTMLButtonElement).style.opacity = "0.9";
              }}
              onMouseLeave={(e) => {
                if (!isSubmitting) (e.currentTarget as HTMLButtonElement).style.opacity = "1";
              }}
            >
              {isSubmitting ? "Adding..." : "Add Team Member"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
