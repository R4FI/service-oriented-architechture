/** Shared UI for inventory requests, used by the worker and admin pages. */
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/app/Modal";
import { Pill } from "@/components/app/ui";
import {
  Banner,
  Button,
  Field,
  Input,
  Select,
  Table,
  Td,
  TextArea,
  Th,
} from "@/components/app/kit";
import { useAction, useApiQuery } from "@/components/app/kitHooks";
import { humanize } from "@/lib/format";
import {
  REQUESTABLE_ASSIGNMENT_STATUSES,
  createInventoryRequest,
  qty,
  requestStatusTone,
  type InventoryRequest,
  type RequestLine,
} from "@/lib/inventoryRequests";
import { listMaterial } from "@/lib/material";
import { listWorkersForPicker } from "@/lib/tasks";
import { listAllAssignments, listMyAssignments, type Assignment } from "@/lib/workerAssignments";

export function RequestStatusPill({ status }: { status: string }) {
  return <Pill tone={requestStatusTone(status)}>{humanize(status)}</Pill>;
}

const mono = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" } as const;

/** Per-item breakdown. Columns that are all zero (e.g. lost before any loss) are hidden. */
export function RequestLinesTable({ lines }: { lines: RequestLine[] }) {
  const show = (key: keyof RequestLine) => lines.some((l) => qty(l[key] as string) > 0);
  const cols: Array<[keyof RequestLine, string]> = [
    ["requested", "Requested"],
    ["issued", "Issued"],
    ["returned", "Returned"],
    ["lost", "Lost"],
    ["damaged", "Damaged"],
    ["outstanding", "Outstanding"],
  ];
  const visible = cols.filter(([k]) => k === "requested" || show(k));
  return (
    <Table minWidth={420}>
      <thead>
        <tr>
          <Th>Item</Th>
          {visible.map(([k, label]) => (
            <Th key={k} align="right">
              {label}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.itemId}>
            <Td>
              <div style={{ fontWeight: 500 }}>{l.name}</div>
              <div style={{ ...mono, fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
                {l.sku}
              </div>
            </Td>
            {visible.map(([k]) => (
              <Td
                key={k}
                align="right"
                style={
                  k === "outstanding" && qty(l.outstanding) > 0
                    ? { fontWeight: 600 }
                    : (k === "lost" || k === "damaged") && qty(l[k]) > 0
                      ? { color: "hsl(var(--danger))" }
                      : {}
                }
              >
                {l[k] as string}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/* ------------------------------------------------------------------------------------------ */

interface DraftLine {
  key: number;
  itemId: string;
  quantity: string;
}

let draftKey = 0;
const newLine = (itemId = ""): DraftLine => ({ key: ++draftKey, itemId, quantity: "1" });

/**
 * Create a request. Workers pick from their own ACCEPTED / IN_PROGRESS assignments; admins pick a
 * worker first (the backend requires `workerId` for admins), then one of that worker's assignments.
 */
export function NewRequestModal({
  mode,
  assignment: fixedAssignment,
  initialItemId,
  onClose,
  onCreated,
}: {
  mode: "worker" | "admin";
  /** Locks the request to this assignment (e.g. opened from an assignment card). */
  assignment?: Pick<Assignment, "assignmentId" | "workOrderTitle" | "projectName">;
  initialItemId?: number;
  onClose: () => void;
  onCreated: (request: InventoryRequest) => void;
}) {
  const [workerId, setWorkerId] = useState("");
  const [assignmentId, setAssignmentId] = useState(fixedAssignment?.assignmentId ?? "");
  const [lines, setLines] = useState<DraftLine[]>([
    newLine(initialItemId ? String(initialItemId) : ""),
  ]);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const workers = useApiQuery(
    (signal) => (mode === "admin" ? listWorkersForPicker(signal) : Promise.resolve([])),
    [mode],
  );

  const assignments = useApiQuery(
    async (signal) => {
      if (fixedAssignment) return [];
      if (mode === "admin") {
        if (!workerId) return [];
        const res = await listAllAssignments({ workerId, page: 1, pageSize: 100 }, signal);
        return res.items;
      }
      const res = await listMyAssignments({ page: 1, pageSize: 100 }, signal);
      return res.items;
    },
    [mode, workerId, fixedAssignment?.assignmentId],
  );
  const eligible = useMemo(
    () => (assignments.data ?? []).filter((a) => REQUESTABLE_ASSIGNMENT_STATUSES.has(a.status)),
    [assignments.data],
  );

  const materials = useApiQuery(
    (signal) => listMaterial({ sortBy: "SKU", page: 1, limit: 200 }, signal),
    [],
  );
  const items = materials.data?.items ?? [];

  const action = useAction(createInventoryRequest);

  const update = (key: number, patch: Partial<DraftLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (mode === "admin" && !workerId) return setFormError("Choose a worker.");
    if (!assignmentId) return setFormError("Choose an assignment.");
    const picked = lines.filter((l) => l.itemId);
    if (picked.length === 0) return setFormError("Add at least one item.");
    const ids = picked.map((l) => l.itemId);
    if (new Set(ids).size !== ids.length) return setFormError("Each item may appear only once.");
    for (const l of picked) {
      const n = Number(l.quantity);
      if (!Number.isInteger(n) || n < 1) {
        return setFormError("Quantities must be whole numbers of at least 1.");
      }
    }
    const created = await action.run({
      assignmentId,
      lines: picked.map((l) => ({ itemId: Number(l.itemId), quantity: Number(l.quantity) })),
      note,
      ...(mode === "admin" ? { workerId } : {}),
    });
    if (created) onCreated(created);
  };

  const assignmentLabel = (a: Assignment) =>
    `${a.workOrderTitle} · ${a.projectName} (${humanize(a.status)})`;

  const error = formError ?? action.error;

  return (
    <Modal isOpen onClose={onClose} title="Request materials" width={620}>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {mode === "admin" && (
          <Field label="Worker" htmlFor="req-worker" required>
            <Select
              id="req-worker"
              value={workerId}
              disabled={workers.loading}
              onChange={(e) => {
                setWorkerId(e.target.value);
                setAssignmentId("");
              }}
              style={{ width: "100%" }}
              options={[
                { value: "", label: workers.loading ? "Loading workers…" : "Choose a worker" },
                ...(workers.data ?? []).map((w) => ({
                  value: w.workerId,
                  label: `${w.name} (${w.workerId})`,
                })),
              ]}
            />
          </Field>
        )}

        <Field
          label="Assignment"
          htmlFor="req-assignment"
          required
          hint={
            fixedAssignment
              ? undefined
              : "Only accepted or in-progress assignments can receive materials."
          }
        >
          {fixedAssignment ? (
            <div style={{ fontSize: "0.875rem" }}>
              <strong>{fixedAssignment.workOrderTitle}</strong> · {fixedAssignment.projectName}
            </div>
          ) : (
            <Select
              id="req-assignment"
              value={assignmentId}
              disabled={assignments.loading || (mode === "admin" && !workerId)}
              onChange={(e) => setAssignmentId(e.target.value)}
              style={{ width: "100%" }}
              options={[
                {
                  value: "",
                  label:
                    mode === "admin" && !workerId
                      ? "Choose a worker first"
                      : assignments.loading
                        ? "Loading assignments…"
                        : eligible.length
                          ? "Choose an assignment"
                          : "No accepted or in-progress assignments",
                },
                ...eligible.map((a) => ({ value: a.assignmentId, label: assignmentLabel(a) })),
              ]}
            />
          )}
          {assignments.error && <Banner>{assignments.error}</Banner>}
        </Field>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <span style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
            Items<span style={{ color: "hsl(var(--danger))" }}> *</span>
          </span>
          {materials.error && <Banner>Couldn&apos;t load items: {materials.error}</Banner>}
          {lines.map((l, i) => {
            const chosen = items.find((it) => String(it.id) === l.itemId);
            return (
              <div key={l.key} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <Select
                  aria-label={`Item ${i + 1}`}
                  value={l.itemId}
                  disabled={materials.loading}
                  onChange={(e) => update(l.key, { itemId: e.target.value })}
                  style={{ flex: 1, minWidth: 0 }}
                  options={[
                    { value: "", label: materials.loading ? "Loading items…" : "Choose an item" },
                    ...items.map((it) => ({
                      value: String(it.id),
                      label: `${it.name} (${it.sku}) · ${it.available} available`,
                    })),
                  ]}
                />
                <Input
                  aria-label={`Quantity ${i + 1}`}
                  type="number"
                  min={1}
                  step={1}
                  value={l.quantity}
                  onChange={(e) => update(l.key, { quantity: e.target.value })}
                  style={{ width: "6rem" }}
                  title={chosen ? `${chosen.available} available` : undefined}
                />
                <Button
                  aria-label={`Remove item ${i + 1}`}
                  variant="ghost"
                  size="sm"
                  disabled={lines.length === 1}
                  icon={<Trash2 size={14} />}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                />
              </div>
            );
          })}
          <div>
            <Button
              size="sm"
              icon={<Plus size={14} />}
              disabled={lines.length >= 50}
              onClick={() => setLines((ls) => [...ls, newLine()])}
            >
              Add item
            </Button>
          </div>
        </div>

        <Field label="Note" htmlFor="req-note" hint="Optional, up to 500 characters">
          <TextArea
            id="req-note"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {error && <Banner>{error}</Banner>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={action.busy}>
            Submit request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
