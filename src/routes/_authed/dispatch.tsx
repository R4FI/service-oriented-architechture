import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Pill, Segmented, type Tone } from "@/components/app/ui";
import {
  Banner,
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  PageBody,
  Pager,
  SectionHeader,
  Select,
  Table,
  Td,
  Th,
} from "@/components/app/kit";
import { useAction, useApiQuery } from "@/components/app/kitHooks";
import { requireRole } from "@/lib/authGuards";
import { formatDate, humanize, toDateTimeLocal } from "@/lib/format";
import {
  MAX_DURATION_MINUTES,
  dispatchTask,
  isTaskAssignable,
  isTaskClosed,
  listTasks,
  listWorkersForPicker,
  notAssignableReason,
  matchesSkills,
  sortWorkersForTask,
  type PickerWorker,
  type Task,
} from "@/lib/tasks";
import { dispatchErrorMessage, outcomeText } from "@/lib/workOrders";

export const Route = createFileRoute("/_authed/dispatch")({
  beforeLoad: requireRole("ADMIN"),
  component: Dispatch,
});

const FILTERS = [
  { label: "Open", status: "OPEN" },
  { label: "In progress", status: "IN_PROGRESS" },
  { label: "Needs review", status: "AWAITING_REVIEW" },
  { label: "All", status: undefined },
] as const;
type FilterLabel = (typeof FILTERS)[number]["label"];

const PAGE_SIZE = 20;

function priorityTone(priority: string): Tone {
  switch (priority.toUpperCase()) {
    case "HIGH":
    case "URGENT":
    case "CRITICAL":
      return "danger";
    case "MEDIUM":
      return "warning";
    default:
      return "muted";
  }
}

function statusTone(status: string): Tone {
  switch (status.toUpperCase()) {
    case "OPEN":
      return "info";
    case "ASSIGNED":
      return "brand";
    case "IN_PROGRESS":
      return "warning";
    case "AWAITING_REVIEW":
      return "brand";
    case "COMPLETED":
      return "success";
    default:
      return "muted";
  }
}

function isOverdue(task: Task): boolean {
  if (!task.dueAt || isTaskClosed(task.status)) return false;
  const due = new Date(task.dueAt).getTime();
  return Number.isFinite(due) && due < Date.now();
}

function nextWholeHour(): Date {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  return h ? `${h}h` : `${m}m`;
}

