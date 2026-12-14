import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, PackagePlus, RefreshCw, RotateCcw, ShieldAlert, X } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel } from "@/components/app/ui";
import {
  Banner,
  Button,
  DetailList,
  Drawer,
  EmptyState,
  Field,
  Input,
  LoadingState,
  PageBody,
  Pager,
  RowButton,
  SectionHeader,
  Select,
  SubHeading,
  Table,
  Td,
  TextArea,
  Th,
  Toolbar,
} from "@/components/app/kit";
import { pagerProps, useAction, useApiQuery } from "@/components/app/kitHooks";
import { NewRequestModal, RequestLinesTable, RequestStatusPill } from "@/components/app/requests";
import { requireRole } from "@/lib/authGuards";
import { formatDateTime, humanize } from "@/lib/format";
import {
  REQUEST_STATUSES,
  approveInventoryRequest,
  canCancel,
  canDecide,
  cancelInventoryRequest,
  getInventoryRequest,
  hasOutstanding,
  listInventoryRequests,
  qty,
  reconcileInventory,
  rejectInventoryRequest,
  returnInventory,
  unitOf,
  writeOffInventory,
  type InventoryRequest,
  type LineInput,
  type RequestStatus,
  type WriteOffLineInput,
} from "@/lib/inventoryRequests";
import { listWorkersForPicker } from "@/lib/tasks";

export const Route = createFileRoute("/_authed/inventory-requests")({
  beforeLoad: requireRole("ADMIN"),
  head: () => ({ meta: [{ title: "Inventory Requests — Structura" }] }),
  component: InventoryRequests,
});

const PAGE_SIZE = 25;

type Dialog =
  | { kind: "approve" | "reject" | "cancel" | "return" | "writeoff"; request: InventoryRequest }
  | { kind: "reconcile" }
  | { kind: "new" }
  | null;

