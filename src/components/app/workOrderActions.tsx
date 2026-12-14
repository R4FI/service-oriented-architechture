/**
 * Admin actions for a work order, following the assignment lifecycle:
 * assign · cancel assignment · review (approve / send back) · status · complete · delete.
 * Each button is enabled only for the statuses the backend accepts.
 */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CheckCheck,
  ClipboardCheck,
  History,
  RefreshCw,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { Modal } from "@/components/app/Modal";
import { Pill } from "@/components/app/ui";
import {
  Banner,
  Button,
  Field,
  Input,
  LoadingState,
  Select,
  Table,
  Td,
  TextArea,
  Th,
} from "@/components/app/kit";
import { useAction, useApiQuery } from "@/components/app/kitHooks";
import { formatDateTime, humanize } from "@/lib/format";
import { isTaskAssignable, notAssignableReason } from "@/lib/tasks";
import { OPEN_ASSIGNMENT_STATUSES, listAllAssignments } from "@/lib/workerAssignments";
import {
  cancelAssignment,
  completeWorkOrder,
  deleteSummaryText,
  deleteWorkOrder,
  isFinalWorkOrder,
  outcomeText,
  patchTargets,
  reviewWorkOrder,
  updateWorkOrderStatus,
  type DeleteSummary,
  type PatchableStatus,
  type WorkOrderView,
} from "@/lib/workOrders";

export type WorkOrderDialog =
  "assign" | "cancelAssignment" | "review" | "status" | "complete" | "delete" | "history";

const CANCELLABLE = new Set(["PENDING_ACCEPTANCE", "ACCEPTED"]);
const mono = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" } as const;
const muted = { margin: 0, fontSize: "0.8125rem", color: "hsl(var(--muted-foreground))" };

/** Worker submission, review note and "Declined by …" for one work order. */
export function WorkOrderLifecycleInfo({
  workOrder: w,
  workerName,
}: {
  workOrder: WorkOrderView;
  workerName: (id: string) => string;
}) {
  const showSubmission = w.status === "AWAITING_REVIEW" || w.status === "COMPLETED";
  return (
    <>
      {w.status === "OPEN" && w.lastAssignmentOutcome && (
        <Banner tone="info">{outcomeText(w.lastAssignmentOutcome, workerName)}</Banner>
      )}
      {w.status !== "OPEN" && w.dispatchedWorkerId && !isFinalWorkOrder(w.status) && (
        <p style={muted}>Assigned to {workerName(w.dispatchedWorkerId)}</p>
      )}
      {w.status === "OPEN" && w.dispatchedWorkerId && (
        <p style={muted}>Assigned to {workerName(w.dispatchedWorkerId)}, not finished yet</p>
      )}
      {showSubmission && (w.completionNotes || (w.evidenceRefs?.length ?? 0) > 0) && (
        <div
          style={{
            padding: "0.75rem",
            borderRadius: "0.5rem",
            backgroundColor: "hsl(var(--muted) / 0.5)",
            fontSize: "0.8125rem",
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: 600 }}>
            Worker&apos;s submission
            {w.submittedForReviewAt && (
              <span style={{ fontWeight: 400, color: "hsl(var(--muted-foreground))" }}>
                {" "}
                · {formatDateTime(w.submittedForReviewAt)}
              </span>
            )}
          </div>
          {w.completionNotes && <div style={{ whiteSpace: "pre-wrap" }}>{w.completionNotes}</div>}
          {(w.evidenceRefs?.length ?? 0) > 0 && (
            <div
              style={{ marginTop: "0.25rem", display: "flex", gap: "0.25rem", flexWrap: "wrap" }}
            >
              Evidence:
              {w.evidenceRefs!.map((ref) => (
                <code key={ref}>{ref}</code>
              ))}
            </div>
          )}
        </div>
      )}
      {w.reviewNote && w.status === "IN_PROGRESS" && <p style={muted}>Sent back: {w.reviewNote}</p>}
    </>
  );
}

