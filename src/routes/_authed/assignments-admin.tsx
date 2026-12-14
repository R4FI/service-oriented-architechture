import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { requireRole } from "@/lib/authGuards";
import { authFetch } from "@/lib/auth";
import { useApiQuery } from "@/components/app/kitHooks";
import { listWorkersForPicker } from "@/lib/tasks";
import type { AssignmentStatus } from "@/lib/workerAssignments";

export const Route = createFileRoute("/_authed/assignments-admin")({
  beforeLoad: requireRole("ADMIN"),
  head: () => ({
    meta: [
      { title: "All Assignments — TradeOps" },
      { name: "description", content: "View all organization assignments" },
    ],
  }),
  component: AssignmentsAdmin,
});

interface Assignment {
  assignmentId: string;
  workOrderId: string;
  workOrderTitle: string;
  projectName: string;
  workerId: string;
  plannedStart: string;
  status: AssignmentStatus;
  createdAt: string;
  updatedAt: string;
}

interface ListResponse {
  items: Assignment[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function AssignmentsAdmin() {
  const { getHeadersForGet, authInfo } = useApiHeaders();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);

  const [filters, setFilters] = useState({
    status: "",
    workerId: "",
    startDate: "",
    endDate: "",
  });

  // Workers for the filter dropdown (GET /workers), so admins pick a name instead of typing an id.
  const workers = useApiQuery((signal) => listWorkersForPicker(signal), []);
  const workerName = (id: string) => workers.data?.find((w) => w.workerId === id)?.name;

  // Fetch all assignments
  useEffect(() => {
    const fetchAssignments = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL("http://localhost/api/v1/assignments");
        url.searchParams.append("page", page.toString());
        url.searchParams.append("pageSize", pageSize.toString());

        if (filters.status) url.searchParams.append("status", filters.status);
        if (filters.workerId) url.searchParams.append("workerId", filters.workerId);
        if (filters.startDate) url.searchParams.append("startDate", filters.startDate);
        if (filters.endDate) url.searchParams.append("endDate", filters.endDate);

        const response = await authFetch(url.toString(), {
          headers: {
            ...getHeadersForGet(),
          },
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: ListResponse = await response.json();
        setAssignments(data.items);
        setTotalPages(data.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch assignments");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) fetchAssignments();
  }, [page, pageSize, filters, authInfo]);

  const getStatusColor = (status: Assignment["status"]) => {
    switch (status) {
      case "PENDING_ACCEPTANCE":
        return "warning";
      case "ACCEPTED":
        return "info";
      case "IN_PROGRESS":
        return "info";
      case "AWAITING_REVIEW":
        return "brand";
      case "COMPLETED":
        return "success";
      case "REJECTED":
        return "danger";
      default:
        return "muted";
    }
  };

  if (!authInfo) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "red" }}>Not authenticated</div>
    );
  }

