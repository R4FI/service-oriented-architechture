import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, Phone, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";
import { Modal } from "@/components/app/Modal";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [
      { title: "Projects — Structura" },
      {
        name: "description",
        content: "Commercial accounts, multi-site service agreements, Bark partner work orders.",
      },
      { property: "og:title", content: "Projects — Structura" },
      {
        property: "og:description",
        content: "Commercial accounts, multi-site service agreements, Bark partner work orders.",
      },
    ],
  }),
  component: Projects,
});

const projects = [
  {
    id: "skyline",
    name: "Skyline Tower — Commercial High-Rise",
    client: "Skyline Property Group (Direct Commercial)",
    location: "New York, USA",
    value: "$340,000",
    period: "/ yr",
    status: "SELECTED",
    workOrders: "6 Active WOs",
    project: "3-Phase Panel Upgrade & Chiller Plant Overhaul",
    progress: 70,
    lead: "Carlos Mendez",
    nextInspection: "Tomorrow, 09:00",
    trades: ["Electrical", "HVAC"],
    sla: "24/7 Priority SLA",
    onSchedule: true,
    icon: "🏢",
  },
  {
    id: "metro",
    name: "Metro Plaza Shopping Center",
    client: "Bark Commercial Partner",
    location: "Austin, TX",
    value: "$185,000",
    period: " SLA",
    status: "BARK #BK-PR-4019",
    workOrders: "Urgent (2h Window)",
    project: "Grease Trap Replacement & Emergency Drain Jetting",
    progress: 45,
    lead: "Marcus Sterling",
    nextInspection: "4 Parts Staged (Central Hub)",
    trades: ["Commercial Plumbing", "Grease Interceptor"],
    sla: "Net Rate: $115/hr",
    onSchedule: false,
    icon: "🛍️",
  },
  {
    id: "greenfield",
    name: "Greenfield Villa Luxury Residences",
    client: "Greenfield Asset Mgmt",
    location: "Austin, TX",
    value: "$95,000",
    period: " Retainer",
    status: "Bark Lead #BK-7822",
    workOrders: "3 Units Staged",
    project: "Multi-Zone HVAC Heat Pump Retrofit & Thermostat Calibrations",
    progress: 50,
    lead: "Sarah Jenkins",
    nextInspection: "Pending Tech Check-in",
    trades: ["HVAC", "Ducting", "Ecobee Pro"],
    sla: "Scheduled Completion: Friday",
    onSchedule: false,
    icon: "🏰",
  },
  {
    id: "saphire",
    name: "Saphire House Medical Suites",
    client: "Saphire Healthcare Trust",
    location: "Boston, MA",
    value: "$210,000",
    period: " MSA",
    status: "DIRECT MSA",
    workOrders: "Medical Compliant",
    project: "Cleanroom Medical Gas Line Backflow Prevention & Certification",
    progress: 60,
    lead: "David Vance (Sub)",
    nextInspection: "Annual Recertification",
    trades: ["Certified MedGas", "Plumbing", "Compliance Seal"],
    sla: "Zero-Downtime Protocol",
    onSchedule: true,
    icon: "🏥",
  },
  {
    id: "apex",
    name: "Apex Logistics Depot Bay 4",
    client: "Apex Freight Solutions",
    location: "Chicago, IL",
    value: "$120,000",
    period: "",
    status: "BARK #BK-IL-1180",
    workOrders: "Phase 1",
    project: "High-Bay Industrial LED Conversion & Dock Leveler Hydraulics",
    progress: 25,
    lead: "Ludvig Riskt",
    nextInspection: "Dispatcher: Ludvig Riskt",
    trades: ["Hydraulics", "High-Bay Electric"],
    sla: "",
    onSchedule: true,
    icon: "🏭",
  },
];

