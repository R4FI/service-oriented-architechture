import { useState } from "react";

import { createFileRoute } from "@tanstack/react-router";
import {
  Search,
  Zap,
  Plus,
  ChevronLeft,
  ChevronRight,
  Filter,
  MoreVertical,
  Phone,
  Radio,
  MapPin,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApi } from "@/hooks/useApi";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "Technician Schedule & Dispatch Calendar — Structura" },
      {
        name: "description",
        content:
          "Real-time multi-trade technician timelines, Bark SLA emergency booking windows, reserved equipment & vehicle van staging.",
      },
      { property: "og:title", content: "Technician Schedule & Dispatch Calendar — Structura" },
      {
        property: "og:description",
        content:
          "Real-time multi-trade technician timelines, Bark SLA emergency booking windows, reserved equipment & vehicle van staging.",
      },
    ],
  }),
  component: Calendar,
});

const technicians = [
  {
    id: "marcus",
    name: "Marcus Sterling",
    role: "Master Plumber",
    van: "Van #04",
    vehicle: "Ford Transit 250",
    rating: 4.9,
    status: "Active",
    statusTone: "success",
    image: "MS",
    slots: [
      {
        id: 1,
        start: "08:30",
        end: "12:00",
        title: "Bark SLA #BK-8842 Main Water Rupture",
        type: "bark",
        duration: "3.5h",
        rate: "$115/hr",
        margin: "$402.50",
      },
      {
        id: 2,
        start: "12:00",
        end: "13:00",
        title: "Depot Bay 3 Restock",
        type: "travel",
        duration: "1.0h",
      },
      {
        id: 3,
        start: "13:30",
        end: "17:30",
        title: "[Metro Plaza WO-8842] Grease Trap & Jetting",
        type: "commercial",
        duration: "4.0h",
        rate: "$115/hr",
      },
    ],
  },
  {
    id: "carlos",
    name: "Carlos Mendez",
    role: "Lead Electrician",
    van: "Van #02",
    vehicle: "MB Sprinter",
    rating: 4.8,
    status: "Active",
    statusTone: "success",
    image: "CM",
    slots: [
      {
        id: 4,
        start: "08:00",
        end: "14:00",
        title: "[Skyline Tower MSA-2024] Panel Upgrade & Chiller",
        type: "commercial",
        duration: "6.0h",
        rate: "$135/hr",
      },
      {
        id: 5,
        start: "14:30",
        end: "17:00",
        title: "#BK-9104 Sub-meter Tripping",
        type: "bark",
        duration: "2.5h",
        rate: "$125/hr",
      },
    ],
  },
  {
    id: "sarah",
    name: "Sarah Jenkins",
    role: "HVAC Specialist II",
    van: "Van #01",
    vehicle: "Nissan NV2500",
    rating: 4.9,
    status: "Active",
    statusTone: "success",
    image: "SJ",
    slots: [
      {
        id: 6,
        start: "09:00",
        end: "13:00",
        title: "[Greenfield Villa #BK-7822] Heat Pump Retrofit",
        type: "commercial",
        duration: "4.0h",
        rate: "$120/hr",
      },
      {
        id: 7,
        start: "13:30",
        end: "16:30",
        title: "[Saphire Medical] Cleanroom Gas Sensor",
        type: "commercial",
        duration: "3.0h",
        rate: "$150/hr",
      },
    ],
  },
  {
    id: "david",
    name: "David Vance",
    role: "Sub / Pipefitter",
    van: "Van #06",
    vehicle: "Chevy 3500",
    rating: 4.7,
    status: "Active",
    statusTone: "success",
    image: "DV",
    slots: [
      {
        id: 8,
        start: "10:00",
        end: "15:30",
        title: "[Apex Logistics Depot 4] Dock Leveler Hydraulics",
        type: "commercial",
        duration: "5.5h",
        rate: "$110/hr",
      },
      {
        id: 9,
        start: "16:00",
        end: "18:00",
        title: "On-Call Reserve",
        type: "oncall",
        duration: "2.0h",
      },
    ],
  },
  {
    id: "elena",
    name: "Elena Rostova",
    role: "Controls Tech Lead",
    van: "Van #05",
    vehicle: "Ford Transit",
    rating: 5.0,
    status: "Active",
    statusTone: "success",
    image: "ER",
    slots: [
      {
        id: 10,
        start: "08:30",
        end: "12:30",
        title: "Vanguard Biotech Campus Chiller Loop",
        type: "commercial",
        duration: "4.0h",
        rate: "$140/hr",
      },
      {
        id: 11,
        start: "13:00",
        end: "17:00",
        title: "+ Quick Assign Dispatch Slot",
        type: "open",
        duration: "4.0h",
      },
    ],
  },
];

