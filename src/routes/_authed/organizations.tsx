import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Loader, AlertCircle, Trash2, Edit2 } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { authFetch } from "@/lib/auth";
import { requireRole } from "@/lib/authGuards";

export const Route = createFileRoute("/_authed/organizations")({
  // GET /organisations/:id/members needs members:list, which only organisation admins have.
  beforeLoad: requireRole("ADMIN"),
  head: () => ({
    meta: [
      { title: "Organization — TradeOps" },
      { name: "description", content: "Manage organization and members" },
    ],
  }),
  component: Organizations,
});

interface Member {
  memberId: string;
  name: string;
  email: string;
  role: "ORG_ADMIN" | "PROJECT_MANAGER" | "SITE_MANAGER" | "WORKER" | "VIEWER";
  status: "ACTIVE" | "PENDING" | "INACTIVE";
}

interface ListResponse {
  items: Member[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function Organizations() {
  const { getHeadersForGet, getHeaders, authInfo } = useApiHeaders();

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const [inviteData, setInviteData] = useState({
    email: "",
    role: "WORKER",
  });

  const [editData, setEditData] = useState({
    role: "WORKER",
    status: "ACTIVE",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch members using organisationId from authInfo
  useEffect(() => {
    const fetchMembers = async () => {
      if (!authInfo) return;

      setLoading(true);
      setError(null);
      try {
        const url = new URL(
          `http://localhost/api/v1/organisations/${authInfo.organisationId}/members`,
        );
        url.searchParams.append("page", page.toString());
        url.searchParams.append("pageSize", pageSize.toString());
        if (statusFilter) url.searchParams.append("status", statusFilter);

        const response = await authFetch(url.toString(), {
          headers: {
            ...getHeadersForGet(),
          },
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data: ListResponse = await response.json();
        setMembers(data.items);
        setTotalPages(data.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch members");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) fetchMembers();
  }, [page, pageSize, statusFilter, authInfo]);

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authInfo) return;
    setIsSubmitting(true);

    try {
      const response = await authFetch(
        `http://localhost/api/v1/organisations/${authInfo.organisationId}/members`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(inviteData),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to invite member");
      }

      setShowInviteModal(false);
      setInviteData({ email: "", role: "WORKER" });
      // Refresh list
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to invite member");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !authInfo) return;

    setIsSubmitting(true);

    try {
      const response = await authFetch(
        `http://localhost/api/v1/organisations/${authInfo.organisationId}/members/${selectedMember.memberId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...getHeaders(),
          },
          body: JSON.stringify(editData),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update member");
      }

      // Update member in list
      setMembers(
        members.map((m) =>
          m.memberId === selectedMember.memberId
            ? {
                ...m,
                role: editData.role as Member["role"],
                status: editData.status as Member["status"],
              }
            : m,
        ),
      );
      setShowEditModal(false);
      setSelectedMember(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update member");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    setSelectedMemberId(memberId);
    setShowDeleteModal(true);
  };

  const confirmDeleteMember = async () => {
    if (!selectedMemberId || !authInfo) return;

    setIsSubmitting(true);
    try {
      const response = await authFetch(
        `http://localhost/api/v1/organisations/${authInfo.organisationId}/members/${selectedMemberId}`,
        {
          method: "DELETE",
          headers: {
            ...getHeaders(),
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to delete member");
      }

      setMembers(members.filter((m) => m.memberId !== selectedMemberId));
      setShowDeleteModal(false);
      setSelectedMemberId(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete member");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status: Member["status"]) => {
    switch (status) {
      case "ACTIVE":
        return "success";
      case "PENDING":
        return "warning";
      case "INACTIVE":
        return "danger";
      default:
        return "muted";
    }
  };

  const getRoleColor = (role: Member["role"]) => {
    switch (role) {
      case "ORG_ADMIN":
        return "danger";
      case "PROJECT_MANAGER":
        return "info";
      case "SITE_MANAGER":
        return "warning";
      case "WORKER":
        return "success";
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
      <PageHeader section="Admin" title="Organization Members" />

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
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>Members</h1>
          <button
            onClick={() => setShowInviteModal(true)}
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
            Invite Member
          </button>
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
              <Stat label="Total Members" value={members.length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Active" value={members.filter((m) => m.status === "ACTIVE").length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat label="Pending" value={members.filter((m) => m.status === "PENDING").length} />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat label="Admins" value={members.filter((m) => m.role === "ORG_ADMIN").length} />
            </div>
          </div>
        </Panel>

        {/* Filters */}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {["", "ACTIVE", "PENDING", "INACTIVE"].map((status) => (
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

        {/* Members List */}
        {!loading && members.length === 0 && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            No members found
          </div>
        )}

        {!loading &&
          members.map((member) => (
            <Panel key={member.memberId}>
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
                      {member.name}
                    </h3>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        fontSize: "0.875rem",
                        margin: 0,
                      }}
                    >
                      {member.email}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Pill tone={getStatusColor(member.status)}>{member.status}</Pill>
                    <Pill tone={getRoleColor(member.role)}>{member.role.replace(/_/g, " ")}</Pill>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    onClick={() => {
                      setSelectedMember(member);
                      setEditData({ role: member.role, status: member.status });
                      setShowEditModal(true);
                    }}
                    style={{
                      flex: 1,
                      padding: "0.5rem",
                      backgroundColor: "hsl(var(--primary))",
                      color: "hsl(var(--primary-foreground))",
                      border: "none",
                      borderRadius: "0.375rem",
                      cursor: "pointer",
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.5rem",
                    }}
                  >
                    <Edit2 style={{ width: "0.875rem", height: "0.875rem" }} />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteMember(member.memberId)}
                    style={{
                      padding: "0.5rem 1rem",
                      backgroundColor: "hsl(var(--danger) / 0.1)",
                      color: "hsl(var(--danger))",
                      border: "none",
                      borderRadius: "0.375rem",
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 style={{ width: "1rem", height: "1rem" }} />
                  </button>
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

      {/* Invite Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title="Invite Member"
      >
        <form
          onSubmit={handleInviteMember}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={inviteData.email}
              onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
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
              Role
            </label>
            <select
              value={inviteData.role}
              onChange={(e) => setInviteData({ ...inviteData, role: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            >
              <option value="WORKER">Worker</option>
              <option value="SITE_MANAGER">Site Manager</option>
              <option value="PROJECT_MANAGER">Project Manager</option>
              <option value="ORG_ADMIN">Admin</option>
              <option value="VIEWER">Viewer</option>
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
              {isSubmitting ? "Inviting..." : "Send Invite"}
            </button>
            <button
              type="button"
              onClick={() => setShowInviteModal(false)}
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

      {/* Edit Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Member">
        <form
          onSubmit={handleUpdateMember}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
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
              <option value="WORKER">Worker</option>
              <option value="SITE_MANAGER">Site Manager</option>
              <option value="PROJECT_MANAGER">Project Manager</option>
              <option value="ORG_ADMIN">Admin</option>
              <option value="VIEWER">Viewer</option>
            </select>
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
              <option value="ACTIVE">Active</option>
              <option value="PENDING">Pending</option>
              <option value="INACTIVE">Inactive</option>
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
              {isSubmitting ? "Updating..." : "Update"}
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
          setSelectedMemberId(null);
        }}
        title="Remove Member"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          <p style={{ margin: 0, color: "hsl(var(--foreground))" }}>
            Are you sure you want to remove this member from the organization? This action cannot be
            undone.
          </p>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              onClick={confirmDeleteMember}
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
              {isSubmitting ? "Removing..." : "Remove"}
            </button>
            <button
              onClick={() => {
                setShowDeleteModal(false);
                setSelectedMemberId(null);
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
