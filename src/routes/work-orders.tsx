import { useState, useEffect, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Loader, AlertCircle, Trash2, Edit2 } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useSecureStorage } from "@/hooks/useSecureStorage";
import { useApiHeaders } from "@/hooks/useApiHeaders";

export const Route = createFileRoute("/work-orders")({
  head: () => ({
    meta: [
      { title: "Work Orders — TradeOps" },
      { name: "description", content: "Manage work orders and assignments" },
    ],
  }),
  component: WorkOrders,
});

interface Project {
  projectId: string;
  name: string;
  status: string;
}

interface WorkOrder {
  workOrderId: string;
  projectId: string;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  dueAt: string;
  requiredSkills: string[];
}

interface ListResponse {
  items: WorkOrder[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface ProjectListResponse {
  items: Project[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function WorkOrders() {
  const { getAuthInfo } = useSecureStorage();
  const { getHeadersForGet, getHeaders } = useApiHeaders();
  const authInfo = useMemo(() => getAuthInfo(), []);
  const isAdmin = authInfo?.userRole === "ADMIN";

  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [availableWorkers, setAvailableWorkers] = useState<AvailableWorker[]>([]);
  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState<string | null>(null);

  interface AvailableWorker {
    workerId: string;
    name: string;
    skills: string[];
    availableFrom: string;
    availableUntil: string;
    availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "ON_LEAVE";
  }

  const [formData, setFormData] = useState({
    projectId: "",
    title: "",
    priority: "MEDIUM",
    dueAt: "",
    requiredSkills: "",
  });

  const [assignData, setAssignData] = useState({
    workerId: "",
    plannedStart: "",
  });

  const [statusData, setStatusData] = useState({
    status: "IN_PROGRESS",
    reason: "",
    expectedVersion: 1,
  });

  const [completeData, setCompleteData] = useState({
    completionNotes: "",
    evidenceRefs: "",
  });

  const [updateData, setUpdateData] = useState({
    status: "IN_PROGRESS",
    note: "",
    evidenceRefs: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch work orders
  useEffect(() => {
    const fetchWorkOrders = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL("http://localhost/api/v1/work-orders");
        url.searchParams.append("page", page.toString());
        url.searchParams.append("pageSize", pageSize.toString());
        if (statusFilter) url.searchParams.append("status", statusFilter);
        if (priorityFilter) url.searchParams.append("priority", priorityFilter);

        const response = await fetch(url.toString(), {
          headers: {
            ...getHeaders(),
          },
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: ListResponse = await response.json();
        setWorkOrders(data.items);
        setTotalPages(data.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch work orders");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) fetchWorkOrders();
  }, [page, pageSize, statusFilter, priorityFilter, authInfo]);

  // Fetch projects for dropdown
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await fetch("http://localhost/api/v1/projects?pageSize=100", {
          headers: {
            ...getHeaders(),
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch projects");
        }

        const data: ProjectListResponse = await response.json();
        setProjects(data.items);
      } catch (err) {
        console.error("Failed to fetch projects:", err);
      }
    };

    if (authInfo && showCreateModal) {
      fetchProjects();
    }
  }, [authInfo, showCreateModal]);

  // Fetch available workers for assignment
  useEffect(() => {
    const fetchAvailableWorkers = async () => {
      try {
        const response = await fetch("http://localhost/api/v1/workers?pageSize=100&status=ACTIVE", {
          headers: {
            ...getHeaders(),
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch available workers");
        }

        const data = await response.json();
        setAvailableWorkers(data.items || []);
      } catch (err) {
        console.error("Failed to fetch available workers:", err);
        setAvailableWorkers([]);
      }
    };

    if (authInfo && showAssignModal) {
      fetchAvailableWorkers();
    }
  }, [authInfo, showAssignModal]);

  const handleCreateWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        projectId: formData.projectId,
        title: formData.title,
        priority: formData.priority,
        dueAt: formData.dueAt,
        requiredSkills: formData.requiredSkills.split(",").map((s) => s.trim()),
      };

      const response = await fetch("http://localhost/api/v1/work-orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Failed to create work order");
      }

      const newWorkOrder: WorkOrder = await response.json();
      setWorkOrders([newWorkOrder, ...workOrders]);
      setShowCreateModal(false);
      setFormData({
        projectId: "",
        title: "",
        priority: "MEDIUM",
        dueAt: "",
        requiredSkills: "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkOrder) return;

    setIsSubmitting(true);

    try {
      const payload = {
        workerId: assignData.workerId,
        plannedStart: assignData.plannedStart,
      };

      const response = await fetch(
        `http://localhost/api/v1/work-orders/${selectedWorkOrder.workOrderId}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to assign work order");
      }

      setShowAssignModal(false);
      setAssignData({ workerId: "", plannedStart: "" });
      setSelectedWorkOrder(null);
      // Refresh list
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWorkOrder = async (workOrderId: string) => {
    setSelectedWorkOrderId(workOrderId);
    setShowDeleteModal(true);
  };

  const confirmDeleteWorkOrder = async () => {
    if (!selectedWorkOrderId) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(`http://localhost/api/v1/work-orders/${selectedWorkOrderId}`, {
        method: "DELETE",
        headers: {
          ...getHeaders(),
        },
      });

      if (!response.ok) {
        throw new Error("Failed to delete work order");
      }

      setWorkOrders(workOrders.filter((wo) => wo.workOrderId !== selectedWorkOrderId));
      setShowDeleteModal(false);
      setSelectedWorkOrderId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkOrder) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `http://localhost/api/v1/work-orders/${selectedWorkOrder.workOrderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(statusData),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update work order status");
      }

      setWorkOrders(
        workOrders.map((wo) =>
          wo.workOrderId === selectedWorkOrder.workOrderId
            ? { ...wo, status: statusData.status as WorkOrder["status"] }
            : wo,
        ),
      );
      setShowStatusModal(false);
      setSelectedWorkOrder(null);
      setStatusData({ status: "IN_PROGRESS", reason: "", expectedVersion: 1 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkOrder) return;

    setIsSubmitting(true);
    try {
      const payload = {
        completionNotes: completeData.completionNotes,
        evidenceRefs: completeData.evidenceRefs
          .split(",")
          .map((e) => e.trim())
          .filter(Boolean),
      };

      const response = await fetch(
        `http://localhost/api/v1/work-orders/${selectedWorkOrder.workOrderId}/complete`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to complete work order");
      }

      setWorkOrders(
        workOrders.map((wo) =>
          wo.workOrderId === selectedWorkOrder.workOrderId
            ? { ...wo, status: "COMPLETED" as WorkOrder["status"] }
            : wo,
        ),
      );
      setShowCompleteModal(false);
      setSelectedWorkOrder(null);
      setCompleteData({ completionNotes: "", evidenceRefs: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete work order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitWorkUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkOrder) return;

    setIsSubmitting(true);
    try {
      const payload = {
        status: updateData.status,
        note: updateData.note,
        evidenceRefs: updateData.evidenceRefs
          .split(",")
          .map((e) => e.trim())
          .filter(Boolean),
      };

      const response = await fetch(
        `http://localhost/api/v1/work-orders/${selectedWorkOrder.workOrderId}/updates`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to submit work update");
      }

      setShowUpdateModal(false);
      setSelectedWorkOrder(null);
      setUpdateData({ status: "IN_PROGRESS", note: "", evidenceRefs: "" });
      // Refresh list
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit work update");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPriorityColor = (priority: WorkOrder["priority"]) => {
    switch (priority) {
      case "HIGH":
        return "danger";
      case "MEDIUM":
        return "warning";
      case "LOW":
        return "info";
      default:
        return "muted";
    }
  };

  const getStatusColor = (status: WorkOrder["status"]) => {
    switch (status) {
      case "IN_PROGRESS":
        return "info";
      case "COMPLETED":
        return "success";
      case "CANCELLED":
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
      <PageHeader section="Construction" title="Work Orders" />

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
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>All Work Orders</h1>
          {isAdmin && (
            <button
              onClick={() => setShowCreateModal(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.5rem 1rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              <Plus style={{ width: "1rem", height: "1rem" }} />
              New Work Order
            </button>
          )}
        </div>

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
              <Stat label="Total" value={workOrders.length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Open" value={workOrders.filter((wo) => wo.status === "OPEN").length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="In Progress"
                value={workOrders.filter((wo) => wo.status === "IN_PROGRESS").length}
              />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat
                label="Completed"
                value={workOrders.filter((wo) => wo.status === "COMPLETED").length}
              />
            </div>
          </div>
        </Panel>

        {/* Filters */}
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <div>
            <label style={{ fontSize: "0.875rem", fontWeight: 500, marginRight: "0.5rem" }}>
              Status:
            </label>
            {["", "OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((status) => (
              <button
                key={status || "all"}
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                style={{
                  padding: "0.25rem 0.5rem",
                  margin: "0.25rem",
                  backgroundColor:
                    statusFilter === status ? "hsl(var(--primary))" : "hsl(var(--muted))",
                  color:
                    statusFilter === status
                      ? "hsl(var(--primary-foreground))"
                      : "hsl(var(--foreground))",
                  border: "none",
                  borderRadius: "0.25rem",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                }}
              >
                {status || "All"}
              </button>
            ))}
          </div>
          <div>
            <label style={{ fontSize: "0.875rem", fontWeight: 500, marginRight: "0.5rem" }}>
              Priority:
            </label>
            {["", "LOW", "MEDIUM", "HIGH"].map((priority) => (
              <button
                key={priority || "all"}
                onClick={() => {
                  setPriorityFilter(priority);
                  setPage(1);
                }}
                style={{
                  padding: "0.25rem 0.5rem",
                  margin: "0.25rem",
                  backgroundColor:
                    priorityFilter === priority ? "hsl(var(--primary))" : "hsl(var(--muted))",
                  color:
                    priorityFilter === priority
                      ? "hsl(var(--primary-foreground))"
                      : "hsl(var(--foreground))",
                  border: "none",
                  borderRadius: "0.25rem",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                }}
              >
                {priority || "All"}
              </button>
            ))}
          </div>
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

        {/* Work Orders List */}
        {!loading && workOrders.length === 0 && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            No work orders found
          </div>
        )}

        {!loading &&
          workOrders.map((workOrder) => (
            <Panel key={workOrder.workOrderId}>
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
                      {workOrder.title}
                    </h3>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        fontSize: "0.875rem",
                        margin: 0,
                      }}
                    >
                      {workOrder.workOrderId}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Pill tone={getStatusColor(workOrder.status)}>{workOrder.status}</Pill>
                    <Pill tone={getPriorityColor(workOrder.priority)}>{workOrder.priority}</Pill>
                  </div>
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
                      Project ID
                    </p>
                    <p
                      style={{
                        fontWeight: 600,
                        margin: 0,
                        fontFamily: "monospace",
                        fontSize: "0.75rem",
                      }}
                    >
                      {workOrder.projectId}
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
                      Due Date
                    </p>
                    <p style={{ fontWeight: 600, margin: 0 }}>
                      {new Date(workOrder.dueAt).toLocaleDateString()}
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
                      Skills Required
                    </p>
                    <p style={{ fontWeight: 600, margin: 0, fontSize: "0.75rem" }}>
                      {workOrder.requiredSkills.join(", ")}
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {isAdmin && (
                    <button
                      onClick={() => {
                        setSelectedWorkOrder(workOrder);
                        setShowAssignModal(true);
                      }}
                      style={{
                        flex: 1,
                        minWidth: "80px",
                        padding: "0.5rem",
                        backgroundColor: "hsl(var(--primary))",
                        color: "hsl(var(--primary-foreground))",
                        border: "none",
                        borderRadius: "0.375rem",
                        cursor: "pointer",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                      }}
                    >
                      Assign
                    </button>
                  )}

                  {workOrder.status === "OPEN" && (
                    <button
                      onClick={() => {
                        setSelectedWorkOrder(workOrder);
                        setShowStatusModal(true);
                      }}
                      style={{
                        flex: 1,
                        minWidth: "80px",
                        padding: "0.5rem",
                        backgroundColor: "hsl(var(--info) / 0.2)",
                        color: "hsl(var(--info))",
                        border: "none",
                        borderRadius: "0.375rem",
                        cursor: "pointer",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                      }}
                    >
                      Start
                    </button>
                  )}

                  {workOrder.status === "IN_PROGRESS" && (
                    <>
                      <button
                        onClick={() => {
                          setSelectedWorkOrder(workOrder);
                          setShowUpdateModal(true);
                        }}
                        style={{
                          flex: 1,
                          minWidth: "80px",
                          padding: "0.5rem",
                          backgroundColor: "hsl(var(--warning) / 0.2)",
                          color: "hsl(var(--warning))",
                          border: "none",
                          borderRadius: "0.375rem",
                          cursor: "pointer",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                        }}
                      >
                        Update
                      </button>
                      <button
                        onClick={() => {
                          setSelectedWorkOrder(workOrder);
                          setShowCompleteModal(true);
                        }}
                        style={{
                          flex: 1,
                          minWidth: "80px",
                          padding: "0.5rem",
                          backgroundColor: "hsl(var(--success) / 0.2)",
                          color: "hsl(var(--success))",
                          border: "none",
                          borderRadius: "0.375rem",
                          cursor: "pointer",
                          fontSize: "0.875rem",
                          fontWeight: 500,
                        }}
                      >
                        Complete
                      </button>
                    </>
                  )}

                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteWorkOrder(workOrder.workOrderId)}
                      style={{
                        padding: "0.5rem 1rem",
                        backgroundColor: "hsl(var(--danger) / 0.1)",
                        color: "hsl(var(--danger))",
                        border: "none",
                        borderRadius: "0.375rem",
                        cursor: "pointer",
                      }}
                      title="Delete work order"
                    >
                      <Trash2 style={{ width: "1rem", height: "1rem" }} />
                    </button>
                  )}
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

      {/* Create Work Order Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Work Order"
      >
        <form
          onSubmit={handleCreateWorkOrder}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Project
            </label>
            <select
              required
              value={formData.projectId}
              onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option value="">-- Select a project --</option>
              {projects.map((project) => (
                <option key={project.projectId} value={project.projectId}>
                  {project.name} ({project.projectId})
                </option>
              ))}
            </select>
            {formData.projectId && (
              <div
                style={{
                  marginTop: "0.5rem",
                  padding: "0.5rem",
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                }}
              >
                <p style={{ margin: 0, color: "hsl(var(--muted-foreground))" }}>Selected:</p>
                <p style={{ margin: "0.25rem 0 0 0", fontWeight: 600 }}>
                  {projects.find((p) => p.projectId === formData.projectId)?.name}
                </p>
              </div>
            )}
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Title
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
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
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Priority
            </label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option>LOW</option>
              <option>MEDIUM</option>
              <option>HIGH</option>
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Due Date
            </label>
            <input
              type="datetime-local"
              required
              value={formData.dueAt}
              onChange={(e) => setFormData({ ...formData, dueAt: e.target.value })}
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
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Required Skills (comma-separated)
            </label>
            <input
              type="text"
              value={formData.requiredSkills}
              onChange={(e) => setFormData({ ...formData, requiredSkills: e.target.value })}
              placeholder="e.g., ELECTRICAL_INSTALLATION, SITE_SAFETY"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Creating..." : "Create"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Work Order Modal */}
      <Modal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        title="Assign Work Order"
      >
        <form
          onSubmit={handleAssignWorkOrder}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Select Worker
            </label>
            <select
              required
              value={assignData.workerId}
              onChange={(e) => setAssignData({ ...assignData, workerId: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option value="">-- Select a worker --</option>
              {availableWorkers.map((worker) => (
                <option key={worker.workerId} value={worker.workerId}>
                  {worker.name} ({worker.workerId}) - {worker.skills.join(", ")}
                </option>
              ))}
            </select>
            {assignData.workerId && (
              <div
                style={{
                  marginTop: "0.5rem",
                  padding: "0.5rem",
                  backgroundColor: "hsl(var(--muted) / 0.5)",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                }}
              >
                <p style={{ margin: 0, color: "hsl(var(--muted-foreground))" }}>Selected:</p>
                <p style={{ margin: "0.25rem 0 0 0", fontWeight: 600 }}>
                  {availableWorkers.find((w) => w.workerId === assignData.workerId)?.name}
                </p>
                <p
                  style={{
                    margin: "0.25rem 0 0 0",
                    fontSize: "0.75rem",
                    color: "hsl(var(--muted-foreground))",
                  }}
                >
                  Skills:{" "}
                  {availableWorkers
                    .find((w) => w.workerId === assignData.workerId)
                    ?.skills.join(", ")}
                </p>
              </div>
            )}
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Planned Start
            </label>
            <input
              type="datetime-local"
              required
              value={assignData.plannedStart}
              onChange={(e) => setAssignData({ ...assignData, plannedStart: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Assigning..." : "Assign"}
            </button>
            <button
              type="button"
              onClick={() => setShowAssignModal(false)}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedWorkOrderId(null);
        }}
        title="Delete Work Order"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <p style={{ margin: 0, color: "hsl(var(--foreground))" }}>
            Are you sure you want to delete this work order? This action cannot be undone.
          </p>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={confirmDeleteWorkOrder}
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--danger))",
                color: "hsl(var(--danger-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
                fontWeight: 500,
              }}
            >
              {isSubmitting ? "Deleting..." : "Delete"}
            </button>
            <button
              onClick={() => {
                setShowDeleteModal(false);
                setSelectedWorkOrderId(null);
              }}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
                fontWeight: 500,
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* Update Status Modal */}
      <Modal
        isOpen={showStatusModal}
        onClose={() => {
          setShowStatusModal(false);
          setSelectedWorkOrder(null);
        }}
        title="Update Work Order Status"
      >
        <form
          onSubmit={handleUpdateStatus}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              New Status
            </label>
            <select
              value={statusData.status}
              onChange={(e) => setStatusData({ ...statusData, status: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option>OPEN</option>
              <option>IN_PROGRESS</option>
              <option>COMPLETED</option>
              <option>CANCELLED</option>
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Reason
            </label>
            <textarea
              value={statusData.reason}
              onChange={(e) => setStatusData({ ...statusData, reason: e.target.value })}
              placeholder="Enter reason for status change"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
                minHeight: "80px",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Updating..." : "Update Status"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowStatusModal(false);
                setSelectedWorkOrder(null);
              }}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Work Order Modal */}
      <Modal
        isOpen={showCompleteModal}
        onClose={() => {
          setShowCompleteModal(false);
          setSelectedWorkOrder(null);
        }}
        title="Complete Work Order"
      >
        <form
          onSubmit={handleCompleteWorkOrder}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Completion Notes
            </label>
            <textarea
              required
              value={completeData.completionNotes}
              onChange={(e) =>
                setCompleteData({ ...completeData, completionNotes: e.target.value })
              }
              placeholder="Describe what was completed"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
                minHeight: "100px",
              }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Evidence References (comma-separated)
            </label>
            <input
              type="text"
              value={completeData.evidenceRefs}
              onChange={(e) => setCompleteData({ ...completeData, evidenceRefs: e.target.value })}
              placeholder="e.g., file_501, file_502"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--success))",
                color: "hsl(var(--success-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Completing..." : "Complete"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCompleteModal(false);
                setSelectedWorkOrder(null);
              }}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit Work Update Modal */}
      <Modal
        isOpen={showUpdateModal}
        onClose={() => {
          setShowUpdateModal(false);
          setSelectedWorkOrder(null);
        }}
        title="Submit Work Update"
      >
        <form
          onSubmit={handleSubmitWorkUpdate}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Update Status
            </label>
            <select
              value={updateData.status}
              onChange={(e) => setUpdateData({ ...updateData, status: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option>IN_PROGRESS</option>
              <option>COMPLETED</option>
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Update Note
            </label>
            <textarea
              required
              value={updateData.note}
              onChange={(e) => setUpdateData({ ...updateData, note: e.target.value })}
              placeholder="Describe progress or status update"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
                minHeight: "100px",
              }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Evidence References (comma-separated)
            </label>
            <input
              type="text"
              value={updateData.evidenceRefs}
              onChange={(e) => setUpdateData({ ...updateData, evidenceRefs: e.target.value })}
              placeholder="e.g., file_503, file_504"
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              {isSubmitting ? "Submitting..." : "Submit Update"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowUpdateModal(false);
                setSelectedWorkOrder(null);
              }}
              style={{
                flex: 1,
                padding: "0.5rem",
                backgroundColor: "hsl(var(--muted))",
                color: "hsl(var(--foreground))",
                border: "none",
                borderRadius: "0.375rem",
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