/** Buttons for the actions the work order's status allows. */
export function WorkOrderActions({
  workOrder: w,
  onAction,
}: {
  workOrder: WorkOrderView;
  onAction: (dialog: WorkOrderDialog) => void;
}) {
  const final = isFinalWorkOrder(w.status);
  const reviewing = w.status === "AWAITING_REVIEW";
  const assignable = isTaskAssignable(w.status, w.dispatchedWorkerId);
  return (
    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
      {reviewing ? (
        <Button
          variant="primary"
          icon={<ClipboardCheck size={14} />}
          onClick={() => onAction("review")}
        >
          Review
        </Button>
      ) : (
        <Button
          variant="primary"
          icon={<UserPlus size={14} />}
          disabled={!assignable}
          title={notAssignableReason(w.status, w.dispatchedWorkerId)}
          onClick={() => onAction("assign")}
        >
          {w.status === "COMPLETED"
            ? "Completed"
            : w.dispatchedWorkerId && !final
              ? "Assigned"
              : "Assign"}
        </Button>
      )}
      {w.dispatchedWorkerId && !final && !reviewing && (
        <Button icon={<UserMinus size={14} />} onClick={() => onAction("cancelAssignment")}>
          Cancel assignment
        </Button>
      )}
      <Button
        icon={<RefreshCw size={14} />}
        disabled={patchTargets(w.status).length === 0}
        title={
          patchTargets(w.status).length === 0
            ? reviewing
              ? "Review it first, or cancel it from the status dialog"
              : "Closed work orders can't change status"
            : undefined
        }
        onClick={() => onAction("status")}
      >
        Status
      </Button>
      <Button
        variant="success"
        icon={<CheckCheck size={14} />}
        disabled={final || reviewing}
        title={
          final
            ? "Already closed"
            : reviewing
              ? "Use Review to approve the worker's submission"
              : "Complete it yourself, without a review"
        }
        onClick={() => onAction("complete")}
      >
        Complete
      </Button>
      <Button icon={<History size={14} />} onClick={() => onAction("history")}>
        History
      </Button>
      <Button
        variant="danger"
        icon={<Trash2 size={14} />}
        aria-label="Delete work order"
        title="Delete work order"
        onClick={() => onAction("delete")}
      />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Dialogs                                                                                     */
/* ------------------------------------------------------------------------------------------ */

const form = { display: "flex", flexDirection: "column", gap: "1rem" } as const;

function Footer({
  onClose,
  label,
  busy,
  variant = "primary",
  disabled,
}: {
  onClose: () => void;
  label: string;
  busy: boolean;
  variant?: "primary" | "danger" | "success";
  disabled?: boolean;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
      <Button onClick={onClose}>Go back</Button>
      <Button type="submit" variant={variant} busy={busy} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}

type Done = (message: string) => void;

export function ReviewDialog({
  workOrder: w,
  workerName,
  onClose,
  onDone,
}: {
  workOrder: WorkOrderView;
  workerName: (id: string) => string;
  onClose: () => void;
  onDone: Done;
}) {
  const [note, setNote] = useState("");
  const [choice, setChoice] = useState<"approve" | "send_back" | null>(null);
  const action = useAction((a: "approve" | "send_back") => reviewWorkOrder(w.workOrderId, a, note));
  const submit = async (a: "approve" | "send_back") => {
    if (a === "send_back" && !note.trim()) {
      action.setError("Tell the worker what to fix.");
      return;
    }
    setChoice(a);
    const r = await action.run(a);
    if (r) {
      onDone(
        a === "approve"
          ? `“${w.title}” approved and completed.`
          : `“${w.title}” sent back to the worker.`,
      );
    }
  };
  return (
    <Modal isOpen onClose={onClose} title={`Review: ${w.title}`} width={600}>
      <form style={form} onSubmit={(e) => e.preventDefault()}>
        <WorkOrderLifecycleInfo workOrder={w} workerName={workerName} />
        {!w.completionNotes && (w.evidenceRefs?.length ?? 0) === 0 && (
          <p style={muted}>The worker didn&apos;t add notes or evidence.</p>
        )}
        <Field
          label="Note to the worker"
          htmlFor="review-note"
          hint="Required when sending back. Optional when approving."
        >
          <TextArea
            id="review-note"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Photo of the finished panel is missing"
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Go back</Button>
          <Button
            variant="danger"
            busy={action.busy && choice === "send_back"}
            disabled={action.busy}
            onClick={() => void submit("send_back")}
          >
            Send back
          </Button>
          <Button
            variant="success"
            busy={action.busy && choice === "approve"}
            disabled={action.busy}
            onClick={() => void submit("approve")}
          >
            Approve
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Loads the work order's assignments so the admin sees what is being cancelled. */
export function CancelAssignmentDialog({
  workOrder: w,
  workerName,
  onClose,
  onDone,
}: {
  workOrder: WorkOrderView;
  workerName: (id: string) => string;
  onClose: () => void;
  onDone: Done;
}) {
  const [reason, setReason] = useState("");
  const history = useApiQuery(
    (signal) => listAllAssignments({ workOrderId: w.workOrderId, page: 1, pageSize: 20 }, signal),
    [w.workOrderId],
  );
  const open = history.data?.items.find((a) => OPEN_ASSIGNMENT_STATUSES.has(a.status));
  const cancellable = open ? CANCELLABLE.has(open.status) : false;
  const action = useAction(() => cancelAssignment(w.workOrderId, reason));

  return (
    <Modal isOpen onClose={onClose} title="Cancel assignment">
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(`Assignment on “${w.title}” cancelled. You can dispatch it again.`);
        }}
      >
        {history.loading && !history.data ? (
          <LoadingState />
        ) : !open ? (
          <p style={{ margin: 0 }}>There is no open assignment on this work order.</p>
        ) : cancellable ? (
          <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>
            Take <strong>{w.title}</strong> away from{" "}
            <strong>{workerName(open.workerId ?? "")}</strong> ({humanize(open.status)}). The work
            order goes back to Open so you can dispatch someone else.
          </p>
        ) : (
          <Banner tone="info">
            {workerName(open.workerId ?? "")} has already started ({humanize(open.status)}), so the
            assignment can&apos;t be cancelled. To stop the work, set the work order&apos;s status
            to Cancelled, or delete it.
          </Banner>
        )}
        {history.error && <Banner>{history.error}</Banner>}
        {cancellable && (
          <Field label="Reason" htmlFor="cancel-reason" hint="Optional. The worker will see it.">
            <TextArea
              id="cancel-reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}
        {action.error && <Banner>{action.error}</Banner>}
        <Footer
          onClose={onClose}
          label="Cancel assignment"
          busy={action.busy}
          variant="danger"
          disabled={!cancellable}
        />
      </form>
    </Modal>
  );
}

export function HistoryDialog({
  workOrder: w,
  workerName,
  onClose,
}: {
  workOrder: WorkOrderView;
  workerName: (id: string) => string;
  onClose: () => void;
}) {
  const history = useApiQuery(
    (signal) => listAllAssignments({ workOrderId: w.workOrderId, page: 1, pageSize: 50 }, signal),
    [w.workOrderId],
  );
  const items = history.data?.items ?? [];
  return (
    <Modal isOpen onClose={onClose} title={`Assignment history: ${w.title}`} width={620}>
      <div style={form}>
        {history.error && <Banner>{history.error}</Banner>}
        {history.loading && !history.data ? (
          <LoadingState />
        ) : items.length === 0 ? (
          <p style={{ margin: 0 }}>This work order has never been assigned.</p>
        ) : (
          <Table minWidth={480}>
            <thead>
              <tr>
                <Th>Worker</Th>
                <Th>Status</Th>
                <Th>Planned start</Th>
                <Th>Assignment</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.assignmentId}>
                  <Td>{workerName(a.workerId ?? "")}</Td>
                  <Td>
                    <Pill tone={OPEN_ASSIGNMENT_STATUSES.has(a.status) ? "info" : "muted"}>
                      {humanize(a.status)}
                    </Pill>
                  </Td>
                  <Td muted>{formatDateTime(a.plannedStart)}</Td>
                  <Td>
                    <code style={{ ...mono, fontSize: "0.75rem" }}>{a.assignmentId}</code>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}

export function StatusDialog({
  workOrder: w,
  onClose,
  onDone,
}: {
  workOrder: WorkOrderView;
  onClose: () => void;
  onDone: Done;
}) {
  const targets = patchTargets(w.status);
  const [status, setStatus] = useState<PatchableStatus>(targets[0] ?? "IN_PROGRESS");
  const [reason, setReason] = useState("");
  const action = useAction(() => updateWorkOrderStatus(w.workOrderId, status, reason, w.version));
  return (
    <Modal isOpen onClose={onClose} title={`Change status: ${w.title}`}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(`“${w.title}” is now ${humanize(status).toLowerCase()}.`);
        }}
      >
        <Field
          label="New status"
          htmlFor="wo-status"
          required
          hint="To finish work use Complete or Review; those can't be set here."
        >
          <Select
            id="wo-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PatchableStatus)}
            style={{ width: "100%" }}
            options={targets.map((t) => ({ value: t, label: humanize(t) }))}
          />
        </Field>
        {status === "CANCELLED" && (
          <Banner tone="info">
            Cancelling closes this work order for good and cancels its open assignment, even if the
            worker already started.
          </Banner>
        )}
        <Field label="Reason" htmlFor="wo-status-reason" hint="Optional">
          <TextArea
            id="wo-status-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <Footer
          onClose={onClose}
          label={status === "CANCELLED" ? "Cancel work order" : "Update status"}
          busy={action.busy}
          variant={status === "CANCELLED" ? "danger" : "primary"}
        />
      </form>
    </Modal>
  );
}

/** Admin completes directly; any open assignment is closed, no review step. */
export function AdminCompleteDialog({
  workOrder: w,
  onClose,
  onDone,
}: {
  workOrder: WorkOrderView;
  onClose: () => void;
  onDone: Done;
}) {
  const [notes, setNotes] = useState("");
  const [evidence, setEvidence] = useState("");
  const action = useAction(() =>
    completeWorkOrder(w.workOrderId, { completionNotes: notes, evidenceRefs: evidence.split(",") }),
  );
  return (
    <Modal isOpen onClose={onClose} title={`Complete: ${w.title}`} width={560}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(`“${w.title}” completed.`);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>
          You&apos;re completing this yourself, so there is no review. An accepted or in-progress
          assignment is closed as completed; one still awaiting acceptance is cancelled.
        </p>
        <Field label="Completion notes" htmlFor="admin-complete-notes" required>
          <TextArea
            id="admin-complete-notes"
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <Field
          label="Evidence references"
          htmlFor="admin-complete-evidence"
          hint="Optional, separated by commas"
        >
          <Input
            id="admin-complete-evidence"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
          />
        </Field>
        {action.error && <Banner>{action.error}</Banner>}
        <Footer
          onClose={onClose}
          label="Complete work order"
          busy={action.busy}
          variant="success"
          disabled={!notes.trim()}
        />
      </form>
    </Modal>
  );
}

/** Confirmation, then the backend's summary (cancelled assignments, stock still out). */
export function DeleteDialog({
  title,
  description,
  remove,
  onClose,
  onDeleted,
}: {
  title: string;
  description: string;
  remove: () => Promise<DeleteSummary>;
  onClose: () => void;
  /** Called when the admin closes the summary. */
  onDeleted: (summary: DeleteSummary) => void;
}) {
  const action = useAction(remove);
  const [summary, setSummary] = useState<DeleteSummary | null>(null);
  const openRequests = summary?.openInventoryRequests ?? [];

  if (summary) {
    return (
      <Modal isOpen onClose={() => onDeleted(summary)} title="Deleted">
        <div style={form}>
          <Banner tone="success">
            {summary.message}. {deleteSummaryText(summary)}.
          </Banner>
          {openRequests.length > 0 && (
            <div style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>
              <strong>
                {openRequests.length} inventory request
                {openRequests.length === 1 ? " still has" : "s still have"} stock checked out.
              </strong>{" "}
              Settle them with a return or write-off:
              <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem" }}>
                {openRequests.map((id) => (
                  <li key={id}>
                    <code>{id}</code>
                  </li>
                ))}
              </ul>
              <Link to="/inventory-requests" style={{ color: "hsl(var(--primary))" }}>
                Open Inventory Requests →
              </Link>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button variant="primary" onClick={() => onDeleted(summary)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen onClose={onClose} title={title}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) setSummary(r);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>{description}</p>
        {action.error && <Banner>{action.error}</Banner>}
        <Footer onClose={onClose} label="Delete" busy={action.busy} variant="danger" />
      </form>
    </Modal>
  );
}

export function DeleteWorkOrderDialog({
  workOrder: w,
  onClose,
  onDeleted,
}: {
  workOrder: WorkOrderView;
  onClose: () => void;
  onDeleted: (summary: DeleteSummary) => void;
}) {
  return (
    <DeleteDialog
      title="Delete work order"
      description={`Delete “${w.title}”? Its open assignment is cancelled first. This can't be undone.`}
      remove={() => deleteWorkOrder(w.workOrderId)}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}
