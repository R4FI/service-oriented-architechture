import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Loader, AlertCircle, Trash2, Edit2 } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { authFetch } from "@/lib/auth";
import { requireRole } from "@/lib/authGuards";

export const Route = createFileRoute("/_authed/workers")({
  beforeLoad: requireRole("ADMIN"),
  head: () => ({
    meta: [{ title: "Workers — TradeOps" }, { name: "description", content: "Manage workers" }],
  }),
  component: Workers,
});

interface Worker {
  workerId: string;
  name: string;
  email: string;
  phone: string;
  skills: string[];
  status: "ACTIVE" | "INACTIVE" | "ON_LEAVE";
  role: "ADMIN" | "WORKER";
  createdAt?: string;
  updatedAt?: string;
}

interface AvailableWorker {
  workerId: string;
  name: string;
  skills: string[];
  availableFrom: string;
  availableUntil: string;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "ON_LEAVE";
}

interface ListResponse {
  items: Worker[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface AvailabilityListResponse {
  items: AvailableWorker[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

const inputStyle = {
  width: "100%",
  padding: "0.5rem",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.375rem",
  boxSizing: "border-box",
} as const;

function Workers() {
  const { getHeadersForGet, getHeaders, authInfo } = useApiHeaders();
  const isAdmin = authInfo?.userRole === "ADMIN";

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);

  const emptyForm = { firstName: "", lastName: "", email: "", phone: "", skills: "" };
  const [formData, setFormData] = useState(emptyForm);
  const [createError, setCreateError] = useState<string | null>(null);
  // The backend returns the generated password once; it is only kept in memory until the
  // admin closes the dialog.
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    password: string;
    emailed: boolean;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editData, setEditData] = useState({
    name: "",
    phone: "",
    skills: "",
    status: "ACTIVE",
    role: "WORKER",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch workers
  useEffect(() => {
    const fetchWorkers = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL("http://localhost/api/v1/workers");
        url.searchParams.append("page", page.toString());
        url.searchParams.append("pageSize", pageSize.toString());
        if (statusFilter) url.searchParams.append("status", statusFilter);

        const response = await authFetch(url.toString(), {
          headers: getHeadersForGet(),
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: ListResponse = await response.json();
        setWorkers(data.items);
        setTotalPages(data.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch workers");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) fetchWorkers();
  }, [page, pageSize, statusFilter, authInfo, reloadKey]);

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setCreatedCredentials(null);
    setCreateError(null);
    setFormData(emptyForm);
  };

  /**
   * Workers can no longer self-register. POST /workers/with-user creates the login account
   * (user-service) AND the worker profile (procurement service) and links them by userId.
   * Calling /auth/admin/create-worker alone only creates the login, so the worker never shows
   * up in GET /workers and gets "No worker profile is linked to your account" after sign-in.
   * The worker must still verify an OTP and change the temporary password on first login.
   */
  const handleCreateWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authInfo) return;
    setIsSubmitting(true);
    setCreateError(null);

    try {
      const body: Record<string, unknown> = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        skills: formData.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (formData.phone.trim()) body["phone"] = formData.phone.trim();

      const response = await authFetch("http://localhost/api/v1/workers/with-user", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message = Array.isArray(data.message) ? data.message.join("\n") : data.message;
        throw new Error(
          data.errorCode === "EMAIL_ALREADY_REGISTERED" || /already exists/i.test(message ?? "")
            ? "An account with this email already exists."
            : message || `Failed to create worker (${response.status})`,
        );
      }

      setCreatedCredentials({
        email: data.userAccount?.email ?? data.worker?.email ?? formData.email,
        password: data.userAccount?.temporaryPassword ?? "",
        emailed: Boolean(data.userAccount?.credentialsEmailSent),
      });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create worker");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorker) return;

    setIsSubmitting(true);

    try {
      const payload = {
        name: editData.name,
        phone: editData.phone,
        skills: editData.skills.split(",").map((s) => s.trim()),
        status: editData.status,
        role: editData.role,
      };

      const response = await authFetch(
        `http://localhost/api/v1/workers/${selectedWorker.workerId}`,
        {
          method: "PATCH",
          headers: getHeaders(),
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update worker");
      }

      const updatedWorker: Worker = await response.json();
      setWorkers(workers.map((w) => (w.workerId === selectedWorker.workerId ? updatedWorker : w)));
      setShowEditModal(false);
      setSelectedWorker(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update worker");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWorker = async (workerId: string) => {
    setSelectedWorkerId(workerId);
    setShowDeleteModal(true);
  };

  const confirmDeleteWorker = async () => {
    if (!selectedWorkerId) return;

    setIsSubmitting(true);
    try {
      const response = await authFetch(`http://localhost/api/v1/workers/${selectedWorkerId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error("Failed to delete worker");
      }

      setWorkers(workers.filter((w) => w.workerId !== selectedWorkerId));
      setShowDeleteModal(false);
      setSelectedWorkerId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete worker");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status: Worker["status"]) => {
    switch (status) {
      case "ACTIVE":
        return "success";
      case "INACTIVE":
        return "danger";
      case "ON_LEAVE":
        return "warning";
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
      <PageHeader section="Team" title="Workers" />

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
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>All Workers</h1>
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
              Add Worker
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
              <Stat label="Total Workers" value={workers.length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Active" value={workers.filter((w) => w.status === "ACTIVE").length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="On Leave"
                value={workers.filter((w) => w.status === "ON_LEAVE").length}
              />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat
                label="Inactive"
                value={workers.filter((w) => w.status === "INACTIVE").length}
              />
            </div>
          </div>
        </Panel>

        {/* Filter */}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {["", "ACTIVE", "INACTIVE", "ON_LEAVE"].map((status) => (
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
              {status || "All"}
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

        {/* Workers List */}
        {!loading && workers.length === 0 && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            No workers found
          </div>
        )}

        {!loading &&
          workers.map((worker) => (
            <Panel key={worker.workerId}>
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
                      {worker.name}
                    </h3>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        fontSize: "0.875rem",
                        margin: 0,
                      }}
                    >
                      {worker.workerId}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <Pill tone={getStatusColor(worker.status)}>{worker.status}</Pill>
                    <Pill tone={worker.role === "ADMIN" ? "danger" : "muted"}>{worker.role}</Pill>
                    {isAdmin && (
                      <>
                        <button
                          onClick={() => {
                            setSelectedWorker(worker);
                            setEditData({
                              name: worker.name,
                              phone: worker.phone,
                              skills: worker.skills.join(", "),
                              status: worker.status,
                              role: worker.role,
                            });
                            setShowEditModal(true);
                          }}
                          style={{
                            padding: "0.375rem",
                            backgroundColor: "hsl(var(--info) / 0.1)",
                            color: "hsl(var(--info))",
                            border: "1px solid hsl(var(--info))",
                            borderRadius: "0.375rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "2rem",
                            height: "2rem",
                          }}
                          title="Edit worker"
                        >
                          <Edit2 style={{ width: "1rem", height: "1rem" }} />
                        </button>
                        <button
                          onClick={() => handleDeleteWorker(worker.workerId)}
                          style={{
                            padding: "0.375rem",
                            backgroundColor: "hsl(var(--danger) / 0.1)",
                            color: "hsl(var(--danger))",
                            border: "1px solid hsl(var(--danger))",
                            borderRadius: "0.375rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "2rem",
                            height: "2rem",
                          }}
                          title="Delete worker"
                        >
                          <Trash2 style={{ width: "1rem", height: "1rem" }} />
                        </button>
                      </>
                    )}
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
                      Email
                    </p>
                    <p style={{ fontWeight: 600, margin: 0, fontSize: "0.875rem" }}>
                      {worker.email}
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
                      Phone
                    </p>
                    <p style={{ fontWeight: 600, margin: 0, fontSize: "0.875rem" }}>
                      {worker.phone}
                    </p>
                  </div>
                </div>

                <div>
                  <p
                    style={{
                      color: "hsl(var(--muted-foreground))",
                      margin: 0,
                      fontSize: "0.75rem",
                      fontWeight: 500,
                    }}
                  >
                    Skills
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                      marginTop: "0.5rem",
                    }}
                  >
                    {worker.skills.map((skill) => (
                      <Pill key={skill} tone="muted">
                        {skill}
                      </Pill>
                    ))}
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

      {/* Create Worker Modal */}
      <Modal isOpen={showCreateModal} onClose={closeCreateModal} title="Add New Worker">
        {createdCredentials ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <p style={{ margin: 0, fontSize: "0.875rem" }}>
              Worker account and profile created for <strong>{createdCredentials.email}</strong>.{" "}
              {createdCredentials.emailed
                ? "The login details were also emailed to the worker. "
                : "The login email could not be sent, so share this temporary password securely. "}
              <strong>It will not be shown again.</strong> They will verify an emailed code and set
              a new password on first sign-in.
            </p>
            {createdCredentials.password && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.75rem",
                  borderRadius: "0.375rem",
                  backgroundColor: "hsl(var(--muted))",
                  fontFamily: "monospace",
                  fontSize: "1rem",
                }}
              >
                <span style={{ flex: 1, userSelect: "all" }}>{createdCredentials.password}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(createdCredentials.password)}
                  style={{
                    padding: "0.25rem 0.5rem",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "0.375rem",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  Copy
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={closeCreateModal}
              style={{
                padding: "0.5rem",
                backgroundColor: "hsl(var(--primary))",
                color: "hsl(var(--primary-foreground))",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
              }}
            >
              Done
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleCreateWorker}
            style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            <div>
              <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
                First name
              </label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
                Last name
              </label>
              <input
                type="text"
                required
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
                Email
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
                Phone <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span>
              </label>
              <input
                type="tel"
                maxLength={30}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
                Skills <span style={{ fontWeight: 400, opacity: 0.7 }}>(comma separated)</span>
              </label>
              <input
                type="text"
                placeholder="ELECTRICAL_INSTALLATION, SITE_SAFETY"
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                style={inputStyle}
              />
            </div>
            {createError && (
              <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--danger))" }}>
                {createError}
              </p>
            )}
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
                {isSubmitting ? "Creating..." : "Create account"}
              </button>
              <button
                type="button"
                onClick={closeCreateModal}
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
        )}
      </Modal>

      {/* Edit Worker Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Worker">
        <form
          onSubmit={handleEditWorker}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Name
            </label>
            <input
              type="text"
              required
              value={editData.name}
              onChange={(e) => setEditData({ ...editData, name: e.target.value })}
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
              Phone
            </label>
            <input
              type="tel"
              required
              value={editData.phone}
              onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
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
              Skills (comma-separated)
            </label>
            <input
              type="text"
              required
              value={editData.skills}
              onChange={(e) => setEditData({ ...editData, skills: e.target.value })}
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
              Status
            </label>
            <select
              value={editData.status}
              onChange={(e) => setEditData({ ...editData, status: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option>ACTIVE</option>
              <option>INACTIVE</option>
              <option>ON_LEAVE</option>
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Role
            </label>
            <select
              value={editData.role}
              onChange={(e) => setEditData({ ...editData, role: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option>WORKER</option>
              <option>ADMIN</option>
            </select>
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
              {isSubmitting ? "Updating..." : "Update Worker"}
            </button>
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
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
          setSelectedWorkerId(null);
        }}
        title="Delete Worker"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <p style={{ margin: 0, color: "hsl(var(--foreground))" }}>
            Are you sure you want to delete this worker? This action cannot be undone.
          </p>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={confirmDeleteWorker}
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
                setSelectedWorkerId(null);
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
    </>
  );
}
