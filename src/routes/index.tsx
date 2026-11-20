import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Clock } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat, Avatar, type Tone } from "@/components/app/ui";
import { useApi } from "@/hooks/useApi";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Structura" },
      {
        name: "description",
        content: "Real-time overview of projects, site progress, and upcoming tasks.",
      },
      { property: "og:title", content: "Dashboard — Structura" },
      {
        property: "og:description",
        content: "Real-time overview of projects, site progress, and upcoming tasks.",
      },
    ],
  }),
  component: Dashboard,
});

const defaultProjects = [
  {
    name: "Skyline Tower",
    id: "PRJ-SK-401",
    progress: 70,
    status: "on-track" as const,
    daysLeft: 24,
    budget: "$340,000",
    spent: "$214,800",
  },
  {
    name: "Metro Plaza Shopping Center",
    id: "BK-PR-4019",
    progress: 45,
    status: "at-risk" as const,
    daysLeft: 38,
    budget: "$185,000",
    spent: "$78,200",
  },
  {
    name: "Greenfield Villa Residences",
    id: "PRJ-GV-209",
    progress: 50,
    status: "on-track" as const,
    daysLeft: 32,
    budget: "$95,000",
    spent: "$42,100",
  },
];

const defaultUpcomingTasks = [
  {
    id: "BK-8842",
    title: "Emergency Main Water Line Rupture & Boiler Leak",
    location: "742 Evergreen Terrace, Austin TX",
    time: "Today, 13:00 – 16:30",
    technician: "Marcus Sterling",
    priority: "danger" as Tone,
    value: "$402.50",
  },
  {
    id: "BK-8791",
    title: "Commercial HVAC Quarterly Coil Service",
    location: "Greenfield Plaza, Suite 400",
    time: "Today, 15:00 – 18:00",
    technician: "Sarah Jenkins",
    priority: "warning" as Tone,
    value: "$285.00",
  },
  {
    id: "DC-1120",
    title: "3-Phase Panel Upgrade & Sub-meter Installation",
    location: "Skyline Tower, Floor 3",
    time: "Tomorrow, 08:00 – 14:00",
    technician: "Carlos Mendez",
    priority: "danger" as Tone,
    value: "$780.00",
  },
];

const defaultTeamMembers = [
  { name: "Marcus Sterling", role: "Master Plumber", hours: 5.2, status: "en-route" as const },
  { name: "Sarah Jenkins", role: "HVAC Technician", hours: 3.5, status: "on-site" as const },
  { name: "Carlos Mendez", role: "Lead Electrician", hours: 4.8, status: "on-site" as const },
  { name: "Alex Torres", role: "General Supervisor", hours: 8.0, status: "office" as const },
];

const defaultChartData = [
  { day: "Mon", revenue: 42, cost: 24 },
  { day: "Tue", revenue: 55, cost: 28 },
  { day: "Wed", revenue: 48, cost: 22 },
  { day: "Thu", revenue: 61, cost: 35 },
  { day: "Fri", revenue: 58, cost: 32 },
  { day: "Sat", revenue: 45, cost: 20 },
  { day: "Sun", revenue: 38, cost: 18 },
];

