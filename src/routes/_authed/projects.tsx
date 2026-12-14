import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Loader, AlertCircle, Trash2, Edit2 } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Panel, Pill, Stat } from "@/components/app/ui";
import { Modal } from "@/components/app/Modal";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { authFetch } from "@/lib/auth";
import { Banner, Button, Field, Input, TextArea } from "@/components/app/kit";
import { useAction } from "@/components/app/kitHooks";
import {
  PROJECT_ACTIONS,
  blockedReason,
  canApply,
  deleteProject,
  updateProject,
  type ProjectAction,
  type ProjectStatus,
  type UpdatedProject,
} from "@/lib/projects";
import { DeleteDialog } from "@/components/app/workOrderActions";
import { deleteSummaryText } from "@/lib/workOrders";

export const Route = createFileRoute("/_authed/projects")({
  head: () => ({
    meta: [
      { title: "Projects — TradeOps" },
      { name: "description", content: "Manage construction projects" },
    ],
  }),
  component: Projects,
});

interface Project {
  projectId: string;
  siteId: string;
  name: string;
  description: string;
  startDate: string;
  targetDate: string;
  status: ProjectStatus;
}

interface ListResponse {
  items: Project[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

function Projects() {
  const { getHeadersForGet, getHeaders, authInfo } = useApiHeaders();
  const isAdmin = authInfo?.userRole === "ADMIN";

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [showModal, setShowModal] = useState(false);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [editing, setEditing] = useState<Project | null>(null);
  const [statusChange, setStatusChange] = useState<{
    project: Project;
    action: ProjectAction;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** Merge the PATCH response into the list (it has every field the cards show). */
  const applyUpdate = (updated: UpdatedProject) =>
    setProjects((ps) =>
      ps.map((p) => (p.projectId === updated.projectId ? { ...p, ...updated } : p)),
    );

  const [formData, setFormData] = useState({
    siteId: "",
    name: "",
    description: "",
    startDate: "",
    targetDate: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // There is no /sites endpoint, so known sites come from the sites existing projects use.
  const [knownSites, setKnownSites] = useState<string[]>([]);

  useEffect(() => {
    if (!authInfo || !showModal) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await authFetch("http://localhost/api/v1/projects?page=1&pageSize=100", {
          headers: getHeadersForGet(),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data: ListResponse = await response.json();
        const sites = [...new Set(data.items.map((p) => p.siteId).filter(Boolean))].sort();
        setKnownSites(sites);
      } catch {
        // Suggestions are optional; the field still accepts a typed site id.
      }
    })();
    return () => controller.abort();
  }, [authInfo, showModal]);

  // Fetch projects
  useEffect(() => {
    const fetchProjects = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL("http://localhost/api/v1/projects");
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
        setProjects(data.items);
        setTotalPages(data.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch projects");
      } finally {
        setLoading(false);
      }
    };

    if (authInfo) fetchProjects();
  }, [page, pageSize, statusFilter, authInfo]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await authFetch("http://localhost/api/v1/projects", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error("Failed to create project");
      }

      const newProject: Project = await response.json();
      setProjects([newProject, ...projects]);
      setShowModal(false);
      setFormData({
        siteId: "",
        name: "",
        description: "",
        startDate: "",
        targetDate: "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status: Project["status"]) => {
    switch (status) {
      case "IN_PROGRESS":
        return "info";
      case "COMPLETED":
        return "success";
      case "PAUSED":
      case "ON_HOLD":
        return "warning";
      case "CANCELLED":
        return "danger";
      default:
        return "muted";
    }
  };

  if (!authInfo) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "red" }}>
        Not authenticated. Please sign in.
      </div>
    );
  }

  return (
    <>
      <PageHeader section="Construction" title="Projects" />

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
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>All Projects</h1>
          {isAdmin && (
            <button
              onClick={() => setShowModal(true)}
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
              New Project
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
              <Stat label="Total Projects" value={projects.length} />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="In Progress"
                value={projects.filter((p) => p.status === "IN_PROGRESS").length}
              />
            </div>
            <div style={{ padding: "1rem", borderRight: "1px solid hsl(var(--border))" }}>
              <Stat
                label="Completed"
                value={projects.filter((p) => p.status === "COMPLETED").length}
              />
            </div>
            <div style={{ padding: "1rem" }}>
              <Stat
                label="Paused"
                value={
                  projects.filter((p) => p.status === "PAUSED" || p.status === "ON_HOLD").length
                }
              />
            </div>
          </div>
        </Panel>

        {/* Filter */}
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {["", "PLANNED", "IN_PROGRESS", "PAUSED", "COMPLETED", "CANCELLED"].map((status) => (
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

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}

        {/* Loading */}
        {loading && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            <Loader style={{ display: "inline", animation: "spin 1s linear infinite" }} />
            {" Loading..."}
          </div>
        )}

        {/* Projects List */}
        {!loading && projects.length === 0 && (
          <div
            style={{ textAlign: "center", padding: "2rem", color: "hsl(var(--muted-foreground))" }}
          >
            No projects found
          </div>
        )}

        {!loading &&
          projects.map((project) => (
            <Panel key={project.projectId}>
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
                      {project.name}
                    </h3>
                    <p
                      style={{
                        color: "hsl(var(--muted-foreground))",
                        fontSize: "0.875rem",
                        margin: 0,
                      }}
                    >
                      {project.projectId}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    <Pill tone={getStatusColor(project.status)}>
                      {project.status.replace(/_/g, " ")}
                    </Pill>
                    {isAdmin && (
                      <button
                        onClick={() => setEditing(project)}
                        aria-label={`Edit ${project.name}`}
                        title="Edit project"
                        style={{
                          padding: "0.375rem",
                          backgroundColor: "hsl(var(--muted))",
                          color: "hsl(var(--foreground))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "0.375rem",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "2rem",
                          height: "2rem",
                        }}
                      >
                        <Edit2 style={{ width: "1rem", height: "1rem" }} />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => setDeleting(project)}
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
                        title="Delete project"
                      >
                        <Trash2 style={{ width: "1rem", height: "1rem" }} />
                      </button>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: "0.875rem", color: "hsl(var(--foreground))", margin: 0 }}>
                  {project.description}
                </p>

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
                      Start
                    </p>
                    <p style={{ fontWeight: 600, margin: 0 }}>
                      {new Date(project.startDate).toLocaleDateString()}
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
                      Target
                    </p>
                    <p style={{ fontWeight: 600, margin: 0 }}>
                      {new Date(project.targetDate).toLocaleDateString()}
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
                      Site
                    </p>
                    <p
                      style={{
                        fontWeight: 600,
                        margin: 0,
                        fontFamily: "monospace",
                        fontSize: "0.75rem",
                      }}
                    >
                      {project.siteId}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {PROJECT_ACTIONS.map((action) => {
                      const allowed = canApply(action, project.status);
                      return (
                        <Button
                          key={action.key}
                          size="sm"
                          variant={
                            !allowed
                              ? "secondary"
                              : action.key === "complete"
                                ? "success"
                                : action.key === "cancel"
                                  ? "danger"
                                  : "primary"
                          }
                          disabled={!allowed}
                          title={blockedReason(action, project.status)}
                          onClick={() => setStatusChange({ project, action })}
                        >
                          {action.label}
                        </Button>
                      );
                    })}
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

      {deleting && (
        <DeleteDialog
          title="Delete project"
          description={`Delete “${deleting.name}”? Its work orders are deleted too, and their open assignments are cancelled first. This can't be undone.`}
          remove={() => deleteProject(deleting.projectId)}
          onClose={() => setDeleting(null)}
          onDeleted={(summary) => {
            setProjects((ps) => ps.filter((p) => p.projectId !== deleting.projectId));
            setDeleting(null);
            setNotice(`Project deleted. ${deleteSummaryText(summary)}.`);
          }}
        />
      )}

      {editing && (
        <EditProjectModal
          project={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            applyUpdate(updated);
            setEditing(null);
            setNotice(`Saved changes to “${updated.name}”.`);
          }}
        />
      )}

      {statusChange && (
        <StatusChangeModal
          project={statusChange.project}
          action={statusChange.action}
          onClose={() => setStatusChange(null)}
          onDone={(updated) => {
            applyUpdate(updated);
            setStatusChange(null);
            setNotice(
              `“${updated.name}” is now ${updated.status.replace(/_/g, " ").toLowerCase()}.`,
            );
          }}
        />
      )}

      {/* Create Project Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Create New Project">
        <form
          onSubmit={handleCreateProject}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Site ID
            </label>
            <input
              type="text"
              required
              list="known-sites"
              placeholder={
                knownSites.length ? "Pick an existing site or type a new one" : "e.g. site_3001"
              }
              value={formData.siteId}
              onChange={(e) => setFormData({ ...formData, siteId: e.target.value })}
              style={{
                width: "100%",
                padding: "0.5rem",
                border: "1px solid hsl(var(--border))",
                borderRadius: "0.375rem",
                boxSizing: "border-box",
              }}
            />
            <datalist id="known-sites">
              {knownSites.map((site) => (
                <option key={site} value={site} />
              ))}
            </datalist>
          </div>
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Project Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
          <div>
            <label style={{ display: "block", fontWeight: 500, marginBottom: "0.25rem" }}>
              Start Date
            </label>
            <input
              type="date"
              required
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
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
              Target Date
            </label>
            <input
              type="date"
              required
              value={formData.targetDate}
              onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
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
              {isSubmitting ? "Creating..." : "Create Project"}
            </button>
            <button
              type="button"
              onClick={() => setShowModal(false)}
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

/* ------------------------------------------------------------------------------------------ */

const dateOnly = (value: string) => (value ? value.slice(0, 10) : "");

function EditProjectModal({
  project,
  onClose,
  onSaved,
}: {
  project: Project;
  onClose: () => void;
  onSaved: (updated: UpdatedProject) => void;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [targetDate, setTargetDate] = useState(dateOnly(project.targetDate));
  const [formError, setFormError] = useState<string | null>(null);
  const action = useAction(updateProject);
  const startDate = dateOnly(project.startDate);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) return setFormError("Name is required.");
    if (!targetDate) return setFormError("Target date is required.");
    if (startDate && targetDate < startDate) {
      return setFormError("Target date can't be before the start date.");
    }
    // Only send what changed; the backend skips empty values anyway.
    const update: Record<string, string> = {};
    if (name.trim() !== project.name) update["name"] = name.trim();
    if (description.trim() && description.trim() !== (project.description ?? "")) {
      update["description"] = description.trim();
    }
    if (targetDate !== dateOnly(project.targetDate)) update["targetDate"] = targetDate;
    if (Object.keys(update).length === 0) return onClose();
    const updated = await action.run(project.projectId, update);
    if (updated) onSaved(updated);
  };

  const clearingDescription = !description.trim() && Boolean(project.description);

  return (
    <Modal isOpen onClose={onClose} title={`Edit ${project.name}`}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <Field label="Project name" htmlFor="edit-name" required>
          <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field
          label="Description"
          htmlFor="edit-description"
          hint={
            clearingDescription
              ? "The server can't clear a description, so the current one will be kept."
              : undefined
          }
        >
          <TextArea
            id="edit-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field
          label="Target date"
          htmlFor="edit-target"
          required
          hint={`Starts ${startDate || "—"}. Start date and site can't be changed.`}
        >
          <Input
            id="edit-target"
            type="date"
            min={startDate || undefined}
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            required
          />
        </Field>
        {(formError ?? action.error) && <Banner>{formError ?? action.error}</Banner>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={action.busy}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const ACTION_COPY: Record<ProjectAction["key"], { title: string; body: string; confirm: string }> =
  {
    start: {
      title: "Start project",
      body: "Mark this project as in progress.",
      confirm: "Start project",
    },
    resume: {
      title: "Resume project",
      body: "Move this project back to in progress.",
      confirm: "Resume project",
    },
    pause: {
      title: "Pause project",
      body: "Put this project on hold. You can resume it later.",
      confirm: "Pause project",
    },
    complete: {
      title: "Complete project",
      body: "Completed projects are closed: their status can't change again and new work orders can't be added to them. Open work orders and assignments are not closed automatically.",
      confirm: "Complete project",
    },
    cancel: {
      title: "Cancel project",
      body: "Cancelled projects are closed: their status can't change again and new work orders can't be added to them. Open work orders and assignments are not cancelled automatically.",
      confirm: "Cancel project",
    },
  };

function StatusChangeModal({
  project,
  action,
  onClose,
  onDone,
}: {
  project: Project;
  action: ProjectAction;
  onClose: () => void;
  onDone: (updated: UpdatedProject) => void;
}) {
  const copy = ACTION_COPY[action.key];
  const run = useAction(() => updateProject(project.projectId, { status: action.to }));
  const danger = action.key === "cancel";
  return (
    <Modal isOpen onClose={onClose} title={copy.title}>
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>
          <strong>{project.name}</strong>: {copy.body}
        </p>
        {run.error && <Banner>{run.error}</Banner>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Go back</Button>
          <Button
            variant={danger ? "danger" : action.key === "complete" ? "success" : "primary"}
            busy={run.busy}
            onClick={async () => {
              // Re-check in case the card was stale.
              if (!canApply(action, project.status)) return onClose();
              const updated = await run.run();
              if (updated) onDone(updated);
            }}
          >
            {copy.confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