function InventoryRequests() {
  const [status, setStatus] = useState<RequestStatus | "All">("PENDING");
  const [workerId, setWorkerId] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [detailVersion, setDetailVersion] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const workers = useApiQuery((signal) => listWorkersForPicker(signal), []);
  const workerName = useMemo(() => {
    const map = new Map((workers.data ?? []).map((w) => [w.workerId, w.name]));
    return (id: string) => map.get(id) ?? id;
  }, [workers.data]);

  const list = useApiQuery(
    (signal) => listInventoryRequests({ status, workerId, page, limit: PAGE_SIZE }, signal),
    [status, workerId, page],
  );
  const requests = list.data?.requests ?? [];

  const done = (message: string) => {
    setDialog(null);
    setNotice(message);
    list.reload();
    setDetailVersion((v) => v + 1);
  };

  return (
    <>
      <PageHeader section="Operations" title="Inventory Requests" />
      <PageBody>
        <SectionHeader
          title="Inventory requests"
          description="Approve worker requests to issue stock, record returns, and write off lost or damaged items."
          actions={
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <Button
                icon={<RefreshCw size={14} />}
                onClick={() => setDialog({ kind: "reconcile" })}
              >
                Reconcile
              </Button>
              <Button
                variant="primary"
                icon={<PackagePlus size={16} />}
                onClick={() => setDialog({ kind: "new" })}
              >
                New request
              </Button>
            </div>
          }
        />

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}

        <Panel>
          <div style={{ padding: "0.875rem 1rem", borderBottom: "1px solid hsl(var(--border))" }}>
            <Toolbar>
              <Select
                aria-label="Status"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as RequestStatus | "All");
                  setPage(1);
                }}
                options={[
                  { value: "All", label: "All statuses" },
                  ...REQUEST_STATUSES.map((s) => ({ value: s, label: humanize(s) })),
                ]}
              />
              <Select
                aria-label="Worker"
                value={workerId}
                disabled={workers.loading}
                onChange={(e) => {
                  setWorkerId(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: workers.loading ? "Loading workers…" : "All workers" },
                  ...(workers.data ?? []).map((w) => ({ value: w.workerId, label: w.name })),
                ]}
              />
            </Toolbar>
          </div>

          {list.error && (
            <div style={{ padding: "1rem" }}>
              <Banner>{list.error}</Banner>
            </div>
          )}

          {list.loading && !list.data ? (
            <LoadingState label="Loading requests…" />
          ) : requests.length === 0 && !list.error ? (
            <EmptyState title="No requests here">
              {status === "PENDING" ? "Nothing is waiting for approval." : "Try another filter."}
            </EmptyState>
          ) : (
            requests.length > 0 && (
              <div style={{ opacity: list.loading ? 0.6 : 1 }}>
                <Table minWidth={820}>
                  <thead>
                    <tr>
                      <Th>Request</Th>
                      <Th>Worker</Th>
                      <Th>Items</Th>
                      <Th>Status</Th>
                      <Th>Requested</Th>
                      <Th align="right">{""}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((r) => (
                      <RowButton
                        key={r.requestId}
                        selected={selected === r.requestId}
                        onClick={() => setSelected(r.requestId)}
                      >
                        <Td>
                          <code style={{ fontWeight: 600 }}>{r.requestId}</code>
                          <div
                            style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}
                          >
                            {r.workOrderId}
                          </div>
                        </Td>
                        <Td>{workerName(r.workerId)}</Td>
                        <Td>
                          {r.lines.map((l) => (
                            <div key={l.itemId} style={{ fontSize: "0.8125rem" }}>
                              {l.name} · {l.requested}
                            </div>
                          ))}
                        </Td>
                        <Td>
                          <RequestStatusPill status={r.status} />
                        </Td>
                        <Td muted>{formatDateTime(r.createdAt)}</Td>
                        <Td align="right">
                          <RowActions
                            request={r}
                            onAction={(kind) => setDialog({ kind, request: r })}
                          />
                        </Td>
                      </RowButton>
                    ))}
                  </tbody>
                </Table>
              </div>
            )
          )}
          <Pager {...pagerProps(list.data?.pagination)} onPage={setPage} />
        </Panel>
      </PageBody>

      {selected && (
        <RequestDrawer
          requestId={selected}
          version={detailVersion}
          workerName={workerName}
          onClose={() => setSelected(null)}
          onAction={(kind, request) => setDialog({ kind, request })}
        />
      )}

      {dialog?.kind === "new" && (
        <NewRequestModal
          mode="admin"
          onClose={() => setDialog(null)}
          onCreated={(r) => done(`Request ${r.requestId} created for ${workerName(r.workerId)}.`)}
        />
      )}
      {dialog?.kind === "approve" && (
        <ApproveDialog
          request={dialog.request}
          onClose={() => setDialog(null)}
          onDone={(r) =>
            done(`Request ${r.requestId} approved. Stock issued to ${workerName(r.workerId)}.`)
          }
        />
      )}
      {dialog?.kind === "reject" && (
        <RejectDialog
          request={dialog.request}
          onClose={() => setDialog(null)}
          onDone={(r) => done(`Request ${r.requestId} rejected.`)}
        />
      )}
      {dialog?.kind === "cancel" && (
        <CancelDialog
          request={dialog.request}
          onClose={() => setDialog(null)}
          onDone={(r) => done(`Request ${r.requestId} cancelled.`)}
        />
      )}
      {dialog?.kind === "return" && (
        <ReturnDialog
          request={dialog.request}
          onClose={() => setDialog(null)}
          onDone={(r) => done(`Return recorded on ${r.requestId}. Status: ${humanize(r.status)}.`)}
        />
      )}
      {dialog?.kind === "writeoff" && (
        <WriteOffDialog
          request={dialog.request}
          onClose={() => setDialog(null)}
          onDone={(r) =>
            done(`Write-off recorded on ${r.requestId}. Status: ${humanize(r.status)}.`)
          }
        />
      )}
      {dialog?.kind === "reconcile" && (
        <ReconcileDialog
          onClose={() => setDialog(null)}
          onDone={(res) =>
            done(
              `Reconciled: ${res.itemsAdjusted} item(s) adjusted, ${res.requestsUnstuck} request(s) unstuck.`,
            )
          }
        />
      )}
    </>
  );
}

type ActionKind = "approve" | "reject" | "cancel" | "return" | "writeoff";

