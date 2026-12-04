import { useState, useEffect, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, X, Loader, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { useSecureStorage } from "@/hooks/useSecureStorage";
import { useApiHeaders } from "@/hooks/useApiHeaders";

export const Route = createFileRoute("/assignments")({
  head: () => ({
    meta: [
      { title: "My Assignments — TradeOps" },
      { name: "description", content: "View and manage your work assignments" },
    ],
  }),
  component: Assignments,
});

interface Assignment {
  assignmentId: string;
  workOrderId: string;
  workOrderTitle: string;
  projectName: string;
  plannedStart: string;
  status: "PENDING_ACCEPTANCE" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "REJECTED";
}

interface ListResponse {
  items: Assignment[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function Assignments() {
  const { getAuthInfo } = useSecureStorage();
  const { getHeadersForGet, getHeaders } = useApiHeaders();
  const authInfo = useMemo(() => getAuthInfo(), []);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Fetch assignments
  useEffect(() => {
    const fetchAssignments = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL("http://localhost/api/v1/me/assignments");
        url.searchParams.append("page", page.toString());
        url.searchParams.append("pageSize", pageSize.toString());
        if (statusFilter) url.searchParams.append("status", statusFilter);

        const response = await fetch(url.toString(), {
          headers: getHeadersForGet(),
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
  }, [page, pageSize, statusFilter, authInfo]);

  const handleAcceptAssignment = async (assignmentId: string) => {
    setProcessingId(assignmentId);

    try {
      const response = await fetch(`http://localhost/api/v1/assignments/${assignmentId}/accept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify({
          comment: "Assignment accepted",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to accept assignment");
      }

      // Update assignment status
      setAssignments(
        assignments.map((a) =>
          a.assignmentId === assignmentId ? { ...a, status: "ACCEPTED" as const } : a,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept assignment");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectAssignment = async (assignmentId: string) => {
    if (!confirm("Are you sure you want to reject this assignment?")) return;

    setProcessingId(assignmentId);

    try {
      const response = await fetch(`http://localhost/api/v1/assignments/${assignmentId}/reject`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify({
          reason: "Cannot attend",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to reject assignment");
      }

      // Update assignment status
      setAssignments(
        assignments.map((a) =>
          a.assignmentId === assignmentId ? { ...a, status: "REJECTED" as const } : a,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject assignment");
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusColor = (status: Assignment["status"]) => {
    switch (status) {
      case "PENDING_ACCEPTANCE":
        return "warning";
      case "ACCEPTED":
        return "info";
      case "IN_PROGRESS":
        return "info";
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
      <PageHeader section="Work" title="My Assignments" />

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
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>All Assignments</h1>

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
                label="Accepted"
                value={assignments.filter((a) => a.status === "ACCEPTED").length}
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
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {["", "PENDING_ACCEPTANCE", "ACCEPTED", "IN_PROGRESS", "COMPLETED"].map((status) => (
            <button
              key={status || "all"}
              onClick={() => {
                setStatusFilter(status);
                setPage(1);
              }}
              style={{
                padding: "0.375rem 0.75rem",
                backgroundColor:
                  statusFilter === status ? "hsl(var(--primary))" : "hsl(var(--muted))",
                color:
                  statusFilter === status
                    ? "hsl(var(--primary-foreground))"
                    : "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.25rem",
                cursor: "pointer",
                fontSize: "0.875rem",
              }}
            >
              {status ? status.replace(/_/g, " ") : "All"}
            </button>
          ))}
        </div>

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
                </div>

                {assignment.status === "PENDING_ACCEPTANCE" && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      onClick={() => handleAcceptAssignment(assignment.assignmentId)}
                      disabled={processingId !== null}
                      style={{
                        flex: 1,
                        padding: "0.5rem",
                        backgroundColor: "hsl(var(--success))",
                        color: "hsl(var(--primary-foreground))",
                        border: "none",
                        borderRadius: "0.375rem",
                        cursor: processingId ? "not-allowed" : "pointer",
                        fontWeight: 500,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.5rem",
                        opacity: processingId ? 0.6 : 1,
                      }}
                    >
                      <Check style={{ width: "1rem", height: "1rem" }} />
                      Accept
                    </button>
                    <button
                      onClick={() => handleRejectAssignment(assignment.assignmentId)}
                      disabled={processingId !== null}
                      style={{
                        flex: 1,
                        padding: "0.5rem",
                        backgroundColor: "hsl(var(--danger))",
                        color: "hsl(var(--primary-foreground))",
                        border: "none",
                        borderRadius: "0.375rem",
                        cursor: processingId ? "not-allowed" : "pointer",
                        fontWeight: 500,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.5rem",
                        opacity: processingId ? 0.6 : 1,
                      }}
                    >
                      <X style={{ width: "1rem", height: "1rem" }} />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </Panel>
          ))}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem" }}>
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              style={{ padding: "0.5rem 1rem" }}
            >
              Previous
            </button>
            <span style={{ padding: "0.5rem 1rem" }}>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              style={{ padding: "0.5rem 1rem" }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
}