const slotTypeColors: Record<string, { bg: string; text: string; border: string }> = {
  bark: {
    bg: "hsl(var(--danger) / 0.1)",
    text: "hsl(var(--danger))",
    border: "hsl(var(--danger))",
  },
  commercial: {
    bg: "hsl(var(--muted) / 0.5)",
    text: "hsl(var(--brand))",
    border: "hsl(var(--brand))",
  },
  travel: { bg: "hsl(var(--muted))", text: "hsl(var(--foreground))", border: "hsl(var(--border))" },
  oncall: {
    bg: "hsl(var(--success) / 0.1)",
    text: "hsl(var(--success))",
    border: "hsl(var(--success))",
  },
  open: { bg: "hsl(var(--muted) / 0.3)", text: "hsl(var(--brand))", border: "hsl(var(--border))" },
};

function Calendar() {
  const [view, setView] = useState("Week");
  const [trade, setTrade] = useState("All Trades");
  const [selectedSlot, setSelectedSlot] = useState<string | null>("1");
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleFormData, setScheduleFormData] = useState({
    technicianId: "",
    startTime: "",
    endTime: "",
    type: "",
  });
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Fetch data from API
  const {
    data: calendarData,
    loading: calendarLoading,
    error: calendarError,
  } = useApi<any>("/calendar");

  // Fallback to default data if API data not available
  const calendarList = calendarData?.data || [];

  const handleScheduleAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduleLoading(true);
    setScheduleMessage(null);

    try {
      const payload = {
        technicianId: scheduleFormData.technicianId,
        startTime: new Date(scheduleFormData.startTime).toISOString(),
        endTime: new Date(scheduleFormData.endTime).toISOString(),
        type: scheduleFormData.type,
      };

      const response = await fetch("http://localhost/api/v1/calendar/schedule", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-id": "tenant-1",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      setScheduleMessage({
        type: "success",
        text: "Appointment scheduled successfully",
      });

      // Reset form
      setScheduleFormData({
        technicianId: "",
        startTime: "",
        endTime: "",
        type: "",
      });

      // Close modal after 1.5 seconds
      setTimeout(() => {
        setShowScheduleModal(false);
        setScheduleMessage(null);
      }, 1500);
    } catch (error) {
      setScheduleMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to schedule appointment",
      });
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setScheduleFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const selectedSlotData = selectedSlot
    ? calendarList
        .flatMap((t: any) => t.slots.map((s: any) => ({ ...s, tech: t.name, image: t.image })))
        .find((s: any) => s.id.toString() === selectedSlot)
    : null;

  return (
    <>
      <PageHeader section="Navigation" title="Calendar & Scheduling" />
      {calendarError && (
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
          ⚠️ Error loading calendar: {calendarError}
        </div>
      )}
      {calendarLoading && (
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
          Loading calendar...
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: "1rem" }}>
        {/* Header Bar */}
        <div
          style={{
            backgroundColor: `hsl(var(--card))`,
            paddingLeft: "1.5rem",
            paddingRight: "1.5rem",
            paddingTop: "0.75rem",
            paddingBottom: "0.75rem",
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem", width: "100%" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <p
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  textTransform: "uppercase",
                  color: `hsl(var(--muted-foreground))`,
                }}
              >
                Navigation /{" "}
                <span style={{ color: `hsl(var(--brand))` }}>Calendar & Scheduling</span>
              </p>
              <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                Technician Schedule & Dispatch Calendar
              </h1>
              <p style={{ fontSize: "0.875rem", color: `hsl(var(--muted-foreground))` }}>
                Real-time multi-trade technician timelines, Bark SLA emergency booking windows,
                reserved equipment & vehicle van staging.
              </p>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  paddingLeft: "1rem",
                  paddingRight: "1rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--muted))`,
                  color: `hsl(var(--foreground))`,
                  border: "none",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.8")}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
              >
                <Zap style={{ width: "1rem", height: "1rem" }} />
                Auto-Optimize Routes
              </button>
              <button
                onClick={() => setShowScheduleModal(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  paddingLeft: "1rem",
                  paddingRight: "1rem",
                  paddingTop: "0.5rem",
                  paddingBottom: "0.5rem",
                  borderRadius: "calc(var(--radius) * 1.2)",
                  backgroundColor: `hsl(var(--primary))`,
                  color: `hsl(var(--primary-foreground))`,
                  border: "none",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "opacity 0.15s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
              >
                <Plus style={{ width: "1rem", height: "1rem" }} />+ Book Appointment / Dispatch
              </button>
            </div>
          </div>

          {/* View Controls & Filters */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
              paddingTop: "0.75rem",
              marginTop: "0.75rem",
              borderTop: `1px solid hsl(var(--border))`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
              {/* View Segmented */}
              <div
                style={{
                  display: "inline-flex",
                  gap: "0.25rem",
                  padding: "0.25rem",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  borderRadius: "calc(var(--radius) * 1.2)",
                }}
              >
                {["Day", "Week", "Month", "Timeline / Gantt"].map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    style={{
                      paddingLeft: "0.75rem",
                      paddingRight: "0.75rem",
                      paddingTop: "0.25rem",
                      paddingBottom: "0.25rem",
                      borderRadius: "calc(var(--radius) * 1.2)",
                      backgroundColor: view === v ? `hsl(var(--card))` : "transparent",
                      color: view === v ? `hsl(var(--brand))` : `hsl(var(--muted-foreground))`,
                      fontWeight: view === v ? 700 : 500,
                      fontSize: "0.75rem",
                      border: "none",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>

              {/* Date Navigation */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.25rem",
                  backgroundColor: `hsl(var(--muted) / 0.5)`,
                  borderRadius: "calc(var(--radius) * 1.2)",
                  padding: "0.25rem",
                }}
              >
                <button
                  style={{
                    padding: "0.25rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: `hsl(var(--muted-foreground))`,
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = `hsl(var(--brand))`;
                    e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  <ChevronLeft style={{ width: "1rem", height: "1rem" }} />
                </button>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    paddingLeft: "0.5rem",
                    paddingRight: "0.5rem",
                  }}
                >
                  <span
                    style={{ color: `hsl(var(--brand))`, fontWeight: 700, fontSize: "0.875rem" }}
                  >
                    October 21 – 27, 2024
                  </span>
                  <Pill tone="info">Today</Pill>
                </div>
                <button
                  style={{
                    padding: "0.25rem",
                    borderRadius: "calc(var(--radius) * 1.2)",
                    backgroundColor: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: `hsl(var(--muted-foreground))`,
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = `hsl(var(--brand))`;
                    e.currentTarget.style.backgroundColor = `hsl(var(--card))`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = `hsl(var(--muted-foreground))`;
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  <ChevronRight style={{ width: "1rem", height: "1rem" }} />
                </button>
              </div>

              {/* Trade Filter */}
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {["All Trades", "Plumbing (6)", "Electrical (4)", "HVAC (5)", "General (3)"].map(
                  (t) => (
                    <button
                      key={t}
                      onClick={() => setTrade(t)}
                      style={{
                        paddingLeft: "0.625rem",
                        paddingRight: "0.625rem",
                        paddingTop: "0.25rem",
                        paddingBottom: "0.25rem",
                        borderRadius: "9999px",
                        backgroundColor:
                          trade === t ? `hsl(var(--primary))` : `hsl(var(--muted) / 0.5)`,
                        color:
                          trade === t ? `hsl(var(--primary-foreground))` : `hsl(var(--foreground))`,
                        fontWeight: trade === t ? 600 : 500,
                        fontSize: "0.75rem",
                        border: "none",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>
            </div>

            {/* Dispatch Status Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                backgroundColor: `hsl(var(--muted) / 0.5)`,
                paddingLeft: "1rem",
                paddingRight: "1rem",
                paddingTop: "0.375rem",
                paddingBottom: "0.375rem",
                borderRadius: "calc(var(--radius) * 1.2)",
                fontSize: "0.875rem",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  color: `hsl(var(--brand))`,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    borderRadius: "50%",
                    backgroundColor: `hsl(var(--brand))`,
                  }}
                ></span>
                14 Active Dispatches
              </span>
              <span style={{ color: `hsl(var(--muted-foreground))` }}>•</span>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  color: `hsl(var(--success))`,
                }}
              >
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    borderRadius: "50%",
                    backgroundColor: `hsl(var(--success))`,
                  }}
                ></span>
                4 On Call
              </span>
              <span style={{ color: `hsl(var(--muted-foreground))` }}>•</span>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  color: `hsl(var(--danger))`,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    borderRadius: "50%",
                    backgroundColor: `hsl(var(--danger))`,
                    animation: "pulse 1s infinite",
                  }}
                ></span>
                2 Bark Emergencies
              </span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.75rem",
            paddingLeft: "1.5rem",
            paddingRight: "1.5rem",
          }}
        >
          <Stat label="Scheduled Hours" value="384.5" delta="+6.2%" sub="88% billable util." />
          <Stat label="Bark SLA On-Time" value="99.2%" delta="Tier-1" sub="Avg: 34m response" />
          <Stat label="Active Van Fleets" value="12 / 14" delta="On Road" sub="GPS Lock" />
          <Stat label="Staged Tool & Kits" value="28" delta="0 Bottlenecks" sub="Bay 1-4 sync" />
          <Stat label="Scheduled WIP" value="$46,280" delta="+$3.2k vs LW" sub="Margin 46.5%" />
        </div>

        {/* Main Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 380px",
            gap: "1.5rem",
            paddingLeft: "1.5rem",
            paddingRight: "1.5rem",
            paddingBottom: "1.5rem",
            alignItems: "start",
          }}
        >
          {/* Left: Gantt Timeline */}
          <Panel style={{ minHeight: "600px", overflow: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {/* Gantt Header */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingLeft: "1rem",
                  paddingRight: "1rem",
                  paddingTop: "0.75rem",
                  paddingBottom: "0.75rem",
                  borderBottom: `1px solid hsl(var(--border))`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <h3
                    style={{
                      fontWeight: 700,
                      fontSize: "0.875rem",
                      color: `hsl(var(--foreground))`,
                    }}
                  >
                    Master Field Manifest
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      backgroundColor: `hsl(var(--muted))`,
                      color: `hsl(var(--muted-foreground))`,
                      paddingLeft: "0.5rem",
                      paddingRight: "0.5rem",
                      borderRadius: "9999px",
                      fontFamily: "monospace",
                    }}
                  >
                    5 Crews • 11 Slots
                  </span>
                </div>
                <button
                  style={{
                    paddingLeft: "0.5rem",
                    paddingRight: "0.5rem",
                    color: `hsl(var(--brand))`,
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    border: "none",
                    backgroundColor: "transparent",
                    cursor: "pointer",
                  }}
                >
                  Filter Fleet
                </button>
              </div>

              {/* Technician Rows */}
              {calendarList && calendarList.length > 0 ? (
                calendarList.map((tech: any) => (
                  <div
                    key={tech.id}
                    style={{
                      display: "flex",
                      borderBottom: `1px solid hsl(var(--border))`,
                      minHeight: "96px",
                    }}
                  >
                    {/* Tech Info */}
                    <div
                      style={{
                        width: "280px",
                        padding: "1rem",
                        backgroundColor: `hsl(var(--card))`,
                        borderRight: `1px solid hsl(var(--border))`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexShrink: 0,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.75rem",
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            width: "2.5rem",
                            height: "2.5rem",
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
                          {tech.image}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <p
                            style={{
                              fontWeight: 600,
                              fontSize: "0.875rem",
                              color: `hsl(var(--foreground))`,
                            }}
                          >
                            {tech.name}
                          </p>
                          <p
                            style={{
                              fontSize: "0.75rem",
                              color: `hsl(var(--brand))`,
                              fontWeight: 500,
                            }}
                          >
                            {tech.role}
                          </p>
                          <p
                            style={{
                              fontSize: "0.7rem",
                              color: `hsl(var(--muted-foreground))`,
                              fontFamily: "monospace",
                            }}
                          >
                            {tech.van}
                          </p>
                        </div>
                      </div>
                      <Pill tone="success">{tech.status}</Pill>
                    </div>

                    {/* Timeline Slots */}
                    <div
                      style={{
                        flex: 1,
                        position: "relative",
                        display: "flex",
                        alignItems: "stretch",
                        padding: "0.5rem",
                        backgroundColor: "transparent",
                      }}
                    >
                      {tech.slots.map((slot) => {
                        const colors = slotTypeColors[slot.type] || slotTypeColors.commercial;
                        const slotPercent = slot.type === "open" ? 36 : 25;
                        return (
                          <button
                            key={slot.id}
                            onClick={() => setSelectedSlot(slot.id.toString())}
                            style={{
                              position: "absolute",
                              top: "0.5rem",
                              bottom: "0.5rem",
                              backgroundColor: colors.bg,
                              border: `1px solid ${colors.border}`,
                              borderRadius: "calc(var(--radius) * 1.2)",
                              padding: "0.5rem",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              overflow: "hidden",
                              transition: "all 0.15s ease",
                              width: `${slotPercent}%`,
                              left: `${(slot.id % 3) * slotPercent + 5}%`,
                              minWidth: "120px",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.boxShadow = "none";
                            }}
                          >
                            <div
                              style={{
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                color: colors.text,
                                textTransform: "uppercase",
                              }}
                            >
                              {slot.type === "bark"
                                ? "Bark SLA"
                                : slot.type === "travel"
                                  ? "Travel"
                                  : "Commercial"}
                            </div>
                            <div
                              style={{
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                color: `hsl(var(--foreground))`,
                                lineHeight: "1.2",
                              }}
                            >
                              {slot.title}
                            </div>
                            <div
                              style={{
                                fontSize: "0.7rem",
                                color: `hsl(var(--muted-foreground))`,
                                fontFamily: "monospace",
                              }}
                            >
                              {slot.start} - {slot.end}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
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
          </Panel>

          {/* Right: Inspector Drawer */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {selectedSlotData && (
              <Panel>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "1rem",
                    backgroundColor:
                      slotTypeColors[selectedSlotData.type as keyof typeof slotTypeColors]?.bg ||
                      `hsl(var(--danger) / 0.1)`,
                    padding: "1rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <AlertTriangle
                        style={{
                          width: "1.25rem",
                          height: "1.25rem",
                          color:
                            slotTypeColors[selectedSlotData.type as keyof typeof slotTypeColors]
                              ?.text || `hsl(var(--danger))`,
                        }}
                      />
                      <div>
                        <h3
                          style={{
                            fontWeight: 700,
                            fontSize: "0.875rem",
                            color: `hsl(var(--foreground))`,
                          }}
                        >
                          Slot Inspector: {selectedSlotData.id}
                        </h3>
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: `hsl(var(--muted-foreground))`,
                            fontFamily: "monospace",
                          }}
                        >
                          Dispatched • En Route
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    {/* Client Info */}
                    <div>
                      <p
                        style={{
                          fontSize: "0.7rem",
                          textTransform: "uppercase",
                          fontWeight: 600,
                          color: `hsl(var(--muted-foreground))`,
                          marginBottom: "0.5rem",
                        }}
                      >
                        Client & Site
                      </p>
                      <div
                        style={{
                          padding: "0.75rem",
                          backgroundColor: `hsl(var(--card))`,
                          borderRadius: "calc(var(--radius) * 1.2)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.5rem",
                          fontSize: "0.75rem",
                        }}
                      >
                        <p style={{ fontWeight: 600, color: `hsl(var(--foreground))` }}>
                          {selectedSlotData.title}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.375rem",
                            color: `hsl(var(--brand))`,
                          }}
                        >
                          <MapPin style={{ width: "0.875rem", height: "0.875rem" }} />
                          Zone NE-4, Austin TX
                        </div>
                      </div>
                    </div>

                    {/* Tech Info */}
                    <div>
                      <p
                        style={{
                          fontSize: "0.7rem",
                          textTransform: "uppercase",
                          fontWeight: 600,
                          color: `hsl(var(--muted-foreground))`,
                          marginBottom: "0.5rem",
                        }}
                      >
                        Assigned Technician
                      </p>
                      <div
                        style={{
                          padding: "0.75rem",
                          backgroundColor: `hsl(var(--card))`,
                          borderRadius: "calc(var(--radius) * 1.2)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <div
                            style={{
                              width: "2rem",
                              height: "2rem",
                              borderRadius: "50%",
                              backgroundColor: `hsl(var(--primary))`,
                              color: `hsl(var(--primary-foreground))`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 700,
                              fontSize: "0.7rem",
                            }}
                          >
                            {selectedSlotData.image}
                          </div>
                          <div style={{ fontSize: "0.75rem" }}>
                            <p style={{ fontWeight: 600, color: `hsl(var(--foreground))` }}>
                              Marcus Sterling
                            </p>
                            <p
                              style={{
                                color: `hsl(var(--muted-foreground))`,
                                fontFamily: "monospace",
                                fontSize: "0.7rem",
                              }}
                            >
                              Van #04
                            </p>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "0.25rem" }}>
                          <button
                            style={{
                              width: "1.75rem",
                              height: "1.75rem",
                              borderRadius: "calc(var(--radius) * 1.2)",
                              backgroundColor: `hsl(var(--muted))`,
                              border: "none",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: `hsl(var(--brand))`,
                              transition: "background-color 0.15s ease",
                            }}
                          >
                            <MapPin style={{ width: "1rem", height: "1rem" }} />
                          </button>
                          <button
                            style={{
                              width: "1.75rem",
                              height: "1.75rem",
                              borderRadius: "calc(var(--radius) * 1.2)",
                              backgroundColor: `hsl(var(--muted))`,
                              border: "none",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: `hsl(var(--brand))`,
                              transition: "background-color 0.15s ease",
                            }}
                          >
                            <Radio style={{ width: "1rem", height: "1rem" }} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Financial */}
                    <div>
                      <p
                        style={{
                          fontSize: "0.7rem",
                          textTransform: "uppercase",
                          fontWeight: 600,
                          color: `hsl(var(--muted-foreground))`,
                          marginBottom: "0.5rem",
                        }}
                      >
                        Financial Telemetry
                      </p>
                      <div
                        style={{
                          padding: "0.75rem",
                          backgroundColor: `hsl(var(--muted) / 0.3)`,
                          borderRadius: "calc(var(--radius) * 1.2)",
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: "0.5rem",
                          fontSize: "0.7rem",
                          fontFamily: "monospace",
                        }}
                      >
                        <div>
                          <p style={{ color: `hsl(var(--muted-foreground))` }}>Billable Rate:</p>
                          <p style={{ fontWeight: 600, color: `hsl(var(--foreground))` }}>
                            $115.00/hr
                          </p>
                        </div>
                        <div>
                          <p style={{ color: `hsl(var(--muted-foreground))` }}>Tech Cost:</p>
                          <p style={{ fontWeight: 600, color: `hsl(var(--foreground))` }}>
                            $55.00/hr
                          </p>
                        </div>
                        <div>
                          <p style={{ color: `hsl(var(--muted-foreground))` }}>Margin:</p>
                          <p style={{ fontWeight: 600, color: `hsl(var(--success))` }}>44.8%</p>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                      <button
                        style={{
                          paddingTop: "0.5rem",
                          paddingBottom: "0.5rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: `hsl(var(--muted) / 0.5)`,
                          color: `hsl(var(--foreground))`,
                          border: "none",
                          fontWeight: 500,
                          fontSize: "0.75rem",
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
                        Reschedule
                      </button>
                      <button
                        style={{
                          paddingTop: "0.5rem",
                          paddingBottom: "0.5rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: `hsl(var(--muted) / 0.5)`,
                          color: `hsl(var(--foreground))`,
                          border: "none",
                          fontWeight: 500,
                          fontSize: "0.75rem",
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
                        Reassign
                      </button>
                      <button
                        style={{
                          gridColumn: "1 / -1",
                          paddingTop: "0.5rem",
                          paddingBottom: "0.5rem",
                          borderRadius: "calc(var(--radius) * 1.2)",
                          backgroundColor: `hsl(var(--primary))`,
                          color: `hsl(var(--primary-foreground))`,
                          border: "none",
                          fontWeight: 600,
                          fontSize: "0.75rem",
                          cursor: "pointer",
                          transition: "opacity 0.15s ease",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
                        onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
                      >
                        Complete & Closeout
                      </button>
                    </div>
                  </div>
                </div>
              </Panel>
            )}

            {/* Unscheduled Queue */}
            <Panel>
              <div
                style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
                >
                  <h3
                    style={{
                      fontWeight: 700,
                      fontSize: "0.875rem",
                      color: `hsl(var(--foreground))`,
                    }}
                  >
                    Inbound Unscheduled Queue
                  </h3>
                  <Pill tone="warning">2 Pending</Pill>
                </div>
                <p style={{ fontSize: "0.75rem", color: `hsl(var(--muted-foreground))` }}>
                  Drag cards into open timeline slots to stage.
                </p>

                {[
                  {
                    id: "BK-9320",
                    title: "Commercial 50-Gal Water Heater Leak",
                    trade: "Plumbing",
                    duration: "2.0h",
                    value: "$480",
                  },
                  {
                    id: "Skyline-HVAC",
                    title: "Chiller Secondary Loop Flow Sensor",
                    trade: "HVAC",
                    duration: "3.0h",
                    value: "$140/hr",
                  },
                ].map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: "0.75rem",
                      backgroundColor: `hsl(var(--muted) / 0.5)`,
                      borderRadius: "calc(var(--radius) * 1.2)",
                      border: `1px solid hsl(var(--border))`,
                      cursor: "grab",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.7rem",
                      }}
                    >
                      <Pill tone="danger">{item.id}</Pill>
                      <span
                        style={{
                          fontFamily: "monospace",
                          fontWeight: 600,
                          color: `hsl(var(--brand))`,
                        }}
                      >
                        {item.duration}
                      </span>
                    </div>
                    <p
                      style={{
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        color: `hsl(var(--foreground))`,
                      }}
                    >
                      {item.title}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        color: `hsl(var(--muted-foreground))`,
                      }}
                    >
                      <span>{item.trade}</span>
                      <span style={{ color: `hsl(var(--brand))`, fontWeight: 600 }}>
                        {item.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      </div>

      {/* Schedule Appointment Modal */}
      <Modal
        isOpen={showScheduleModal}
        onClose={() => {
          setShowScheduleModal(false);
          setScheduleMessage(null);
        }}
        title="Schedule Appointment"
      >
        <form
          onSubmit={handleScheduleAppointment}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {/* Success/Error Message */}
          {scheduleMessage && (
            <div
              style={{
                padding: "0.75rem",
                borderRadius: "0.375rem",
                backgroundColor:
                  scheduleMessage.type === "success"
                    ? "hsl(var(--success) / 0.1)"
                    : "hsl(var(--danger) / 0.1)",
                color:
                  scheduleMessage.type === "success" ? "hsl(var(--success))" : "hsl(var(--danger))",
                fontSize: "0.875rem",
                fontWeight: 500,
              }}
            >
              {scheduleMessage.text}
            </div>
          )}

          {/* Technician ID Input */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "hsl(var(--foreground))",
              }}
            >
              Technician ID
            </label>
            <input
              type="text"
              name="technicianId"
              value={scheduleFormData.technicianId}
              onChange={handleFormChange}
              placeholder="e.g., marcus, carlos, sarah"
              required
              style={{
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Start Time Input */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "hsl(var(--foreground))",
              }}
            >
              Start Time
            </label>
            <input
              type="datetime-local"
              name="startTime"
              value={scheduleFormData.startTime}
              onChange={handleFormChange}
              required
              style={{
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* End Time Input */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "hsl(var(--foreground))",
              }}
            >
              End Time
            </label>
            <input
              type="datetime-local"
              name="endTime"
              value={scheduleFormData.endTime}
              onChange={handleFormChange}
              required
              style={{
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Type Input */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            <label
              style={{
                fontSize: "0.875rem",
                fontWeight: 600,
                color: "hsl(var(--foreground))",
              }}
            >
              Type
            </label>
            <input
              type="text"
              name="type"
              value={scheduleFormData.type}
              onChange={handleFormChange}
              placeholder="e.g., dispatch, appointment"
              required
              style={{
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
            <button
              type="button"
              onClick={() => {
                setShowScheduleModal(false);
                setScheduleMessage(null);
              }}
              disabled={scheduleLoading}
              style={{
                flex: 1,
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "1px solid hsl(var(--border))",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: scheduleLoading ? "not-allowed" : "pointer",
                transition: "opacity 0.15s ease",
                opacity: scheduleLoading ? 0.5 : 1,
              }}
              onMouseEnter={(e) => {
                if (!scheduleLoading) (e.currentTarget as HTMLButtonElement).style.opacity = "0.8";
              }}
              onMouseLeave={(e) => {
                if (!scheduleLoading) (e.currentTarget as HTMLButtonElement).style.opacity = "1";
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={scheduleLoading}
              style={{
                flex: 1,
                padding: "0.625rem",
                borderRadius: "0.375rem",
                border: "none",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: scheduleLoading ? "not-allowed" : "pointer",
                transition: "opacity 0.15s ease",
                opacity: scheduleLoading ? 0.5 : 1,
              }}
              onMouseEnter={(e) => {
                if (!scheduleLoading) (e.currentTarget as HTMLButtonElement).style.opacity = "0.9";
              }}
              onMouseLeave={(e) => {
                if (!scheduleLoading) (e.currentTarget as HTMLButtonElement).style.opacity = "1";
              }}
            >
              {scheduleLoading ? "Scheduling..." : "Schedule"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