function Projects() {
  const [selected, setSelected] = useState<string>("");
  const [filter, setFilter] = useState("All Facilities (24)");
  const [trade, setTrade] = useState("All");
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    location: "",
    startDate: "",
    endDate: "",
    manager: "",
    budget: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch data from API
  const {
    data: projectsData,
    loading: projectsLoading,
    error: projectsError,
  } = useApi<any>("/projects");

  // Fallback to default data if API data not available
  const projectsList = projectsData?.data || [];

  // Set initial selected project when data loads
  useEffect(() => {
    if (projectsList.length > 0 && !selected) {
      setSelected(projectsList[0].id);
    }
  }, [projectsList, selected]);

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch("http://localhost/api/v1/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify({
          ...formData,
          budget: Number(formData.budget),
          startDate: new Date(formData.startDate),
          endDate: new Date(formData.endDate),
        }),
      });

      if (response.ok) {
        setShowAddModal(false);
        setFormData({
          name: "",
          location: "",
          startDate: "",
          endDate: "",
          manager: "",
          budget: "",
        });
        window.location.reload();
      } else {
        const error = await response.json();
        alert(`Error: ${error.message || "Failed to add project"}`);
      }
    } catch (error) {
      alert(`Error: ${error instanceof Error ? error.message : "Failed to add project"}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Find selected project for the dossier panel
  const selectedProject =
    projectsList && projectsList.length > 0
      ? projectsList.find((proj: any) => proj.id === selected) || projectsList[0]
      : null;

  return (
    <>
      <PageHeader section="Workspace" title="Projects & Client Facilities" />
      {projectsError && (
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
          ⚠️ Error loading projects: {projectsError}
        </div>
      )}
      {projectsLoading && (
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
          Loading projects...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            minWidth: 0,
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 500,
              textTransform: "uppercase",
              color: `hsl(var(--muted-foreground))`,
            }}
          >
            Workspace /{" "}
            <span style={{ color: `hsl(var(--brand))` }}>Projects & Client Facilities</span>
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <h1 style={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.02em", margin: 0 }}>
              Projects & Client Facilities
            </h1>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                borderRadius: "0.5rem",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Add Project
            </button>
          </div>
          <p
            style={{
              fontSize: "0.875rem",
              color: `hsl(var(--muted-foreground))`,
              maxWidth: "48rem",
            }}
          >
            Commercial accounts, multi-site service agreements, Bark partner work orders, and
            facility blueprint compliance.
          </p>
        </div>

        {/* Stats Row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "1rem",
          }}
        >
          <Stat
            label="Active Client Sites"
            value="24"
            delta="3 this qtr"
            sub="98% SLA compliance"
          />
          <Stat
            label="Total Contract Value"
            value="$1,480,250"
            delta="+12.4% YoY"
            sub="18 Multi-Year Retainers"
          />
          <Stat label="Active Field Projects" value="34 Ongoing" sub="6 Urgent < 4h" />
          <Stat label="Bark Work Share" value="42% Volume" sub="$384k YTD" />
          <Stat label="Invoices / WIP" value="$94,320" sub="8 Pending" />
        </div>

        {/* Filter Pills */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
            backgroundColor: `hsl(var(--card))`,
            padding: "0.5rem",
            borderRadius: "calc(var(--radius) * 1.75)",
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            {[
              "All Facilities (24)",
              "Bark Partner (14)",
              "Direct Commercial (10)",
              "Under Maintenance (5)",
            ].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  paddingLeft: "1rem",
                  paddingRight: "1rem",
                  paddingTop: "0.375rem",
                  paddingBottom: "0.375rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: filter === f ? `hsl(var(--brand))` : `transparent`,
                  color:
                    filter === f
                      ? `hsl(var(--primary-foreground))`
                      : `hsl(var(--muted-foreground))`,
                  fontWeight: filter === f ? 600 : 400,
                  fontSize: "0.75rem",
                  textTransform: "uppercase",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (filter !== f) e.currentTarget.style.color = `hsl(var(--foreground))`;
                }}
                onMouseLeave={(e) => {
                  if (filter !== f) e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                }}
              >
                {f}
              </button>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              fontSize: "0.75rem",
              textTransform: "uppercase",
              color: `hsl(var(--muted-foreground))`,
            }}
          >
            <span>SLA Filter:</span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                fontSize: "0.75rem",
                paddingLeft: "0.5rem",
                paddingRight: "0.5rem",
                paddingTop: "0.25rem",
                paddingBottom: "0.25rem",
                borderRadius: "9999px",
                backgroundColor: `hsl(var(--muted))`,
                color: `hsl(var(--foreground))`,
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  width: "0.375rem",
                  height: "0.375rem",
                  borderRadius: "50%",
                  backgroundColor: `hsl(var(--brand))`,
                }}
              ></span>
              24/7 Monitored
            </span>
          </div>
        </div>

        {/* Main Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          {/* Left: Projects List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {/* Search Box */}
            <div
              style={{
                backgroundColor: `hsl(var(--card))`,
                padding: "1rem",
                borderRadius: "calc(var(--radius) * 1.75)",
                boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              <input
                type="text"
                placeholder="Search by facility name, client, address..."
                style={{
                  width: "100%",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  border: `1px solid hsl(var(--border))`,
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.875rem",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  color: `hsl(var(--foreground))`,
                }}
              />
              <div
                style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}
              >
                <span
                  style={{
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    color: `hsl(var(--muted-foreground))`,
                    fontWeight: 500,
                    marginRight: "0.25rem",
                  }}
                >
                  Trade:
                </span>
                {["All", "Plumbing", "HVAC", "Electrical"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTrade(t)}
                    style={{
                      paddingLeft: "0.5rem",
                      paddingRight: "0.5rem",
                      paddingTop: "0.25rem",
                      paddingBottom: "0.25rem",
                      borderRadius: "calc(var(--radius) * 0.8)",
                      backgroundColor: trade === t ? `hsl(var(--brand))` : `hsl(var(--muted))`,
                      color:
                        trade === t ? `hsl(var(--primary-foreground))` : `hsl(var(--foreground))`,
                      fontSize: "0.75rem",
                      fontWeight: trade === t ? 600 : 400,
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Project Cards */}
            {projectsList.map((project: any) => (
              <button
                key={project.id}
                onClick={() => setSelected(project.id)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  borderRadius: "calc(var(--radius) * 1.75)",
                  border: `1px solid hsl(var(--border))`,
                  backgroundColor:
                    selected === project.id ? `hsl(var(--brand) / 0.08)` : `hsl(var(--card))`,
                  padding: "1rem",
                  cursor: "pointer",
                  boxShadow:
                    selected === project.id
                      ? `0 0 0 2px hsl(var(--brand))`
                      : "0 1px 3px rgba(0,0,0,0.08)",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (selected !== project.id) {
                    e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (selected !== project.id) {
                    e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.08)";
                  }
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.75rem",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>{project.icon}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: "0.875rem" }}>
                          {project.name}
                        </span>
                        <Pill tone={selected === project.id ? "info" : "muted"}>
                          {project.status}
                        </Pill>
                      </div>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: `hsl(var(--muted-foreground))`,
                          marginTop: "0.25rem",
                        }}
                      >
                        Client: {project.client} • {project.location}
                      </p>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>
                      {project.value}
                      {project.period}
                    </div>
                    <span style={{ fontSize: "0.75rem", color: `hsl(var(--brand))` }}>
                      {project.workOrders}
                    </span>
                  </div>
                </div>

                {/* Progress Section */}
                <div
                  style={{
                    marginTop: "0.75rem",
                    backgroundColor: `hsl(var(--muted) / 0.6)`,
                    padding: "0.75rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.875rem",
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{project.project}</span>
                    <span style={{ fontWeight: 600, color: `hsl(var(--brand))` }}>
                      {project.progress}%
                    </span>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: "0.5rem",
                      borderRadius: "9999px",
                      backgroundColor: `hsl(var(--muted))`,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        backgroundColor: `hsl(var(--brand))`,
                        borderRadius: "9999px",
                        width: `${project.progress}%`,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                      fontSize: "0.75rem",
                      color: `hsl(var(--muted-foreground))`,
                    }}
                  >
                    <span>
                      Lead:{" "}
                      <strong style={{ color: `hsl(var(--foreground))` }}>{project.lead}</strong>
                    </span>
                    <span style={{ color: `hsl(var(--muted-foreground))` }}>•</span>
                    <span>{project.nextInspection}</span>
                  </div>
                </div>

                {/* Tags & Status */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: "0.75rem",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {project.trades.map((t) => (
                      <Pill key={t} tone="muted">
                        {t}
                      </Pill>
                    ))}
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: project.onSchedule ? `hsl(var(--success))` : `hsl(var(--warning))`,
                      fontWeight: 500,
                    }}
                  >
                    {project.onSchedule ? "✓ On Schedule" : "⚠ At Risk"}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Right: Dossier Panel */}
          <Panel style={{ height: "fit-content" }}>
            {selectedProject ? (
              <div
                style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                {/* Header */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}
                  >
                    <span style={{ fontSize: "2rem" }}>{selectedProject.icon}</span>
                    <div>
                      <h2 style={{ fontWeight: 700, fontSize: "1rem" }}>{selectedProject.name}</h2>
                      <Pill tone="info">{selectedProject.status}</Pill>
                    </div>
                  </div>
                </div>

                {/* Quick Facts */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.5rem",
                    backgroundColor: `hsl(var(--muted) / 0.6)`,
                    padding: "0.75rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                  }}
                >
                  <div>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Client
                    </p>
                    <p style={{ fontWeight: 600, fontSize: "0.875rem" }}>
                      {selectedProject.client}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      Location
                    </p>
                    <p style={{ fontWeight: 600, fontSize: "0.875rem" }}>
                      {selectedProject.location}
                    </p>
                  </div>
                </div>

                {/* Work Orders */}
                <div>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      fontWeight: 600,
                      color: `hsl(var(--muted-foreground))`,
                      marginBottom: "0.5rem",
                    }}
                  >
                    Active Work Orders
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {[
                      {
                        title: "WO-8842: Chiller Tower Loop Flush",
                        amount: "$14,500",
                        status: "Active",
                      },
                      {
                        title: "WO-8901: Emergency Zone 4 Valve",
                        amount: "$3,200",
                        status: "Staged",
                      },
                      {
                        title: "WO-8740: Annual Backflow Cert",
                        amount: "$1,850",
                        status: "Queued",
                      },
                    ].map((wo) => (
                      <div
                        key={wo.title}
                        style={{
                          padding: "0.5rem 0.75rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          border: `1px solid hsl(var(--border))`,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: "0.75rem",
                        }}
                      >
                        <span style={{ fontWeight: 500 }}>{wo.title}</span>
                        <span style={{ fontWeight: 600, color: `hsl(var(--brand))` }}>
                          {wo.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Staged Materials */}
                <div>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      fontWeight: 600,
                      color: `hsl(var(--muted-foreground))`,
                      marginBottom: "0.5rem",
                    }}
                  >
                    Staged Parts in Crib
                  </p>
                  <div
                    style={{
                      backgroundColor: `hsl(var(--muted) / 0.4)`,
                      borderRadius: "calc(var(--radius) * 1.2)",
                      padding: "0.75rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                      fontSize: "0.75rem",
                    }}
                  >
                    {[
                      '4x 3" Flanged Gate Valves',
                      "2x Honeywell Pro Commercial Controllers",
                      "1x Rothenberger Pipe Press Kit",
                    ].map((item) => (
                      <div key={item} style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>{item}</span>
                        <span style={{ color: `hsl(var(--muted-foreground))` }}>On Hand</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    paddingTop: "0.5rem",
                  }}
                >
                  <button
                    style={{
                      width: "100%",
                      backgroundColor: `hsl(var(--brand))`,
                      color: `hsl(var(--primary-foreground))`,
                      padding: "0.5rem",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: "none",
                      fontWeight: 600,
                      fontSize: "0.875rem",
                      cursor: "pointer",
                      transition: "opacity 0.15s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                  >
                    + Create Work Order
                  </button>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                    <button
                      style={{
                        backgroundColor: `hsl(var(--muted))`,
                        color: `hsl(var(--foreground))`,
                        padding: "0.5rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        border: "none",
                        fontWeight: 500,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.25rem",
                        transition: "background-color 0.15s ease",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.8)`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)
                      }
                    >
                      <Eye style={{ width: "0.875rem", height: "0.875rem" }} /> Blueprint
                    </button>
                    <button
                      style={{
                        backgroundColor: `hsl(var(--muted))`,
                        color: `hsl(var(--foreground))`,
                        padding: "0.5rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        border: "none",
                        fontWeight: 500,
                        fontSize: "0.75rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.25rem",
                        transition: "background-color 0.15s ease",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.8)`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)
                      }
                    >
                      <Phone style={{ width: "0.875rem", height: "0.875rem" }} /> Contact Lead
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: "2rem",
                  textAlign: "center",
                  color: `hsl(var(--muted-foreground))`,
                }}
              >
                No data found
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Add Project Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add New Project">
        <form
          onSubmit={handleAddProject}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Project Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Skyline Tower"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Location
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="e.g., Downtown"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                Start Date
              </label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                }}
              >
                End Date
              </label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Project Manager
            </label>
            <input
              type="text"
              value={formData.manager}
              onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
              placeholder="e.g., John Doe"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.875rem",
                fontWeight: 500,
                marginBottom: "0.25rem",
              }}
            >
              Budget ($)
            </label>
            <input
              type="number"
              value={formData.budget}
              onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
              placeholder="e.g., 100000"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                borderRadius: "0.375rem",
                fontWeight: 500,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Adding..." : "Add Project"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
