import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Search,
  Download,
  Filter,
  Plus,
  CheckCircle,
  AlertTriangle,
  FileText,
  Phone,
  Radio,
  MoreVertical,
  MapPin,
  Zap,
} from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApi } from "@/hooks/useApi";

export const Route = createFileRoute("/site-reports")({
  head: () => ({
    meta: [
      { title: "Site Reports & Field Daily Logs — Structura" },
      {
        name: "description",
        content:
          "OSHA safety logs, daily foreman field observations, Bark partner milestone sign-offs, and subcontractor punchlists.",
      },
      { property: "og:title", content: "Site Reports & Field Daily Logs — Structura" },
      {
        property: "og:description",
        content:
          "OSHA safety logs, daily foreman field observations, Bark partner milestone sign-offs, and subcontractor punchlists.",
      },
    ],
  }),
  component: SiteReports,
});

const reports = [
  {
    id: "#SR-2024-0982",
    title: "Skyline Tower — 3-Phase Switchgear & Mechanical Penthouse Daily Log",
    facility: "Skyline Tower — Commercial High-Rise",
    address: "300 Colorado St, Austin, TX 78701",
    trade: "CSI Div 26 (Electrical)",
    type: "Direct Commercial MSA",
    inspector: "Carlos Mendez",
    role: "Lead Commercial Electrician",
    van: "Van #02",
    status: "Pending PM Approval",
    statusTone: "warning",
    badge2: "OSHA-30 Verified",
    filed: "Today, 14:15 CST",
    observations:
      "Completed high-voltage busbar torquing and thermal imaging scan on 480V distribution panel B. 4 hours logged with apprentice; zero arc-flash incidents. Verified LOTO lockbox key handoff to building engineer Mr. Arthur Douglas.",
    attachments: [
      "Thermal Scan IR-992.png (ΔT < 4°C)",
      "Snap-on TechAngle Calibration Cert",
      "Signed JHA / LOTO Form (PDF)",
    ],
    metrics: {
      onSite: "4 on site",
      tools: "18 Tools logged",
      hours: "6.5 Total Hours",
      safety: "Zero Safety Incidents Recorded",
    },
    selected: true,
  },
  {
    id: "Bark Partner SLA #BK-8842",
    title: "Metro Plaza Shopping Center — Emergency Grease Trap Remediation Sign-Off",
    facility: "Metro Plaza Shopping Center",
    trade: "CSI Div 22 (Commercial Plumbing)",
    type: "Commercial Plumbing",
    inspector: "Marcus Sterling",
    role: "Master Plumber",
    van: "Van #04",
    status: "Approved & Billed",
    statusTone: "success",
    badge2: "Bark 4.9★ Rated",
    filed: "Today, 12:40 CST",
    observations:
      'Hydrojetting completed on main grease interceptor lines. Flushed 140ft of 4" cast iron line with 3,500 PSI. Client representative signed digital manifest on-site; line velocity restored to full design specs.',
    metrics: {
      videos: "2 SeeSnake Video Stills",
      value: "$3,200 Work Value",
      sla: "2.5h RESPONSE SLA MET",
    },
    selected: false,
  },
  {
    id: "Bark Project #BK-7822",
    title: "Greenfield Villa Luxury Residences — Multi-Zone Heat Pump Commissioning",
    facility: "Greenfield Villa Luxury Residences",
    trade: "CSI Div 23 (HVAC Retrofit)",
    type: "HVAC Retrofit",
    inspector: "Sarah Jenkins",
    role: "Senior HVAC Specialist II",
    van: "Van #01",
    status: "Approved",
    statusTone: "success",
    badge2: "SEER2 Compliant",
    filed: "Today, 11:15 CST",
    observations:
      "System evacuation to 350 microns held for 30 minutes without decay. R-410A factory trim charge calibrated (+4.2 lbs). All 4 multi-split wall units synced with client Wi-Fi mesh and tested in heating/cooling cycles.",
    metrics: {
      techs: "2 Technicians",
      carrier: "Carrier 38MAR Verified",
      sound: "54 dB Whisper Sound Floor",
      cert: "AHRI Cert #902184",
    },
    selected: false,
  },
  {
    id: "Subcontractor 1099",
    title: "Apex Logistics Depot Bay 4 — Hydraulic Dock Leveler Cylinder Safety Audit",
    facility: "Apex Logistics Depot Bay 4",
    trade: "Hydraulics & Structural Safety",
    type: "Subcontractor 1099",
    inspector: "David Vance",
    role: "Sub / Vance Hydraulic Co",
    status: "Action Required",
    statusTone: "danger",
    filed: "Today, 09:30 CST",
    observations:
      "Safety Alert: Hydraulic hose micro-abrasion noted on Bay 4 secondary ram. Replacement Parker 5000psi hose ordered from Central Crib; Bay 4 tagged out with red lock #442 until swap is completed.",
    isCritical: true,
    selected: false,
  },
];

