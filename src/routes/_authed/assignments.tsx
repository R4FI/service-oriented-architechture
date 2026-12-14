import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  Check,
  CheckCheck,
  MessageSquarePlus,
  PackagePlus,
  Play,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Pill, Segmented, type Tone } from "@/components/app/ui";
import {
  Banner,
  Button,
  EmptyState,
  Field,
  FormRow,
  Input,
  LoadingState,
  PageBody,
  Pager,
  SectionHeader,
  StatCard,
  StatGrid,
  TextArea,
} from "@/components/app/kit";
import { useAction, useApiQuery } from "@/components/app/kitHooks";
import { NewRequestModal } from "@/components/app/requests";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { requireRole } from "@/lib/authGuards";
import { formatDateTime, humanize, toDateTimeLocal } from "@/lib/format";
import {
  acceptAssignment,
  isMissingWorkerProfile,
  listMyAssignments,
  postWorkUpdate,
  startWorkOrder,
  type Assignment,
  type AssignmentStatus,
  type WorkUpdate,
} from "@/lib/workerAssignments";
import { completeWorkOrder, declineWorkOrder, getWorkOrder, isJobGone } from "@/lib/workOrders";

export const Route = createFileRoute("/_authed/assignments")({
  beforeLoad: requireRole("WORKER"),
  head: () => ({
    meta: [
      { title: "My Assignments — Structura" },
      { name: "description", content: "Accept, start and report on your work assignments" },
    ],
  }),
  component: Assignments,
});

const PAGE_SIZE = 10;

const FILTERS: Array<{ label: string; value: AssignmentStatus | "" }> = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING_ACCEPTANCE" },
  { label: "Accepted", value: "ACCEPTED" },
  { label: "In progress", value: "IN_PROGRESS" },
  { label: "Awaiting review", value: "AWAITING_REVIEW" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Declined", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const STATUS_TONE: Record<AssignmentStatus, Tone> = {
  PENDING_ACCEPTANCE: "warning",
  ACCEPTED: "info",
  IN_PROGRESS: "brand",
  AWAITING_REVIEW: "info",
  COMPLETED: "success",
  REJECTED: "danger",
  CANCELLED: "muted",
};

const STEPS: Array<{ status: AssignmentStatus; label: string }> = [
  { status: "PENDING_ACCEPTANCE", label: "Assigned" },
  { status: "ACCEPTED", label: "Accepted" },
  { status: "IN_PROGRESS", label: "In progress" },
  { status: "AWAITING_REVIEW", label: "In review" },
  { status: "COMPLETED", label: "Completed" },
];

type Dialog =
  | { kind: "accept"; assignment: Assignment }
  | { kind: "reject"; assignment: Assignment }
  | { kind: "start"; assignment: Assignment }
  | { kind: "update"; assignment: Assignment }
  | { kind: "materials"; assignment: Assignment }
  | { kind: "complete"; assignment: Assignment }
  | null;