function Dispatch() {
  const [filter, setFilter] = useState<FilterLabel>("Open");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<Task | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const status = FILTERS.find((f) => f.label === filter)?.status;
  const tasks = useApiQuery(
    (signal) => listTasks({ status, page, pageSize: PAGE_SIZE }, signal),
    [status, page],
  );

  const items = tasks.data?.items ?? [];
  const workers = useApiQuery((signal) => listWorkersForPicker(signal), []);
  const workerName = (id: string) => workers.data?.find((w) => w.workerId === id)?.name ?? id;

  return (
    <>
      <PageHeader section="Operations" title="Dispatch" />
      <PageBody>
        <SectionHeader title="Dispatch board" description="Send technicians to open work orders" />

        {success && (
          <Banner tone="success" onDismiss={() => setSuccess(null)}>
            {success}
          </Banner>
        )}

        <div>
          <Segmented
            options={FILTERS.map((f) => f.label)}
            value={filter}
            onChange={(v) => {
              setFilter(v as FilterLabel);
              setPage(1);
            }}
          />
        </div>

        {tasks.error && <Banner>{tasks.error}</Banner>}

        <Panel>
          {tasks.loading && !tasks.data ? (
            <LoadingState label="Loading work orders…" />
          ) : items.length === 0 ? (
            <EmptyState title="No work orders here">
              {filter === "Open"
                ? "Every open work order has been dispatched."
                : "Try a different filter."}
            </EmptyState>
          ) : (
            <Table minWidth={820}>
              <thead>
                <tr>
                  <Th>Work order</Th>
                  <Th>Priority</Th>
                  <Th>Status</Th>
                  <Th>Due</Th>
                  <Th>Required skills</Th>
                  <Th align="right"> </Th>
                </tr>
              </thead>
              <tbody style={{ opacity: tasks.loading ? 0.6 : 1 }}>
                {items.map((task) => {
                  const overdue = isOverdue(task);
                  return (
                    <tr key={task.workOrderId}>
                      <Td>
                        <div style={{ fontWeight: 500 }}>{task.title}</div>
                        <div
                          style={{
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                            fontSize: "0.75rem",
                            color: "hsl(var(--muted-foreground))",
                            marginTop: "0.125rem",
                          }}
                        >
                          {task.workOrderId}
                        </div>
                        {task.status === "OPEN" && task.lastAssignmentOutcome && (
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "hsl(var(--warning))",
                              marginTop: "0.125rem",
                            }}
                          >
                            {outcomeText(task.lastAssignmentOutcome, workerName)}
                          </div>
                        )}
                        {task.dispatchedWorkerId && !isTaskClosed(task.status) && (
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "hsl(var(--muted-foreground))",
                              marginTop: "0.125rem",
                            }}
                          >
                            Assigned to {workerName(task.dispatchedWorkerId)}
                          </div>
                        )}
                      </Td>
                      <Td>
                        <Pill tone={priorityTone(task.priority)}>{humanize(task.priority)}</Pill>
                      </Td>
                      <Td>
                        <Pill tone={statusTone(task.status)}>{humanize(task.status)}</Pill>
                      </Td>
                      <Td style={overdue ? { color: "hsl(var(--danger))", fontWeight: 500 } : {}}>
                        {formatDate(task.dueAt)}
                        {overdue && <div style={{ fontSize: "0.75rem" }}>Overdue</div>}
                      </Td>
                      <Td>
                        {task.requiredSkills.length ? (
                          <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
                            {task.requiredSkills.map((s) => (
                              <Pill key={s}>{s}</Pill>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: "hsl(var(--muted-foreground))" }}>Any</span>
                        )}
                      </Td>
                      <Td align="right">
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<Send style={{ width: "0.75rem", height: "0.75rem" }} />}
                          disabled={!isTaskAssignable(task.status, task.dispatchedWorkerId)}
                          title={notAssignableReason(task.status, task.dispatchedWorkerId)}
                          onClick={() => {
                            if (!isTaskAssignable(task.status, task.dispatchedWorkerId)) return;
                            setSuccess(null);
                            setTarget(task);
                          }}
                        >
                          {isTaskAssignable(task.status, task.dispatchedWorkerId)
                            ? "Dispatch"
                            : task.dispatchedWorkerId && !isTaskClosed(task.status)
                              ? "Assigned"
                              : humanize(task.status)}
                        </Button>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
          <Pager
            page={tasks.data?.page ?? page}
            pages={tasks.data?.totalPages ?? 1}
            total={tasks.data?.totalItems ?? 0}
            onPage={setPage}
          />
        </Panel>
      </PageBody>

      {target && (
        <DispatchModal
          task={target}
          onClose={() => setTarget(null)}
          onDispatched={(message) => {
            setTarget(null);
            setSuccess(message);
            tasks.reload();
          }}
        />
      )}
    </>
  );
}

const DURATION_CHIPS = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "4h", minutes: 240 },
];

