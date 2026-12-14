import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Stat, Pill } from "@/components/app/ui";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { authFetch } from "@/lib/auth";
import { requireRole } from "@/lib/authGuards";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export const Route = createFileRoute("/_authed/")({
  // The dashboard APIs are ADMIN-only; workers are sent to My Assignments.
  beforeLoad: requireRole("ADMIN"),
  head: () => ({
    meta: [
      { title: "Dashboard — TradeOps" },
      { name: "description", content: "Dashboard overview" },
    ],
  }),
  component: Dashboard,
});

const API_BASE = "http://localhost/api/v1/dashboard";

function Dashboard() {
  const { getHeadersForGet, authInfo } = useApiHeaders();

  const [metrics, setMetrics] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [projectStats, setProjectStats] = useState<any>(null);
  const [workOrderStats, setWorkOrderStats] = useState<any>(null);
  const [revenueOverview, setRevenueOverview] = useState<any>(null);
  const [currentTasks, setCurrentTasks] = useState<any>(null);
  const [workerPerformance, setWorkerPerformance] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAllDashboardData = async () => {
      setLoading(true);
      setError(null);

      try {
        const headers = getHeadersForGet();
        const [
          metricsRes,
          summaryRes,
          projectStatsRes,
          workOrderStatsRes,
          revenueRes,
          tasksRes,
          workersRes,
        ] = await Promise.all([
          authFetch(`${API_BASE}/metrics`, { headers }),
          authFetch(`${API_BASE}/summary`, { headers }),
          authFetch(`${API_BASE}/project-stats`, { headers }),
          authFetch(`${API_BASE}/work-order-stats`, { headers }),
          authFetch(`${API_BASE}/revenue-overview`, { headers }),
          authFetch(`${API_BASE}/current-tasks`, { headers }),
          authFetch(`${API_BASE}/worker-performance`, { headers }),
        ]);

        if (
          !metricsRes.ok ||
          !summaryRes.ok ||
          !projectStatsRes.ok ||
          !workOrderStatsRes.ok ||
          !revenueRes.ok ||
          !tasksRes.ok ||
          !workersRes.ok
        ) {
          throw new Error("Failed to fetch dashboard data");
        }

        const [
          metricsData,
          summaryData,
          projectStatsData,
          workOrderStatsData,
          revenueData,
          tasksData,
          workersData,
        ] = await Promise.all([
          metricsRes.json(),
          summaryRes.json(),
          projectStatsRes.json(),
          workOrderStatsRes.json(),
          revenueRes.json(),
          tasksRes.json(),
          workersRes.json(),
        ]);

        setMetrics(metricsData);
        setSummary(summaryData);
        setProjectStats(projectStatsData);
        setWorkOrderStats(workOrderStatsData);
        setRevenueOverview(revenueData);
        setCurrentTasks(tasksData);
        setWorkerPerformance(workersData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) {
      fetchAllDashboardData();
    }
  }, [authInfo]);

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "2rem" }}>
        <Loader style={{ display: "inline", animation: "spin 1s linear infinite" }} />
        {" Loading dashboard..."}
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          margin: "1.25rem",
          padding: "1rem",
          backgroundColor: "hsl(var(--danger) / 0.1)",
          border: "1px solid hsl(var(--danger))",
          borderRadius: "0.5rem",
          color: "hsl(var(--danger))",
          display: "flex",
          gap: "0.5rem",
        }}
      >
        <AlertCircle style={{ width: "1rem", height: "1rem" }} />
        {error}
      </div>
    );
  }

  // Prepare data for charts
  const monthlyRevenueData = revenueOverview?.monthlyRevenue
    ? Object.entries(revenueOverview.monthlyRevenue).map(([month, value]) => ({
        month: month.slice(0, 3), // "January" -> "Jan"
        revenue: parseInt(String(value).replace(/\D/g, "") || "0"), // "$500" -> 500
      }))
    : [];

  const projectStatusData = projectStats?.byStatus
    ? Object.entries(projectStats.byStatus).map(([status, count]) => ({
        name: status.replace(/_/g, " "),
        value: count,
      }))
    : [];

  const priorityData = workOrderStats?.byPriority
    ? Object.entries(workOrderStats.byPriority).map(([priority, count]) => ({
        name: priority,
        value: count,
      }))
    : [];

  const statusData = workOrderStats?.byStatus
    ? Object.entries(workOrderStats.byStatus).map(([status, count]) => ({
        name: status.replace(/_/g, " "),
        value: count,
      }))
    : [];

  const COLORS = ["#3b82f6", "#ef4444", "#f59e0b", "#10b981", "#8b5cf6"];

  return (
    <>
      <PageHeader section="Home" title="Dashboard" />

      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
        {/* Row 1: Top KPI Cards */}
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 0,
            }}
          >
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Total Projects" value={metrics?.totalProjects || 0} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Total Work Orders" value={metrics?.totalWorkOrders || 0} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Completion Rate" value={metrics?.completionRate || "0%"} />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat label="Total Revenue" value={revenueOverview?.totalRevenue || "$0"} />
            </div>
          </div>
        </Panel>

        {/* Row 2: Revenue Metrics */}
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1.25rem",
              padding: "1rem",
            }}
          >
            <div
              style={{
                backgroundColor: "hsl(var(--muted) / 0.5)",
                padding: "1rem",
                borderRadius: "0.375rem",
              }}
            >
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Total Revenue
              </p>
              <p style={{ fontWeight: 700, fontSize: "1.25rem", margin: "0.5rem 0 0 0" }}>
                {revenueOverview?.totalRevenue || "$0"}
              </p>
            </div>

            <div
              style={{
                backgroundColor: "hsl(var(--muted) / 0.5)",
                padding: "1rem",
                borderRadius: "0.375rem",
              }}
            >
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Avg Revenue Per Work Order ⭐
              </p>
              <p style={{ fontWeight: 700, fontSize: "1.25rem", margin: "0.5rem 0 0 0" }}>
                {revenueOverview?.averageRevenuePerWorkOrder || "$0"}
              </p>
            </div>

            <div
              style={{
                backgroundColor: "hsl(var(--muted) / 0.5)",
                padding: "1rem",
                borderRadius: "0.375rem",
              }}
            >
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Net Revenue ⭐
              </p>
              <p style={{ fontWeight: 700, fontSize: "1.25rem", margin: "0.5rem 0 0 0" }}>
                {revenueOverview?.netRevenue || "$0"}
              </p>
            </div>

            <div
              style={{
                backgroundColor: "hsl(var(--muted) / 0.5)",
                padding: "1rem",
                borderRadius: "0.375rem",
              }}
            >
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Profit Margin
              </p>
              <p style={{ fontWeight: 700, fontSize: "1.25rem", margin: "0.5rem 0 0 0" }}>
                {revenueOverview?.profitMargin || "0%"}
              </p>
            </div>

            <div
              style={{
                backgroundColor: "hsl(var(--muted) / 0.5)",
                padding: "1rem",
                borderRadius: "0.375rem",
              }}
            >
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Revenue Growth
              </p>
              <p
                style={{
                  fontWeight: 700,
                  fontSize: "1.25rem",
                  margin: "0.5rem 0 0 0",
                  color: "hsl(var(--success))",
                }}
              >
                {revenueOverview?.revenueGrowth || "+0%"}
              </p>
            </div>
          </div>
        </Panel>

        {/* Row 3: Charts */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1.25rem",
          }}
        >
          {/* Task Distribution Pie Chart */}
          <Panel title="Task Distribution">
            <div style={{ height: "250px", padding: "1rem" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Completed", value: metrics?.taskDistribution?.completed || 0 },
                      { name: "In Progress", value: metrics?.taskDistribution?.inProgress || 0 },
                      { name: "Open", value: metrics?.taskDistribution?.open || 0 },
                    ]}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {COLORS.map((color, index) => (
                      <Cell key={`cell-${index}`} fill={color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Monthly Revenue Line Chart */}
          <Panel title="Monthly Revenue Trend">
            <div style={{ height: "250px", padding: "1rem" }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyRevenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="revenue" stroke="#3b82f6" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Project Status Donut Chart */}
          <Panel title="Project Status Distribution">
            <div style={{ height: "250px", padding: "1rem" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={projectStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {COLORS.map((color, index) => (
                      <Cell key={`cell-${index}`} fill={color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        {/* Row 4: Current Tasks */}
        <Panel title="⭐ Current Tasks">
          <div style={{ padding: "1rem" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
                gap: "1rem",
                marginBottom: "1.5rem",
              }}
            >
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                  textAlign: "center",
                }}
              >
                <p
                  style={{ color: "hsl(var(--muted-foreground))", margin: 0, fontSize: "0.875rem" }}
                >
                  In Progress
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {currentTasks?.taskCount?.inProgress || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                  textAlign: "center",
                }}
              >
                <p
                  style={{ color: "hsl(var(--muted-foreground))", margin: 0, fontSize: "0.875rem" }}
                >
                  Pending
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {currentTasks?.taskCount?.pending || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                  textAlign: "center",
                }}
              >
                <p
                  style={{ color: "hsl(var(--muted-foreground))", margin: 0, fontSize: "0.875rem" }}
                >
                  Total Active
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {currentTasks?.taskCount?.total || 0}
                </p>
              </div>
            </div>

            {/* Current Tasks List */}
            {currentTasks?.currentTasks && currentTasks.currentTasks.length > 0 ? (
              <div>
                <h4 style={{ margin: "0 0 1rem 0", fontSize: "0.875rem", fontWeight: 600 }}>
                  In Progress
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {currentTasks.currentTasks.map((task: any, idx: number) => (
                    <div
                      key={idx}
                      style={{
                        padding: "0.75rem",
                        backgroundColor: "hsl(var(--muted) / 0.3)",
                        borderRadius: "0.375rem",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <p style={{ fontWeight: 600, margin: 0, fontSize: "0.875rem" }}>
                          {task.title}
                        </p>
                        <p
                          style={{
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.25rem 0 0 0",
                            fontSize: "0.75rem",
                          }}
                        >
                          {task.workOrderId}
                        </p>
                      </div>
                      <Pill
                        tone={
                          task.priority === "HIGH"
                            ? "danger"
                            : task.priority === "MEDIUM"
                              ? "warning"
                              : "info"
                        }
                      >
                        {task.priority}
                      </Pill>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ color: "hsl(var(--muted-foreground))", textAlign: "center", margin: 0 }}>
                No current tasks
              </p>
            )}

            {/* Pending Tasks List */}
            {currentTasks?.pendingTasks && currentTasks.pendingTasks.length > 0 ? (
              <div style={{ marginTop: "1.5rem" }}>
                <h4 style={{ margin: "0 0 1rem 0", fontSize: "0.875rem", fontWeight: 600 }}>
                  Pending
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {currentTasks.pendingTasks.map((task: any, idx: number) => (
                    <div
                      key={idx}
                      style={{
                        padding: "0.75rem",
                        backgroundColor: "hsl(var(--muted) / 0.3)",
                        borderRadius: "0.375rem",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <p style={{ fontWeight: 600, margin: 0, fontSize: "0.875rem" }}>
                          {task.title}
                        </p>
                        <p
                          style={{
                            color: "hsl(var(--muted-foreground))",
                            margin: "0.25rem 0 0 0",
                            fontSize: "0.75rem",
                          }}
                        >
                          {task.workOrderId}
                        </p>
                      </div>
                      <Pill
                        tone={
                          task.priority === "HIGH"
                            ? "danger"
                            : task.priority === "MEDIUM"
                              ? "warning"
                              : "info"
                        }
                      >
                        {task.priority}
                      </Pill>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  textAlign: "center",
                  margin: "1rem 0 0 0",
                }}
              >
                No pending tasks
              </p>
            )}
          </div>
        </Panel>

        {/* Row 5: Worker Performance */}
        <Panel title="⭐ Worker Performance">
          <div style={{ padding: "1rem" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: "1rem",
                marginBottom: "1.5rem",
              }}
            >
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Total Workers
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {workerPerformance?.totalWorkersEngaged || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Avg Tasks Per Worker
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {workerPerformance?.averageTasksPerWorker || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Total Completed
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {workerPerformance?.totalTasksCompleted || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Overall Performance
                </p>
                <p
                  style={{
                    fontWeight: 700,
                    fontSize: "1.5rem",
                    margin: "0.5rem 0 0 0",
                    color: "hsl(var(--success))",
                  }}
                >
                  {workerPerformance?.overallPerformanceScore}⭐ / 5
                </p>
              </div>
            </div>

            {/* Top Performers Table */}
            {workerPerformance?.topPerformers && workerPerformance.topPerformers.length > 0 ? (
              <div>
                <h4 style={{ margin: "0 0 1rem 0", fontSize: "0.875rem", fontWeight: 600 }}>
                  Top 3 Performers
                </h4>
                <div
                  style={{
                    overflow: "x-auto",
                    backgroundColor: "hsl(var(--muted) / 0.3)",
                    borderRadius: "0.375rem",
                  }}
                >
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th
                          style={{
                            padding: "0.75rem",
                            textAlign: "left",
                            borderBottom: "1px solid hsl(var(--border))",
                            fontWeight: 600,
                            fontSize: "0.875rem",
                          }}
                        >
                          Rank
                        </th>
                        <th
                          style={{
                            padding: "0.75rem",
                            textAlign: "left",
                            borderBottom: "1px solid hsl(var(--border))",
                            fontWeight: 600,
                            fontSize: "0.875rem",
                          }}
                        >
                          Name
                        </th>
                        <th
                          style={{
                            padding: "0.75rem",
                            textAlign: "center",
                            borderBottom: "1px solid hsl(var(--border))",
                            fontWeight: 600,
                            fontSize: "0.875rem",
                          }}
                        >
                          Tasks Completed
                        </th>
                        <th
                          style={{
                            padding: "0.75rem",
                            textAlign: "center",
                            borderBottom: "1px solid hsl(var(--border))",
                            fontWeight: 600,
                            fontSize: "0.875rem",
                          }}
                        >
                          Rating
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {workerPerformance.topPerformers.map((worker: any, idx: number) => (
                        <tr key={idx}>
                          <td
                            style={{
                              padding: "0.75rem",
                              borderBottom: "1px solid hsl(var(--border))",
                              fontSize: "0.875rem",
                              fontWeight: 600,
                            }}
                          >
                            #{idx + 1}
                          </td>
                          <td
                            style={{
                              padding: "0.75rem",
                              borderBottom: "1px solid hsl(var(--border))",
                              fontSize: "0.875rem",
                            }}
                          >
                            {worker.name}
                          </td>
                          <td
                            style={{
                              padding: "0.75rem",
                              borderBottom: "1px solid hsl(var(--border))",
                              fontSize: "0.875rem",
                              textAlign: "center",
                              fontWeight: 600,
                            }}
                          >
                            {worker.tasksCompleted}
                          </td>
                          <td
                            style={{
                              padding: "0.75rem",
                              borderBottom: "1px solid hsl(var(--border))",
                              fontSize: "0.875rem",
                              textAlign: "center",
                              color: "hsl(var(--success))",
                              fontWeight: 600,
                            }}
                          >
                            ⭐ {worker.avgRating}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p style={{ color: "hsl(var(--muted-foreground))", textAlign: "center", margin: 0 }}>
                No worker performance data
              </p>
            )}
          </div>
        </Panel>

        {/* Row 6: Project Stats */}
        <Panel title="Project Statistics">
          <div style={{ padding: "1rem" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: "1rem",
                marginBottom: "1.5rem",
              }}
            >
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Total Projects
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {projectStats?.totalProjects || 0}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  Avg Duration
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.25rem", margin: "0.5rem 0 0 0" }}>
                  {projectStats?.avgProjectDuration || "N/A"}
                </p>
              </div>
              <div
                style={{
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                }}
              >
                <p
                  style={{
                    color: "hsl(var(--muted-foreground))",
                    margin: 0,
                    fontSize: "0.875rem",
                  }}
                >
                  On-Time Delivery
                </p>
                <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                  {projectStats?.onTimePercentage || "N/A"}
                </p>
              </div>
            </div>
          </div>
        </Panel>

        {/* Row 7: Work Order Stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1.25rem",
          }}
        >
          {/* Priority Distribution */}
          <Panel title="Work Order Priority Distribution">
            <div style={{ height: "250px", padding: "1rem" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Status Distribution */}
          <Panel title="Work Order Status Distribution">
            <div style={{ height: "250px", padding: "1rem" }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Completion Time */}
          <Panel>
            <div style={{ padding: "1rem" }}>
              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Total Work Orders
              </p>
              <p style={{ fontWeight: 700, fontSize: "2rem", margin: "0.5rem 0 1rem 0" }}>
                {workOrderStats?.totalWorkOrders || 0}
              </p>

              <p
                style={{
                  color: "hsl(var(--muted-foreground))",
                  margin: 0,
                  fontSize: "0.875rem",
                  fontWeight: 500,
                }}
              >
                Avg Completion Time
              </p>
              <p style={{ fontWeight: 700, fontSize: "1.5rem", margin: "0.5rem 0 0 0" }}>
                {workOrderStats?.avgCompletionTime || "N/A"}
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