function Assignments() {
  const { authInfo } = useApiHeaders();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<AssignmentStatus | "">("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Updates posted in this visit, shown under their card (there is no GET for updates).
  const [updates, setUpdates] = useState<Record<string, WorkUpdate[]>>({});

  const query = useApiQuery(
    (signal) => listMyAssignments({ page, pageSize: PAGE_SIZE, status }, signal),
    [page, status],
  );
  const items = query.data?.items ?? [];

  const done = (message: string) => {
    setDialog(null);
    setNotice(message);
    query.reload();
  };
  // The admin cancelled the job, or deleted its work order or project, under the worker.
  const gone = () => {
    setDialog(null);
    setNotice(null);
    setGoneNotice(
      "That job is no longer assigned to you: it was cancelled or removed by an admin. Your list has been refreshed.",
    );
    query.reload();
  };
  const [goneNotice, setGoneNotice] = useState<string | null>(null);

  if (isMissingWorkerProfile(query.error)) {
    return (
      <>
        <PageHeader section="Work" title="My Assignments" />
        <PageBody>
          <Panel>
            <div style={{ display: "flex", gap: "0.75rem", padding: "1rem" }}>
              <AlertCircle style={{ width: "1.25rem", height: "1.25rem", flexShrink: 0 }} />
              <div style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>
                <p style={{ margin: "0 0 0.25rem", fontWeight: 600 }}>
                  Your account isn&apos;t linked to a worker profile yet
                </p>
                <p style={{ margin: 0, color: "hsl(var(--muted-foreground))" }}>
                  Assignments are tied to a worker profile. Ask your administrator to link one to{" "}
                  <strong>{authInfo?.email}</strong>, then sign out and back in.
                </p>
              </div>
            </div>
          </Panel>
        </PageBody>
      </>
    );
  }

  const count = (s: AssignmentStatus) => items.filter((a) => a.status === s).length;

  return (
    <>
      <PageHeader section="Work" title="My Assignments" />
      <PageBody>
        <SectionHeader
          title="My Assignments"
          description="Accept new jobs, start work on site, and post progress updates."
        />

        <StatGrid min={150}>
          <StatCard
            label="Awaiting you"
            value={count("PENDING_ACCEPTANCE")}
            {...(count("PENDING_ACCEPTANCE") > 0 ? { tone: "warning" as const } : {})}
          />
          <StatCard label="Ready to start" value={count("ACCEPTED")} />
          <StatCard label="In progress" value={count("IN_PROGRESS")} />
          <StatCard label="Awaiting review" value={count("AWAITING_REVIEW")} />
          <StatCard label="Completed" value={count("COMPLETED")} />
        </StatGrid>

        <div style={{ overflowX: "auto" }}>
          <Segmented
            options={FILTERS.map((f) => f.label)}
            value={FILTERS.find((f) => f.value === status)?.label ?? "All"}
            onChange={(label) => {
              setStatus(FILTERS.find((f) => f.label === label)?.value ?? "");
              setPage(1);
            }}
          />
        </div>

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}
        {goneNotice && (
          <Banner tone="info" onDismiss={() => setGoneNotice(null)}>
            {goneNotice}
          </Banner>
        )}
        {query.error && <Banner>{query.error}</Banner>}

        {query.loading && !query.data ? (
          <LoadingState label="Loading assignments…" />
        ) : items.length === 0 && !query.error ? (
          <Panel>
            <EmptyState title="No assignments here">
              {status
                ? "Nothing with this status. Try another filter."
                : "When an admin dispatches you to a job, it shows up here."}
            </EmptyState>
          </Panel>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {items.map((a) => (
              <AssignmentCard
                key={a.assignmentId}
                assignment={a}
                updates={updates[a.workOrderId] ?? []}
                onAction={(kind) => setDialog({ kind, assignment: a })}
              />
            ))}
          </div>
        )}

        {query.data && (
          <Pager
            page={query.data.page}
            pages={query.data.totalPages}
            total={query.data.totalItems}
            onPage={setPage}
          />
        )}
      </PageBody>

      {dialog?.kind === "accept" && (
        <AcceptDialog
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onDone={() =>
            done(`Accepted “${dialog.assignment.workOrderTitle}”. Start work when you're on site.`)
          }
        />
      )}
      {dialog?.kind === "reject" && (
        <RejectDialog
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onDone={() => done(`Declined “${dialog.assignment.workOrderTitle}”.`)}
          onGone={gone}
        />
      )}
      {dialog?.kind === "start" && (
        <StartDialog
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onDone={() => done(`Work started on “${dialog.assignment.workOrderTitle}”.`)}
        />
      )}
      {dialog?.kind === "materials" && (
        <NewRequestModal
          mode="worker"
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onCreated={(r) =>
            done(`Material request ${r.requestId} submitted. Track it under My Requests.`)
          }
        />
      )}
      {dialog?.kind === "complete" && (
        <CompleteDialog
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onGone={gone}
          onDone={() =>
            done(
              `“${dialog.assignment.workOrderTitle}” sent for review. Your admin will approve it or send it back.`,
            )
          }
        />
      )}
      {dialog?.kind === "update" && (
        <UpdateDialog
          assignment={dialog.assignment}
          onClose={() => setDialog(null)}
          onGone={gone}
          onDone={(u) => {
            setUpdates((prev) => ({
              ...prev,
              [u.workOrderId]: [u, ...(prev[u.workOrderId] ?? [])],
            }));
            done(`Update posted for “${dialog.assignment.workOrderTitle}”.`);
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */

/** Disabled status button for jobs the worker can no longer act on. */
const FINAL_LABEL: Partial<Record<AssignmentStatus, { label: string; title: string }>> = {
  AWAITING_REVIEW: { label: "Awaiting review", title: "Waiting for your admin to review it." },
  COMPLETED: { label: "Completed", title: "This job is completed. No further actions." },
  REJECTED: { label: "Declined", title: "You declined this job." },
  CANCELLED: { label: "Cancelled", title: "An admin cancelled this job." },
};

function StepTracker({ status }: { status: AssignmentStatus }) {
  if (status === "REJECTED" || status === "CANCELLED") return null;
  const current = STEPS.findIndex((s) => s.status === status);
  return (
    <ol
      aria-label="Progress"
      style={{ display: "flex", gap: "0.25rem", listStyle: "none", margin: 0, padding: 0 }}
    >
      {STEPS.map((step, i) => {
        const reached = i <= current;
        return (
          <li key={step.status} style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                height: "0.25rem",
                borderRadius: "9999px",
                backgroundColor: reached ? "hsl(var(--brand))" : "hsl(var(--muted))",
              }}
            />
            <span
              style={{
                display: "block",
                marginTop: "0.25rem",
                fontSize: "0.6875rem",
                fontWeight: i === current ? 600 : 400,
                color: reached ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function AssignmentCard({
  assignment: a,
  updates,
  onAction,
}: {
  assignment: Assignment;
  updates: WorkUpdate[];
  onAction: (kind: "accept" | "reject" | "start" | "update" | "materials" | "complete") => void;
}) {
  // A send-back note lives on the work order; only in-progress jobs can have an open one.
  const workOrder = useApiQuery(
    (signal) =>
      a.status === "IN_PROGRESS"
        ? getWorkOrder(a.workOrderId, signal).catch(() => null)
        : Promise.resolve(null),
    [a.workOrderId, a.status],
  );
  const reviewNote = workOrder.data?.reviewNote?.trim();

  return (
    <Panel>
      <div style={{ padding: "1rem", display: "flex", flexDirection: "column", gap: "0.875rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>{a.workOrderTitle}</h3>
            <p
              style={{
                margin: "0.25rem 0 0",
                fontSize: "0.8125rem",
                color: "hsl(var(--muted-foreground))",
              }}
            >
              {a.projectName} · Planned {formatDateTime(a.plannedStart)}
            </p>
          </div>
          <Pill tone={STATUS_TONE[a.status] ?? "muted"}>{humanize(a.status)}</Pill>
        </div>

        <StepTracker status={a.status} />

        {reviewNote && (
          <Banner tone="info">
            <strong>Sent back by your admin:</strong> {reviewNote}
          </Banner>
        )}
        {a.status === "AWAITING_REVIEW" && (
          <p style={{ margin: 0, fontSize: "0.8125rem", color: "hsl(var(--muted-foreground))" }}>
            You marked this job completed. Your admin is reviewing it; if anything needs fixing it
            comes back here with a note.
          </p>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              fontSize: "0.75rem",
              color: "hsl(var(--muted-foreground))",
              fontFamily: "monospace",
            }}
          >
            {a.workOrderId}
          </span>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {a.status === "PENDING_ACCEPTANCE" && (
              <>
                <Button variant="ghost" icon={<X size={14} />} onClick={() => onAction("reject")}>
                  Decline
                </Button>
                <Button
                  variant="primary"
                  icon={<Check size={14} />}
                  onClick={() => onAction("accept")}
                >
                  Accept
                </Button>
              </>
            )}
            {(a.status === "ACCEPTED" || a.status === "IN_PROGRESS") && (
              <Button icon={<PackagePlus size={14} />} onClick={() => onAction("materials")}>
                Request materials
              </Button>
            )}
            {a.status === "ACCEPTED" && (
              <Button variant="primary" icon={<Play size={14} />} onClick={() => onAction("start")}>
                Start work
              </Button>
            )}
            {a.status === "IN_PROGRESS" && (
              <>
                <Button icon={<MessageSquarePlus size={14} />} onClick={() => onAction("update")}>
                  Post update
                </Button>
                <Button
                  variant="primary"
                  icon={<CheckCheck size={14} />}
                  onClick={() => onAction("complete")}
                >
                  Mark completed
                </Button>
              </>
            )}
            {a.status in FINAL_LABEL && (
              <Button
                disabled
                icon={a.status === "COMPLETED" ? <Check size={14} /> : <X size={14} />}
                title={FINAL_LABEL[a.status]!.title}
              >
                {FINAL_LABEL[a.status]!.label}
              </Button>
            )}
          </div>
        </div>

        {updates.length > 0 && (
          <ul
            style={{
              margin: 0,
              padding: "0.75rem",
              listStyle: "none",
              borderRadius: "0.5rem",
              backgroundColor: "hsl(var(--muted) / 0.5)",
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
              fontSize: "0.8125rem",
            }}
          >
            {updates.map((u) => (
              <li key={u.updateId}>
                <span style={{ color: "hsl(var(--muted-foreground))" }}>
                  {formatDateTime(u.submittedAt)} · {humanize(u.status)}
                </span>
                <br />
                {u.note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Dialogs                                                                                     */
/* ------------------------------------------------------------------------------------------ */

function DialogActions({
  onCancel,
  submitLabel,
  busy,
  disabled,
}: {
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
  disabled?: boolean;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
      <Button onClick={onCancel}>Cancel</Button>
      <Button type="submit" variant="primary" busy={busy} disabled={disabled}>
        {submitLabel}
      </Button>
    </div>
  );
}

const formStyle = { display: "flex", flexDirection: "column", gap: "1rem" } as const;

function AcceptDialog({
  assignment,
  onClose,
  onDone,
}: {
  assignment: Assignment;
  onClose: () => void;
  onDone: () => void;
}) {
  const [comment, setComment] = useState("");
  const action = useAction(() => acceptAssignment(assignment.assignmentId, comment));
  return (
    <Modal isOpen onClose={onClose} title="Accept assignment">
      <form
        style={formStyle}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await action.run()) onDone();
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          <strong>{assignment.workOrderTitle}</strong>, planned for{" "}
          {formatDateTime(assignment.plannedStart)}.
        </p>
        <Field label="Comment" htmlFor="accept-comment" hint="Optional, e.g. arrival time.">
          <TextArea
            id="accept-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <DialogActions onCancel={onClose} submitLabel="Accept" busy={action.busy} />
      </form>
    </Modal>
  );
}

/** Runs `fn`; if the job was removed under the worker, calls `onGone` instead of showing an error. */
function guardGone<T>(fn: () => Promise<T>, onGone: () => void) {
  return async () => {
    try {
      return await fn();
    } catch (err) {
      if (isJobGone(err)) {
        onGone();
        return undefined;
      }
      throw err;
    }
  };
}

function RejectDialog({
  assignment,
  onClose,
  onDone,
  onGone,
}: {
  assignment: Assignment;
  onClose: () => void;
  onDone: () => void;
  onGone: () => void;
}) {
  const [reason, setReason] = useState("");
  // POST /work-orders/:id/decline also frees the work order so the admin can dispatch again.
  const action = useAction(
    guardGone(() => declineWorkOrder(assignment.workOrderId, reason), onGone),
  );
  return (
    <Modal isOpen onClose={onClose} title="Decline assignment">
      <form
        style={formStyle}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await action.run()) onDone();
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          Decline <strong>{assignment.workOrderTitle}</strong>? Your admin will need to dispatch
          someone else.
        </p>
        <Field label="Reason" htmlFor="reject-reason" hint="Optional.">
          <TextArea
            id="reject-reason"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <DialogActions onCancel={onClose} submitLabel="Decline" busy={action.busy} />
      </form>
    </Modal>
  );
}

function StartDialog({
  assignment,
  onClose,
  onDone,
}: {
  assignment: Assignment;
  onClose: () => void;
  onDone: () => void;
}) {
  const [startedAt, setStartedAt] = useState(() => toDateTimeLocal(new Date()));
  const [locationRef, setLocationRef] = useState("");
  const action = useAction(() =>
    startWorkOrder(assignment.workOrderId, {
      startedAt: new Date(startedAt).toISOString(),
      locationRef,
    }),
  );
  return (
    <Modal isOpen onClose={onClose} title="Start work">
      <form
        style={formStyle}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await action.run()) onDone();
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          Start <strong>{assignment.workOrderTitle}</strong> when you&apos;re on site. You can then
          log progress and mark it completed.
        </p>
        <FormRow>
          <Field label="Started at" htmlFor="start-at" required>
            <Input
              id="start-at"
              type="datetime-local"
              required
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
            />
          </Field>
          <Field label="Location" htmlFor="start-location" hint="Optional site or bay reference.">
            <Input
              id="start-location"
              value={locationRef}
              onChange={(e) => setLocationRef(e.target.value)}
              placeholder="site_3001"
            />
          </Field>
        </FormRow>
        {action.error && <Banner>{action.error}</Banner>}
        <DialogActions
          onCancel={onClose}
          submitLabel="Start work"
          busy={action.busy}
          disabled={!startedAt}
        />
      </form>
    </Modal>
  );
}

function UpdateDialog({
  assignment,
  onClose,
  onDone,
  onGone,
}: {
  assignment: Assignment;
  onClose: () => void;
  onDone: (update: WorkUpdate) => void;
  onGone: () => void;
}) {
  const [note, setNote] = useState("");
  const [evidence, setEvidence] = useState("");
  // Progress log only; finishing the job is "Mark completed" (POST /work-orders/:id/complete).
  const action = useAction(
    guardGone(
      () =>
        postWorkUpdate(assignment.workOrderId, {
          status: "IN_PROGRESS",
          note,
          evidenceRefs: evidence.split(","),
        }),
      onGone,
    ),
  );
  return (
    <Modal isOpen onClose={onClose} title="Post progress update" width={560}>
      <form
        style={formStyle}
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await action.run();
          if (result) onDone(result);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          <strong>{assignment.workOrderTitle}</strong>. Log progress here; when the job is done, use
          “Mark completed” instead.
        </p>
        <Field label="What was done?" htmlFor="update-note" required>
          <TextArea
            id="update-note"
            required
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Compressor replaced, system pressure tested."
          />
        </Field>
        <Field
          label="Evidence references"
          htmlFor="update-evidence"
          hint="Optional. Photo or file IDs, separated by commas."
        >
          <Input
            id="update-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="file_503, file_504"
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <DialogActions
          onCancel={onClose}
          submitLabel="Post update"
          busy={action.busy}
          disabled={!note.trim()}
        />
      </form>
    </Modal>
  );
}

function CompleteDialog({
  assignment,
  onClose,
  onDone,
  onGone,
}: {
  assignment: Assignment;
  onClose: () => void;
  onDone: () => void;
  onGone: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [evidence, setEvidence] = useState("");
  const action = useAction(
    guardGone(
      () =>
        completeWorkOrder(assignment.workOrderId, {
          completionNotes: notes,
          evidenceRefs: evidence.split(","),
        }),
      onGone,
    ),
  );
  return (
    <Modal isOpen onClose={onClose} title="Mark job completed" width={560}>
      <form
        style={formStyle}
        onSubmit={async (e) => {
          e.preventDefault();
          if (await action.run()) onDone();
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>
          <strong>{assignment.workOrderTitle}</strong> goes to your admin for review. They will
          approve it or send it back with a note.
        </p>
        <Field label="Completion notes" htmlFor="complete-notes" required>
          <TextArea
            id="complete-notes"
            required
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What was done, anything the admin should check."
          />
        </Field>
        <Field
          label="Evidence references"
          htmlFor="complete-evidence"
          hint="Optional. Photo or file IDs, separated by commas."
        >
          <Input
            id="complete-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="file_503, file_504"
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <DialogActions
          onCancel={onClose}
          submitLabel="Send for review"
          busy={action.busy}
          disabled={!notes.trim()}
        />
      </form>
    </Modal>
  );
}