function Dashboard() {
  // Fetch data from API
  const {
    data: dashboardData,
    loading: dashboardLoading,
    error: dashboardError,
  } = useApi<any>("/dashboard");

  // Fallback to default data if API data not available
  const projects = dashboardData?.data || [];
  const upcomingTasks = [];
  const teamMembers = [];
  const chartData = [];

  const totalActive = projects.length;
  const onTrackProjects = projects.filter((p: any) => p.status === "on-track").length;
  const atRiskProjects = projects.filter((p: any) => p.status === "at-risk").length;
  const totalBudget = projects.reduce(
    (sum: number, p: any) => sum + parseInt(p.budget.replace(/\D/g, "")),
    0,
  );
  const totalSpent = projects.reduce(
    (sum: number, p: any) => sum + parseInt(p.spent.replace(/\D/g, "")),
    0,
  );

  return (
    <>
      <PageHeader title="Dashboard" />
      {dashboardError && (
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
          ⚠️ Error loading dashboard data: {dashboardError}
        </div>
      )}
      {dashboardLoading && (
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
          Loading dashboard data...
        </div>
      )}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
          padding: "1.25rem",
          flex: 1,
          overflowY: "auto",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.025em", margin: 0 }}>
            Welcome Back
          </h1>
          <p style={{ fontSize: "0.875rem", color: "hsl(var(--muted-foreground))", margin: 0 }}>
            Last updated 2 minutes ago
          </p>
        </div>

        {/* Key Metrics */}
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 0,
            }}
          >
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat
                label="Active Projects"
                value={totalActive.toString()}
                delta={`${onTrackProjects} on-track`}
              />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat
                label="Total Budget"
                value={`$${(totalBudget / 1000).toFixed(0)}k`}
                delta={`${Math.round((totalSpent / totalBudget) * 100)}% spent`}
              />
            </div>
            <div style={{ borderRight: "1px solid hsl(var(--border))", padding: "1rem" }}>
              <Stat
                label="At-Risk Projects"
                value={atRiskProjects.toString()}
                delta="Needs attention"
              />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat
                label="Field Technicians"
                value={teamMembers.length.toString()}
                delta="All deployed"
              />
            </div>
          </div>
        </Panel>

        {/* Main Content Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr",
            gap: "1.25rem",
            alignItems: "start",
          }}
        >
          {/* Left Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Active Projects */}
            <Panel
              title="Active Projects"
              action={
                <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                  {totalActive} total
                </span>
              }
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                {projects && projects.length > 0 ? (
                  projects.map((project, idx) => (
                    <div
                      key={project.id}
                      style={{
                        padding: "1rem",
                        borderBottom:
                          idx < projects.length - 1 ? "1px solid hsl(var(--border))" : "none",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.75rem",
                        transition: "background-color 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLDivElement).style.backgroundColor =
                          "hsl(var(--muted) / 0.5)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent";
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "start",
                          justifyContent: "space-between",
                          gap: "0.75rem",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>
                            {project.name}
                          </p>
                          <p
                            style={{
                              fontSize: "0.75rem",
                              color: "hsl(var(--muted-foreground))",
                              margin: "0.25rem 0 0 0",
                            }}
                          >
                            {project.id}
                          </p>
                        </div>
                        <Pill tone={project.status === "on-track" ? "success" : "warning"}>
                          {project.status === "on-track" ? "On Track" : "At Risk"}
                        </Pill>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3, 1fr)",
                          gap: "0.5rem",
                          fontSize: "0.75rem",
                        }}
                      >
                        <div>
                          <p
                            style={{
                              color: "hsl(var(--muted-foreground))",
                              margin: 0,
                            }}
                          >
                            Budget
                          </p>
                          <p style={{ fontWeight: 500, margin: 0 }}>{project.budget}</p>
                        </div>
                        <div>
                          <p
                            style={{
                              color: "hsl(var(--muted-foreground))",
                              margin: 0,
                            }}
                          >
                            Spent
                          </p>
                          <p style={{ fontWeight: 500, margin: 0 }}>{project.spent}</p>
                        </div>
                        <div>
                          <p
                            style={{
                              color: "hsl(var(--muted-foreground))",
                              margin: 0,
                            }}
                          >
                            Days Left
                          </p>
                          <p style={{ fontWeight: 500, margin: 0 }}>{project.daysLeft} days</p>
                        </div>
                      </div>
                      <div>
                        <div
                          style={{
                            marginBottom: "0.25rem",
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                          }}
                        >
                          <span>Progress: {project.progress}%</span>
                        </div>
                        <div
                          style={{
                            height: "0.375rem",
                            borderRadius: "9999px",
                            backgroundColor: "hsl(var(--muted))",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "0.375rem",
                              borderRadius: "9999px",
                              backgroundColor: "hsl(var(--brand))",
                              width: `${project.progress}%`,
                              transition: "width 0.3s ease",
                            }}
                          />
                        </div>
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

            {/* Weekly Financials */}
            <Panel title="Weekly Revenue vs. Costs ($k)">
              <div style={{ height: "240px", padding: "0.75rem" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ left: -20, right: 10 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "0.5rem",
                        fontSize: 12,
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke="hsl(var(--chart-1))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--chart-1))", r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="cost"
                      stroke="hsl(var(--foreground))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--foreground))", r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Right Sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Team Status */}
            <Panel
              title="Team Status"
              action={
                <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                  {teamMembers.length} active
                </span>
              }
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                {teamMembers && teamMembers.length > 0 ? (
                  teamMembers.map((member, idx) => (
                    <div
                      key={member.name}
                      style={{
                        padding: "0.75rem",
                        borderBottom:
                          idx < teamMembers.length - 1 ? "1px solid hsl(var(--border))" : "none",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.5rem",
                        transition: "background-color 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLDivElement).style.backgroundColor =
                          "hsl(var(--muted) / 0.5)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent";
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <Avatar name={member.name} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <p
                            style={{
                              fontSize: "0.875rem",
                              fontWeight: 500,
                              margin: 0,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {member.name}
                          </p>
                          <p
                            style={{
                              fontSize: "0.75rem",
                              color: "hsl(var(--muted-foreground))",
                              margin: "0.125rem 0 0 0",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {member.role}
                          </p>
                        </div>
                      </div>
                      <Pill
                        tone={
                          member.status === "on-site"
                            ? "success"
                            : member.status === "en-route"
                              ? "info"
                              : "default"
                        }
                      >
                        {member.status === "on-site"
                          ? "On Site"
                          : member.status === "en-route"
                            ? "En Route"
                            : "Office"}
                      </Pill>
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

            {/* Pending Approvals */}
            <Panel title="Pending Approvals" action={<Pill tone="warning">3</Pill>}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {[
                  { id: "CO #04", amount: "+$4,850", desc: "480V Arc Flash" },
                  { id: "EXP #884", amount: "$320", desc: "Hydrojet nozzle" },
                  { id: "PO #142", amount: "$1,250", desc: "Pump motor" },
                ].map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      padding: "0.75rem",
                      borderBottom: idx < 2 ? "1px solid hsl(var(--border))" : "none",
                      fontSize: "0.875rem",
                      transition: "background-color 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLDivElement).style.backgroundColor =
                        "hsl(var(--muted) / 0.5)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent";
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontWeight: 500,
                        marginBottom: "0.25rem",
                      }}
                    >
                      <span>{item.id}</span>
                      <span style={{ color: "hsl(var(--brand))" }}>{item.amount}</span>
                    </div>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                      }}
                    >
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <Panel
          title="Upcoming Tasks & Dispatch"
          action={
            <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
              {upcomingTasks.length} scheduled
            </span>
          }
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            {upcomingTasks && upcomingTasks.length > 0 ? (
              upcomingTasks.map((task, idx) => (
                <div
                  key={task.id}
                  style={{
                    padding: "1rem",
                    borderBottom:
                      idx < upcomingTasks.length - 1 ? "1px solid hsl(var(--border))" : "none",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    transition: "background-color 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLDivElement).style.backgroundColor =
                      "hsl(var(--muted) / 0.5)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent";
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "start",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>
                        {task.title}
                      </p>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: "hsl(var(--muted-foreground))",
                          margin: "0.25rem 0 0 0",
                        }}
                      >
                        {task.location}
                      </p>
                    </div>
                    <Pill tone={task.priority}>{task.value}</Pill>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "1rem",
                      fontSize: "0.75rem",
                      color: "hsl(var(--muted-foreground))",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      <Clock style={{ width: "0.75rem", height: "0.75rem" }} />
                      {task.time}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                      <Avatar name={task.technician} />
                      {task.technician}
                    </div>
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
      </div>
    </>
  );
}