const oshaChecklist = [
  {
    item: "Pre-task Hazard Analysis (JHA) Completed & Signed",
    detail: "Audited by C. Mendez @ 07:45 CST",
    verified: true,
  },
  {
    item: "Lockout / Tagout (LOTO) 480V Arc Isolation Confirmed",
    detail: "Padlock #3092 • Breaker Main SW-B",
    verified: true,
  },
  {
    item: "PPE Level 4 Arc-Rated Suit (40 cal/cm²) Inspected",
    detail: "Salisbury Pro-Wear tested 10/2024",
    verified: true,
  },
  {
    item: "Fall Protection & Guardrail Clearance Deck",
    detail: "DBI-SALA Twin Leg Shock Lanyards",
    verified: true,
  },
  {
    item: "Noise Exposure Dosimeter: 84 dBA (Caution)",
    detail: "Near 85 dBA threshold • Ear defense enforced",
    verified: false,
  },
];

function SiteReports() {
  const [selected, setSelected] = useState<string>("");
  const [view, setView] = useState("All Reports");
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    projectId: "",
    title: "",
    description: "",
    workCompleted: "",
  });

  // Fetch data from API
  const {
    data: reportsData,
    loading: reportsLoading,
    error: reportsError,
  } = useApi<any>("/site-reports");

  // Fallback to default data if API data not available
  const reportsList = reportsData?.data || [];

  // Set initial selected report when data loads
  useEffect(() => {
    if (reportsList.length > 0 && !selected) {
      setSelected(reportsList[0].id);
    }
  }, [reportsList, selected]);

  const selectedReport = reportsList.find((r: any) => r.id === selected) || reportsList[0];

  const handleAddReport = async () => {
    try {
      const response = await fetch("http://localhost/api/v1/site-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        // Reset form and close modal
        setFormData({
          projectId: "",
          title: "",
          description: "",
          workCompleted: "",
        });
        setShowAddModal(false);
        // Optionally refresh the reports list here
      } else {
        console.error("Error adding report:", response.statusText);
      }
    } catch (error) {
      console.error("Error adding report:", error);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const getStatusColor = (tone: string) => {
    const colors: Record<string, string> = {
      warning: `hsl(var(--warning))`,
      success: `hsl(var(--success))`,
      danger: `hsl(var(--danger))`,
    };
    return colors[tone] || `hsl(var(--muted-foreground))`;
  };

  return (
    <>
      <PageHeader section="Workspace" title="Site Reports & Field Daily Logs" />
      {reportsError && (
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
          ⚠️ Error loading site reports: {reportsError}
        </div>
      )}
      {reportsLoading && (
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
          Loading site reports...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", padding: "1.5rem" }}>
        {/* Header */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 500,
              textTransform: "uppercase",
              color: `hsl(var(--muted-foreground))`,
            }}
          >
            Workspace /{" "}
            <span style={{ color: `hsl(var(--brand))` }}>Site Reports & Field Daily Logs</span>
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <div>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                Site Reports & Field Daily Logs
              </h1>
              <p
                style={{
                  fontSize: "0.875rem",
                  color: `hsl(var(--muted-foreground))`,
                  maxWidth: "48rem",
                }}
              >
                OSHA safety logs, daily foreman field observations, Bark partner milestone
                sign-offs, and subcontractor punchlists.
              </p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              style={{
                paddingLeft: "0.875rem",
                paddingRight: "0.875rem",
                paddingTop: "0.5rem",
                paddingBottom: "0.5rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                transition: "opacity 0.15s ease",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              Add Report
            </button>
          </div>
        </div>

        {/* Stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.875rem",
          }}
        >
          <Stat
            label="Reports Filed MTD"
            value="418"
            delta="+14%"
            sub="98.2% on-time submission rate"
          />
          <Stat label="Open Safety Flags" value="2 Flagged" sub="1 Critical" />
          <Stat label="Bark Closeout SLA" value="99.4%" sub="Tier 1 SLA" />
          <Stat label="Subcontractor JHA" value="100%" sub="COI Verified" />
          <Stat label="Weather Impact" value="0 Delay Days" sub="Optimal" />
        </div>

        {/* View Tabs */}
        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            padding: "0.5rem",
            backgroundColor: `hsl(var(--muted) / 0.5)`,
            borderRadius: "calc(var(--radius) * 1.2)",
            overflowX: "auto",
          }}
        >
          {[
            { label: "All Reports (24)", value: "All Reports" },
            { label: "Safety & OSHA Audits (6)", value: "Safety" },
            { label: "Daily Foreman Logs (11)", value: "Daily" },
            { label: "Punchlist & Closeouts (4)", value: "Punchlist" },
            { label: "Bark SLA Emergency (3)", value: "Bark" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setView(tab.value)}
              style={{
                paddingLeft: "0.75rem",
                paddingRight: "0.75rem",
                paddingTop: "0.25rem",
                paddingBottom: "0.25rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: view === tab.value ? `hsl(var(--card))` : "transparent",
                color: `hsl(var(--foreground))`,
                fontWeight: view === tab.value ? 600 : 500,
                fontSize: "0.75rem",
                border: "none",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.15s ease",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 340px",
            gap: "1.5rem",
            alignItems: "start",
          }}
        >
          {/* Left: Reports Feed */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {/* Search Bar */}
            <div
              style={{
                backgroundColor: `hsl(var(--card))`,
                border: `1px solid hsl(var(--border))`,
                borderRadius: "calc(var(--radius) * 1.75)",
                padding: "0.5rem",
                display: "flex",
                gap: "0.5rem",
              }}
            >
              <div style={{ position: "relative", flex: 1 }}>
                <Search
                  style={{
                    position: "absolute",
                    left: "0.5rem",
                    top: "0.5rem",
                    width: "1.125rem",
                    height: "1.125rem",
                    color: `hsl(var(--muted-foreground))`,
                  }}
                />
                <input
                  type="text"
                  placeholder="Search by project, inspector, ticket #..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: "100%",
                    paddingLeft: "2rem",
                    paddingRight: "0.75rem",
                    paddingTop: "0.5rem",
                    paddingBottom: "0.5rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    backgroundColor: `hsl(var(--muted) / 0.5)`,
                    border: "none",
                    fontSize: "0.875rem",
                    color: `hsl(var(--foreground))`,
                  }}
                />
              </div>
              <select
                style={{
                  paddingLeft: "0.5rem",
                  paddingRight: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  border: "none",
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  color: `hsl(var(--foreground))`,
                  cursor: "pointer",
                }}
              >
                <option>All Active Projects</option>
                <option>Skyline Tower</option>
              </select>
            </div>

            {/* Reports Cards */}
            {reportsList && reportsList.length > 0 ? (
              reportsList.map((report: any) => (
                <button
                  key={report.id}
                  onClick={() => setSelected(report.id)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    borderRadius: "calc(var(--radius) * 1.75)",
                    border: `1px solid hsl(var(--border))`,
                    backgroundColor:
                      selected === report.id ? `hsl(var(--brand) / 0.08)` : `hsl(var(--card))`,
                    padding: "1rem",
                    cursor: "pointer",
                    boxShadow: selected === report.id ? `0 0 0 2px hsl(var(--brand))` : "none",
                    transition: "all 0.15s ease",
                    borderLeft: selected === report.id ? `4px solid hsl(var(--brand))` : "none",
                    position: "relative",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "0.75rem",
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <h3
                          style={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: `hsl(var(--foreground))`,
                            marginBottom: "0.25rem",
                          }}
                        >
                          {report.title}
                        </h3>
                        <p
                          style={{
                            fontSize: "0.7rem",
                            color: `hsl(var(--muted-foreground))`,
                            fontFamily: "monospace",
                          }}
                        >
                          {report.id} • {report.type} • {report.trade}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
                        <Pill
                          tone={
                            report.statusTone as "warning" | "success" | "danger" | "info" | "muted"
                          }
                        >
                          {report.status}
                        </Pill>
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: `hsl(var(--muted) / 0.5)`,
                        borderRadius: "calc(var(--radius) * 1.2)",
                        padding: "0.75rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.5rem",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          fontSize: "0.75rem",
                          color: `hsl(var(--muted-foreground))`,
                        }}
                      >
                        <div
                          style={{
                            width: "1.5rem",
                            height: "1.5rem",
                            borderRadius: "50%",
                            backgroundColor: `hsl(var(--primary))`,
                            color: `hsl(var(--primary-foreground))`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 600,
                            fontSize: "0.7rem",
                          }}
                        >
                          {report.inspector
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <span>
                          Filed by{" "}
                          <strong style={{ color: `hsl(var(--foreground))` }}>
                            {report.inspector}
                          </strong>{" "}
                          ({report.role}, {report.van})
                        </span>
                        <span>•</span>
                        <span style={{ fontFamily: "monospace", fontSize: "0.7rem" }}>
                          {report.filed}
                        </span>
                      </div>
                      {report.observations && (
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: `hsl(var(--foreground))`,
                            lineHeight: "1.4",
                          }}
                        >
                          {report.observations}
                        </p>
                      )}
                    </div>

                    {report.attachments && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                        {report.attachments.map((att) => (
                          <div
                            key={att}
                            style={{
                              paddingLeft: "0.625rem",
                              paddingRight: "0.625rem",
                              paddingTop: "0.25rem",
                              paddingBottom: "0.25rem",
                              borderRadius: "calc(var(--radius) * 1.2)",
                              backgroundColor: `hsl(var(--muted))`,
                              fontSize: "0.7rem",
                              fontWeight: 500,
                              color: `hsl(var(--foreground))`,
                              display: "flex",
                              alignItems: "center",
                              gap: "0.375rem",
                              cursor: "pointer",
                            }}
                          >
                            <FileText style={{ width: "0.875rem", height: "0.875rem" }} />
                            {att}
                          </div>
                        ))}
                      </div>
                    )}

                    {report.metrics && (
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: "0.5rem",
                          fontSize: "0.75rem",
                          color: `hsl(var(--muted-foreground))`,
                          paddingTop: "0.25rem",
                          borderTop: `1px solid hsl(var(--border))`,
                        }}
                      >
                        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                          {Object.entries(report.metrics).map(([key, value]) => (
                            <span key={key} style={{ color: `hsl(var(--foreground))` }}>
                              {value}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </button>
              ))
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
          </div>

          {/* Right: Inspector Dossier */}
          {selectedReport ? (
            <Panel style={{ height: "fit-content" }}>
              <div
                style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                {/* Header */}
                <div
                  style={{ paddingBottom: "0.75rem", borderBottom: `1px solid hsl(var(--border))` }}
                >
                  <p
                    style={{
                      fontSize: "0.7rem",
                      textTransform: "uppercase",
                      color: `hsl(var(--muted-foreground))`,
                      marginBottom: "0.25rem",
                    }}
                  >
                    Inspector Detail Dossier
                  </p>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                    }}
                  >
                    <h2
                      style={{ fontSize: "1rem", fontWeight: 700, color: `hsl(var(--foreground))` }}
                    >
                      {selectedReport.id}
                    </h2>
                    <Pill tone="warning">Under Review</Pill>
                  </div>
                </div>

                {/* Facility */}
                <div>
                  <p
                    style={{
                      fontSize: "0.7rem",
                      textTransform: "uppercase",
                      color: `hsl(var(--muted-foreground))`,
                      marginBottom: "0.5rem",
                    }}
                  >
                    Facility & Project
                  </p>
                  <h3
                    style={{
                      fontWeight: 600,
                      fontSize: "0.875rem",
                      color: `hsl(var(--foreground))`,
                    }}
                  >
                    {selectedReport.facility}
                  </h3>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: `hsl(var(--muted-foreground))`,
                      marginTop: "0.25rem",
                    }}
                  >
                    {selectedReport.address}
                  </p>

                  <div
                    style={{
                      marginTop: "0.75rem",
                      padding: "0.75rem",
                      backgroundColor: `hsl(var(--muted) / 0.5)`,
                      borderRadius: "calc(var(--radius) * 1.2)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <div
                        style={{
                          width: "2.25rem",
                          height: "2.25rem",
                          borderRadius: "50%",
                          backgroundColor: `hsl(var(--primary))`,
                          color: `hsl(var(--primary-foreground))`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 700,
                          fontSize: "0.75rem",
                        }}
                      >
                        {selectedReport.inspector
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </div>
                      <div>
                        <p
                          style={{
                            fontWeight: 600,
                            fontSize: "0.75rem",
                            color: `hsl(var(--foreground))`,
                          }}
                        >
                          {selectedReport.inspector}
                        </p>
                        <p style={{ fontSize: "0.7rem", color: `hsl(var(--muted-foreground))` }}>
                          {selectedReport.role}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        style={{
                          width: "1.75rem",
                          height: "1.75rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: `hsl(var(--card))`,
                          border: `1px solid hsl(var(--border))`,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = `hsl(var(--muted))`;
                          e.currentTarget.style.color = `hsl(var(--brand))`;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                          e.currentTarget.style.color = "inherit";
                        }}
                      >
                        <Radio style={{ width: "1rem", height: "1rem" }} />
                      </button>
                      <button
                        style={{
                          width: "1.75rem",
                          height: "1.75rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: `hsl(var(--card))`,
                          border: `1px solid hsl(var(--border))`,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = `hsl(var(--muted))`;
                          e.currentTarget.style.color = `hsl(var(--brand))`;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                          e.currentTarget.style.color = "inherit";
                        }}
                      >
                        <Phone style={{ width: "1rem", height: "1rem" }} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* OSHA Checklist */}
                <div style={{ paddingTop: "0.75rem", borderTop: `1px solid hsl(var(--border))` }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: "0.75rem",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      OSHA 1926 Safety Audit
                    </p>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        color: `hsl(var(--brand))`,
                        fontFamily: "monospace",
                      }}
                    >
                      5/5 VERIFIED
                    </span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {oshaChecklist.map((check, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          gap: "0.5rem",
                          padding: "0.5rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: check.verified
                            ? `hsl(var(--success) / 0.1)`
                            : `hsl(var(--warning) / 0.1)`,
                          border: `1px solid ${check.verified ? "hsl(var(--success) / 0.2)" : "hsl(var(--warning) / 0.2)"}`,
                        }}
                      >
                        <div
                          style={{
                            color: check.verified ? `hsl(var(--success))` : `hsl(var(--warning))`,
                          }}
                        >
                          {check.verified ? (
                            <CheckCircle style={{ width: "1rem", height: "1rem" }} />
                          ) : (
                            <AlertTriangle style={{ width: "1rem", height: "1rem" }} />
                          )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                          <p
                            style={{
                              fontWeight: 500,
                              fontSize: "0.75rem",
                              color: `hsl(var(--foreground))`,
                              lineHeight: "1.2",
                            }}
                          >
                            {check.item}
                          </p>
                          <p
                            style={{
                              fontSize: "0.7rem",
                              color: `hsl(var(--muted-foreground))`,
                              marginTop: "0.125rem",
                            }}
                          >
                            {check.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Manpower */}
                <div style={{ paddingTop: "0.75rem", borderTop: `1px solid hsl(var(--border))` }}>
                  <p
                    style={{
                      fontSize: "0.7rem",
                      textTransform: "uppercase",
                      color: `hsl(var(--muted-foreground))`,
                      marginBottom: "0.5rem",
                    }}
                  >
                    Manpower & Tools
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                      fontSize: "0.75rem",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: `hsl(var(--foreground))`,
                      }}
                    >
                      <span>{selectedReport.inspector} (Lead Tech)</span>
                      <span style={{ fontFamily: "monospace", fontWeight: 600 }}>6.5 hrs</span>
                    </div>
                    <div
                      style={{
                        padding: "0.5rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        backgroundColor: `hsl(var(--muted) / 0.5)`,
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.25rem",
                        fontSize: "0.7rem",
                        color: `hsl(var(--muted-foreground))`,
                        fontFamily: "monospace",
                      }}
                    >
                      <p
                        style={{
                          textTransform: "uppercase",
                          fontWeight: 600,
                          color: `hsl(var(--muted-foreground))`,
                        }}
                      >
                        Calibrated Instruments
                      </p>
                      <p>• Milwaukee ForceLogic Press Tool (SN: #MLW-8890)</p>
                      <p>• Fluke 1587 FC Insulation Multimeter (NIST Cal: 08/24)</p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    paddingTop: "0.75rem",
                    borderTop: `1px solid hsl(var(--border))`,
                  }}
                >
                  <button
                    style={{
                      width: "100%",
                      paddingTop: "0.625rem",
                      paddingBottom: "0.625rem",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      backgroundColor: `hsl(var(--primary))`,
                      color: `hsl(var(--primary-foreground))`,
                      border: "none",
                      fontWeight: 600,
                      fontSize: "0.75rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.375rem",
                      transition: "opacity 0.15s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                  >
                    <CheckCircle style={{ width: "0.875rem", height: "0.875rem" }} />
                    Approve Report & Release
                  </button>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                    <button
                      style={{
                        paddingTop: "0.375rem",
                        paddingBottom: "0.375rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        backgroundColor: `hsl(var(--muted) / 0.5)`,
                        color: `hsl(var(--foreground))`,
                        border: "none",
                        fontWeight: 500,
                        fontSize: "0.7rem",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.5)`)
                      }
                    >
                      Request Details
                    </button>
                    <button
                      style={{
                        paddingTop: "0.375rem",
                        paddingBottom: "0.375rem",
                        borderRadius: "calc(var(--radius) * 1.2)",
                        backgroundColor: `hsl(var(--muted) / 0.5)`,
                        color: `hsl(var(--foreground))`,
                        border: "none",
                        fontWeight: 500,
                        fontSize: "0.7rem",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.5)`)
                      }
                    >
                      Signed PDF
                    </button>
                  </div>
                </div>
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

      {/* Add Site Report Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Site Report">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* Project ID */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: `hsl(var(--foreground))`,
              }}
            >
              Project ID
            </label>
            <input
              type="text"
              name="projectId"
              value={formData.projectId}
              onChange={handleInputChange}
              placeholder="Enter project ID"
              style={{
                padding: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                backgroundColor: `hsl(var(--card))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Title */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: `hsl(var(--foreground))`,
              }}
            >
              Title
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              placeholder="Enter report title"
              style={{
                padding: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                backgroundColor: `hsl(var(--card))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Description */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: `hsl(var(--foreground))`,
              }}
            >
              Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Enter description"
              rows={4}
              style={{
                padding: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                backgroundColor: `hsl(var(--card))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
                resize: "vertical",
              }}
            />
          </div>

          {/* Work Completed */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: `hsl(var(--foreground))`,
              }}
            >
              Work Completed
            </label>
            <textarea
              name="workCompleted"
              value={formData.workCompleted}
              onChange={handleInputChange}
              placeholder="Describe work completed"
              rows={4}
              style={{
                padding: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                border: `1px solid hsl(var(--border))`,
                backgroundColor: `hsl(var(--card))`,
                fontSize: "0.875rem",
                color: `hsl(var(--foreground))`,
                fontFamily: "inherit",
                resize: "vertical",
              }}
            />
          </div>

          {/* Action Buttons */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.75rem",
              paddingTop: "0.5rem",
            }}
          >
            <button
              onClick={() => setShowAddModal(false)}
              style={{
                paddingTop: "0.625rem",
                paddingBottom: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                color: `hsl(var(--foreground))`,
                border: "none",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = `hsl(var(--muted))`)}
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor = `hsl(var(--muted) / 0.5)`)
              }
            >
              Cancel
            </button>
            <button
              onClick={handleAddReport}
              style={{
                paddingTop: "0.625rem",
                paddingBottom: "0.625rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                backgroundColor: `hsl(var(--primary))`,
                color: `hsl(var(--primary-foreground))`,
                border: "none",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
                transition: "opacity 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              Add Report
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