/** Buttons for whatever the request's status allows; everything else is hidden. */
function RowActions({
  request: r,
  onAction,
  size = "sm",
}: {
  request: InventoryRequest;
  onAction: (kind: ActionKind) => void;
  size?: "sm" | "md";
}) {
  const click = (kind: ActionKind) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onAction(kind);
  };
  if (canDecide(r)) {
    return (
      <div style={{ display: "inline-flex", gap: "0.375rem", flexWrap: "wrap" }}>
        <Button size={size} variant="success" icon={<Check size={14} />} onClick={click("approve")}>
          Approve
        </Button>
        <Button size={size} variant="danger" icon={<X size={14} />} onClick={click("reject")}>
          Reject
        </Button>
        {canCancel(r) && size === "md" && (
          <Button size={size} variant="ghost" onClick={click("cancel")}>
            Cancel request
          </Button>
        )}
      </div>
    );
  }
  if (hasOutstanding(r)) {
    return (
      <div style={{ display: "inline-flex", gap: "0.375rem", flexWrap: "wrap" }}>
        <Button size={size} icon={<RotateCcw size={14} />} onClick={click("return")}>
          Return
        </Button>
        <Button
          size={size}
          variant="danger"
          icon={<ShieldAlert size={14} />}
          onClick={click("writeoff")}
        >
          Write off
        </Button>
      </div>
    );
  }
  return (
    <span style={{ fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
      {r.status === "APPROVING" ? "Approval in progress" : "No actions"}
    </span>
  );
}

function RequestDrawer({
  requestId,
  version,
  workerName,
  onClose,
  onAction,
}: {
  requestId: string;
  version: number;
  workerName: (id: string) => string;
  onClose: () => void;
  onAction: (kind: ActionKind, request: InventoryRequest) => void;
}) {
  const detail = useApiQuery(
    (signal) => getInventoryRequest(requestId, signal),
    [requestId, version],
  );
  const r = detail.data;
  return (
    <Drawer
      open
      onClose={onClose}
      title={<code>{requestId}</code>}
      subtitle={r && <RequestStatusPill status={r.status} />}
      footer={r && <RowActions request={r} size="md" onAction={(k) => onAction(k, r)} />}
    >
      {detail.error && <Banner>{detail.error}</Banner>}
      {detail.loading && !r && <LoadingState />}
      {r && (
        <>
          <DetailList
            items={[
              ["Worker", `${workerName(r.workerId)} (${r.workerId})`],
              ["Assignment", <code key="a">{r.assignmentId}</code>],
              ["Work order", <code key="w">{r.workOrderId}</code>],
              ["Requested", formatDateTime(r.createdAt)],
              ["Worker note", r.note || "—"],
              ["Decided by", r.decidedBy ? `${r.decidedBy} · ${formatDateTime(r.decidedAt)}` : "—"],
              ["Decision note", r.decisionNote || "—"],
              ...(r.cancelledAt
                ? [["Cancelled", formatDateTime(r.cancelledAt)] as [string, string]]
                : []),
              ...(r.closedAt ? [["Closed", formatDateTime(r.closedAt)] as [string, string]] : []),
            ]}
          />
          <SubHeading>Items</SubHeading>
          <RequestLinesTable lines={r.lines} />
        </>
      )}
    </Drawer>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Dialogs                                                                                     */
/* ------------------------------------------------------------------------------------------ */

function Actions({
  onCancel,
  submitLabel,
  busy,
  variant = "primary",
}: {
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
  variant?: "primary" | "danger" | "success";
}) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
      <Button onClick={onCancel}>Cancel</Button>
      <Button type="submit" variant={variant} busy={busy}>
        {submitLabel}
      </Button>
    </div>
  );
}

const form = { display: "flex", flexDirection: "column", gap: "1rem" } as const;

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Note" htmlFor="dlg-note" hint="Optional, up to 500 characters">
      <TextArea
        id="dlg-note"
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function ApproveDialog({
  request,
  onClose,
  onDone,
}: {
  request: InventoryRequest;
  onClose: () => void;
  onDone: (r: InventoryRequest) => void;
}) {
  const [amounts, setAmounts] = useState<Record<number, string>>(() =>
    Object.fromEntries(request.lines.map((l) => [l.itemId, String(qty(l.requested))])),
  );
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const action = useAction((lines: LineInput[]) =>
    approveInventoryRequest(request.requestId, lines, note),
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const overrides: LineInput[] = [];
    for (const l of request.lines) {
      const n = Number(amounts[l.itemId]);
      const max = qty(l.requested);
      if (!Number.isInteger(n) || n < 1 || n > max) {
        return setFormError(`${l.name}: approve between 1 and ${max}.`);
      }
      if (n !== max) overrides.push({ itemId: l.itemId, quantity: n });
    }
    const r = await action.run(overrides);
    if (r) onDone(r);
  };

  return (
    <Modal isOpen onClose={onClose} title={`Approve ${request.requestId}`} width={560}>
      <form onSubmit={submit} style={form}>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
          Approving issues the stock to the worker. You can approve less than requested.
        </p>
        <QuantityTable
          request={request}
          maxOf={(l) => qty(l.requested)}
          maxLabel="Requested"
          values={amounts}
          onChange={(id, v) => setAmounts((a) => ({ ...a, [id]: v }))}
        />
        <NoteField value={note} onChange={setNote} />
        {(formError ?? action.error) && <Banner>{formError ?? action.error}</Banner>}
        <Actions
          onCancel={onClose}
          submitLabel="Approve and issue"
          busy={action.busy}
          variant="success"
        />
      </form>
    </Modal>
  );
}

function QuantityTable({
  request,
  maxOf,
  maxLabel,
  values,
  onChange,
  allowZero = false,
}: {
  request: InventoryRequest;
  maxOf: (l: InventoryRequest["lines"][number]) => number;
  maxLabel: string;
  values: Record<number, string>;
  onChange: (itemId: number, value: string) => void;
  allowZero?: boolean;
}) {
  return (
    <Table minWidth={400}>
      <thead>
        <tr>
          <Th>Item</Th>
          <Th align="right">{maxLabel}</Th>
          <Th align="right">Quantity</Th>
        </tr>
      </thead>
      <tbody>
        {request.lines.map((l) => (
          <tr key={l.itemId}>
            <Td>{l.name}</Td>
            <Td align="right" muted>
              {maxOf(l)} {unitOf(l.requested)}
            </Td>
            <Td align="right">
              <Input
                aria-label={`Quantity for ${l.name}`}
                type="number"
                min={allowZero ? 0 : 1}
                max={maxOf(l)}
                step={1}
                disabled={maxOf(l) === 0}
                value={values[l.itemId] ?? ""}
                onChange={(e) => onChange(l.itemId, e.target.value)}
                style={{ width: "6rem" }}
              />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function RejectDialog({
  request,
  onClose,
  onDone,
}: {
  request: InventoryRequest;
  onClose: () => void;
  onDone: (r: InventoryRequest) => void;
}) {
  const [note, setNote] = useState("");
  const action = useAction(() => rejectInventoryRequest(request.requestId, note));
  return (
    <Modal isOpen onClose={onClose} title={`Reject ${request.requestId}`}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(r);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          No stock moves. The worker sees your note.
        </p>
        <NoteField value={note} onChange={setNote} />
        {action.error && <Banner>{action.error}</Banner>}
        <Actions onCancel={onClose} submitLabel="Reject" busy={action.busy} variant="danger" />
      </form>
    </Modal>
  );
}

function CancelDialog({
  request,
  onClose,
  onDone,
}: {
  request: InventoryRequest;
  onClose: () => void;
  onDone: (r: InventoryRequest) => void;
}) {
  const action = useAction(() => cancelInventoryRequest(request.requestId));
  return (
    <Modal isOpen onClose={onClose} title={`Cancel ${request.requestId}`}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(r);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          Withdraw this request on the worker&apos;s behalf? This can&apos;t be undone.
        </p>
        {action.error && <Banner>{action.error}</Banner>}
        <Actions
          onCancel={onClose}
          submitLabel="Cancel request"
          busy={action.busy}
          variant="danger"
        />
      </form>
    </Modal>
  );
}

/** Lines with something outstanding, as positive-int quantities; validates against `outstanding`. */
function collectLines(
  request: InventoryRequest,
  values: Record<number, string>,
): { lines: LineInput[]; error?: string } {
  const lines: LineInput[] = [];
  for (const l of request.lines) {
    const raw = values[l.itemId];
    if (raw === undefined || raw === "" || raw === "0") continue;
    const n = Number(raw);
    const max = qty(l.outstanding);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      return { lines, error: `${l.name}: enter between 0 and ${max}.` };
    }
    lines.push({ itemId: l.itemId, quantity: n });
  }
  if (lines.length === 0) return { lines, error: "Enter a quantity for at least one item." };
  return { lines };
}

function ReturnDialog({
  request,
  onClose,
  onDone,
}: {
  request: InventoryRequest;
  onClose: () => void;
  onDone: (r: InventoryRequest) => void;
}) {
  const [values, setValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(request.lines.map((l) => [l.itemId, String(qty(l.outstanding))])),
  );
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const action = useAction((lines: LineInput[]) => returnInventory(request.requestId, lines, note));

  return (
    <Modal isOpen onClose={onClose} title={`Record return · ${request.requestId}`} width={560}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          setFormError(null);
          const { lines, error } = collectLines(request, values);
          if (error) return setFormError(error);
          const r = await action.run(lines);
          if (r) onDone(r);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
          Stock coming back from the worker. Checked-out goes down; on-hand is unchanged.
        </p>
        <QuantityTable
          request={request}
          maxOf={(l) => qty(l.outstanding)}
          maxLabel="Outstanding"
          values={values}
          allowZero
          onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))}
        />
        <NoteField value={note} onChange={setNote} />
        {(formError ?? action.error) && <Banner>{formError ?? action.error}</Banner>}
        <Actions onCancel={onClose} submitLabel="Record return" busy={action.busy} />
      </form>
    </Modal>
  );
}

function WriteOffDialog({
  request,
  onClose,
  onDone,
}: {
  request: InventoryRequest;
  onClose: () => void;
  onDone: (r: InventoryRequest) => void;
}) {
  const open = request.lines.filter((l) => qty(l.outstanding) > 0);
  const [rows, setRows] = useState<
    Record<number, { quantity: string; outcome: "LOST" | "DAMAGED"; note: string }>
  >(() =>
    Object.fromEntries(open.map((l) => [l.itemId, { quantity: "", outcome: "LOST", note: "" }])),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const action = useAction((lines: WriteOffLineInput[]) =>
    writeOffInventory(request.requestId, lines),
  );

  const set = (id: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((r) => ({ ...r, [id]: { ...r[id]!, ...patch } }));

  return (
    <Modal isOpen onClose={onClose} title={`Write off · ${request.requestId}`} width={640}>
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          setFormError(null);
          const lines: WriteOffLineInput[] = [];
          for (const l of open) {
            const row = rows[l.itemId]!;
            if (!row.quantity || row.quantity === "0") continue;
            const n = Number(row.quantity);
            const max = qty(l.outstanding);
            if (!Number.isInteger(n) || n < 1 || n > max) {
              return setFormError(`${l.name}: write off between 0 and ${max}.`);
            }
            lines.push({ itemId: l.itemId, quantity: n, outcome: row.outcome, note: row.note });
          }
          if (lines.length === 0) return setFormError("Enter a quantity for at least one item.");
          const r = await action.run(lines);
          if (r) onDone(r);
        }}
      >
        <Banner tone="info">
          Write-offs are final. Each unit lowers both checked-out and on-hand stock. If an item
          turns up later, bring it back in through a purchase-order receipt.
        </Banner>
        {open.length === 0 ? (
          <p style={{ margin: 0 }}>Nothing is outstanding on this request.</p>
        ) : (
          <Table minWidth={560}>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th align="right">Outstanding</Th>
                <Th align="right">Quantity</Th>
                <Th>Outcome</Th>
                <Th>Note</Th>
              </tr>
            </thead>
            <tbody>
              {open.map((l) => {
                const row = rows[l.itemId]!;
                return (
                  <tr key={l.itemId}>
                    <Td>{l.name}</Td>
                    <Td align="right" muted>
                      {l.outstanding}
                    </Td>
                    <Td align="right">
                      <Input
                        aria-label={`Write-off quantity for ${l.name}`}
                        type="number"
                        min={0}
                        max={qty(l.outstanding)}
                        step={1}
                        value={row.quantity}
                        onChange={(e) => set(l.itemId, { quantity: e.target.value })}
                        style={{ width: "5rem" }}
                      />
                    </Td>
                    <Td>
                      <Select
                        aria-label={`Outcome for ${l.name}`}
                        value={row.outcome}
                        onChange={(e) =>
                          set(l.itemId, { outcome: e.target.value as "LOST" | "DAMAGED" })
                        }
                        options={[
                          { value: "LOST", label: "Lost" },
                          { value: "DAMAGED", label: "Damaged" },
                        ]}
                      />
                    </Td>
                    <Td>
                      <Input
                        aria-label={`Note for ${l.name}`}
                        maxLength={500}
                        value={row.note}
                        placeholder="Optional"
                        onChange={(e) => set(l.itemId, { note: e.target.value })}
                      />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        {(formError ?? action.error) && <Banner>{formError ?? action.error}</Banner>}
        <Actions onCancel={onClose} submitLabel="Write off" busy={action.busy} variant="danger" />
      </form>
    </Modal>
  );
}

function ReconcileDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (res: { itemsAdjusted: number; requestsUnstuck: number }) => void;
}) {
  const action = useAction(reconcileInventory);
  return (
    <Modal isOpen onClose={onClose} title="Reconcile checked-out stock">
      <form
        style={form}
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await action.run();
          if (r) onDone(r);
        }}
      >
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5 }}>
          Requests stuck in <strong>Approving</strong> for over 5 minutes go back to Pending, and
          every item&apos;s checked-out count is recomputed from open requests. Run this when no
          approvals are in progress.
        </p>
        {action.error && <Banner>{action.error}</Banner>}
        <Actions onCancel={onClose} submitLabel="Reconcile now" busy={action.busy} />
      </form>
    </Modal>
  );
}