function DispatchModal({
  task,
  onClose,
  onDispatched,
}: {
  task: Task;
  onClose: () => void;
  onDispatched: (message: string) => void;
}) {
  const workers = useApiQuery((signal) => listWorkersForPicker(signal), []);
  const sorted = useMemo(
    () => sortWorkersForTask(workers.data ?? [], task.requiredSkills),
    [workers.data, task.requiredSkills],
  );

  const [pickedTechnicianId, setTechnicianId] = useState("");
  // Until someone picks, use the best match the dropdown is already showing. (Setting this from
  // an effect left a moment where the dropdown showed a worker but the form had none.)
  const technicianId = pickedTechnicianId || sorted[0]?.workerId || "";
  const [dispatchTime, setDispatchTime] = useState(() => toDateTimeLocal(nextWholeHour()));
  const [duration, setDuration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const submit = useAction(async () => {
    const worker = sorted.find((w) => w.workerId === technicianId);
    const result = await dispatchTask(task.workOrderId, {
      technicianId,
      dispatchTime: new Date(dispatchTime).toISOString(),
      estimatedDuration: duration === "" ? undefined : Number(duration),
    }).catch((err: unknown) => {
      throw new Error(dispatchErrorMessage(err, "Dispatch failed."));
    });
    onDispatched(
      `Dispatched to ${worker?.name ?? technicianId} · assignment ${result.assignmentId} pending acceptance`,
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!technicianId) return setFormError("Choose a technician.");
    if (!dispatchTime || Number.isNaN(new Date(dispatchTime).getTime())) {
      return setFormError("Choose a valid dispatch time.");
    }
    if (duration !== "") {
      const n = Number(duration);
      if (!Number.isInteger(n) || n < 1 || n > MAX_DURATION_MINUTES) {
        return setFormError(
          `Estimated duration must be a whole number of minutes between 1 and ${MAX_DURATION_MINUTES}.`,
        );
      }
    }
    void submit.run();
  };

  const workerLabel = (w: PickerWorker) => {
    const skills = w.skills.length ? w.skills.join(", ") : "no skills listed";
    const match = matchesSkills(w, task.requiredSkills) ? " ✓ skills match" : "";
    return `${w.name} — ${skills}${match}`;
  };

  const error = formError ?? submit.error;
  const durationNum = Number(duration);

  return (
    <Modal isOpen onClose={onClose} title="Dispatch technician" width={560}>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
      >
        <div
          style={{
            padding: "0.75rem",
            borderRadius: "0.5rem",
            backgroundColor: "hsl(var(--muted) / 0.5)",
            fontSize: "0.875rem",
          }}
        >
          <div style={{ fontWeight: 600 }}>{task.title}</div>
          <div
            style={{
              marginTop: "0.25rem",
              display: "flex",
              gap: "0.5rem",
              flexWrap: "wrap",
              alignItems: "center",
              color: "hsl(var(--muted-foreground))",
              fontSize: "0.75rem",
            }}
          >
            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
              {task.workOrderId}
            </span>
            <Pill tone={priorityTone(task.priority)}>{humanize(task.priority)}</Pill>
            <span>Due {formatDate(task.dueAt)}</span>
          </div>
        </div>

        <Field
          label="Technician"
          htmlFor="dispatch-technician"
          required
          hint={
            task.requiredSkills.length
              ? `Needs: ${task.requiredSkills.join(", ")}. Matching technicians are listed first.`
              : undefined
          }
        >
          {workers.loading ? (
            <span style={{ fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
              Loading technicians…
            </span>
          ) : workers.error ? (
            <Banner>
              Couldn't load technicians: {workers.error}{" "}
              <Button size="sm" onClick={workers.reload}>
                Retry
              </Button>
            </Banner>
          ) : sorted.length === 0 ? (
            <span style={{ fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
              No active workers found. Add workers first.
            </span>
          ) : (
            <Select
              id="dispatch-technician"
              value={technicianId}
              onChange={(e) => setTechnicianId(e.target.value)}
              style={{ width: "100%" }}
              options={sorted.map((w) => ({ value: w.workerId, label: workerLabel(w) }))}
            />
          )}
        </Field>

        <Field label="Dispatch time" htmlFor="dispatch-time" required>
          <Input
            id="dispatch-time"
            type="datetime-local"
            value={dispatchTime}
            onChange={(e) => setDispatchTime(e.target.value)}
            required
          />
        </Field>

        <Field
          label="Estimated duration (minutes)"
          htmlFor="dispatch-duration"
          hint={
            duration && Number.isInteger(durationNum) && durationNum > 0
              ? `≈ ${formatDuration(durationNum)}`
              : "Optional"
          }
        >
          <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap", alignItems: "center" }}>
            <Input
              id="dispatch-duration"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DURATION_MINUTES}
              step={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 90"
              style={{ width: "8rem" }}
            />
            {DURATION_CHIPS.map((c) => (
              <Button
                key={c.label}
                size="sm"
                variant={duration === String(c.minutes) ? "primary" : "secondary"}
                onClick={() => setDuration(String(c.minutes))}
              >
                {c.label}
              </Button>
            ))}
          </div>
        </Field>

        {error && <Banner>{error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            busy={submit.busy}
            disabled={!technicianId || workers.loading}
          >
            Dispatch
          </Button>
        </div>
      </form>
    </Modal>
  );
}