  return (
    <>
      <PageHeader section="Team" title="All Assignments" />

      {error && (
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
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", padding: "1.25rem" }}>
        {/* Header */}
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
          All Organization Assignments
        </h1>

        {/* Stats */}
        <Panel>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 0,
            }}
          >
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Total" value={assignments.length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="Pending"
                value={assignments.filter((a) => a.status === "PENDING_ACCEPTANCE").length}
              />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="In Progress"
                value={assignments.filter((a) => a.status === "IN_PROGRESS").length}
              />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat
                label="Completed"
                value={assignments.filter((a) => a.status === "COMPLETED").length}
              />
            </div>
          </div>
        </Panel>

        {/* Filters */}
        <Panel>
          <div
            style={{
              padding: "1rem",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1rem",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                  fontSize: "0.875rem",
                }}
              >
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => {
                  setFilters({ ...filters, status: e.target.value });
                  setPage(1);
                }}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  boxSizing: "border-box",
                }}
              >
                <option value="">-- All Statuses --</option>
                <option>PENDING_ACCEPTANCE</option>
                <option>ACCEPTED</option>
                <option>IN_PROGRESS</option>
                <option value="AWAITING_REVIEW">AWAITING_REVIEW (needs review)</option>
                <option>COMPLETED</option>
                <option value="REJECTED">REJECTED (declined)</option>
                <option>CANCELLED</option>
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                  fontSize: "0.875rem",
                }}
              >
                Worker
              </label>
              <select
                value={filters.workerId}
                disabled={workers.loading}
                onChange={(e) => {
                  setFilters({ ...filters, workerId: e.target.value });
                  setPage(1);
                }}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  boxSizing: "border-box",
                }}
              >
                <option value="">
                  {workers.loading
                    ? "Loading workers…"
                    : workers.error
                      ? "Couldn't load workers"
                      : "-- All Workers --"}
                </option>
                {(workers.data ?? []).map((w) => (
                  <option key={w.workerId} value={w.workerId}>
                    {w.name} ({w.workerId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                  fontSize: "0.875rem",
                }}
              >
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: "0.25rem",
                  fontSize: "0.875rem",
                }}
              >
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "0.375rem",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>
        </Panel>

        {/* Loading */}
        {loading && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            <Loader style={{ display: "inline", animation: "spin 1s linear infinite" }} />
            {" Loading..."}
          </div>
        )}

        {/* Assignments List */}
        {!loading && assignments.length === 0 && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            No assignments found
          </div>
        )}

        {!loading &&
          assignments.map((assignment) => (
            <Panel key={assignment.assignmentId}>
              <div
                style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "1rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontWeight: 600, fontSize: "1rem", margin: "0 0 0.25rem 0" }}>
                      {assignment.workOrderTitle}
                    </h3>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        fontSize: "0.875rem",
                        margin: 0,
                      }}
                    >
                      {assignment.projectName}
                    </p>
                  </div>
                  <Pill tone={getStatusColor(assignment.status)}>
                    {assignment.status.replace(/_/g, " ")}
                  </Pill>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "0.75rem",
                    backgroundColor: "hsl(var(--muted) / 0.5)",
                    padding: "0.75rem",
                    borderRadius: "0.375rem",
                    fontSize: "0.875rem",
                  }}
                >
                  <div>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                        fontSize: "0.75rem",
                      }}
                    >
                      Assignment ID
                    </p>
                    <p
                      style={{
                        fontWeight: 600,
                        margin: 0,
                        fontFamily: "monospace",
                        fontSize: "0.75rem",
                      }}
                    >
                      {assignment.assignmentId}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                        fontSize: "0.75rem",
                      }}
                    >
                      Worker
                    </p>
                    <p style={{ fontWeight: 600, margin: 0 }}>
                      {workerName(assignment.workerId) ?? assignment.workerId}
                    </p>
                    {workerName(assignment.workerId) && (
                      <p
                        style={{
                          margin: 0,
                          fontFamily: "monospace",
                          fontSize: "0.75rem",
                          color: "hsl(var(--muted-foreground))",
                        }}
                      >
                        {assignment.workerId}
                      </p>
                    )}
                  </div>
                  <div>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                        fontSize: "0.75rem",
                      }}
                    >
                      Planned Start
                    </p>
                    <p style={{ fontWeight: 600, margin: 0 }}>
                      {new Date(assignment.plannedStart).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        margin: 0,
                        fontSize: "0.75rem",
                      }}
                    >
                      Created
                    </p>
                    <p style={{ fontWeight: 600, margin: 0, fontSize: "0.75rem" }}>
                      {new Date(assignment.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </Panel>
          ))}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem" }}>
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              style={{ padding: "0.5rem 1rem", cursor: page === 1 ? "not-allowed" : "pointer" }}
            >
              Previous
            </button>
            <span style={{ padding: "0.5rem 1rem" }}>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              style={{
                padding: "0.5rem 1rem",
                cursor: page === totalPages ? "not-allowed" : "pointer",
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
