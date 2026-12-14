import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, PackagePlus, X } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { Modal } from "@/components/app/Modal";
import { Panel, Segmented } from "@/components/app/ui";
import {
  Banner,
  Button,
  EmptyState,
  LoadingState,
  PageBody,
  Pager,
  SectionHeader,
  StatCard,
  StatGrid,
  SubHeading,
  Table,
  Td,
  Th,
} from "@/components/app/kit";
import { pagerProps, useAction, useApiQuery } from "@/components/app/kitHooks";
import { NewRequestModal, RequestLinesTable, RequestStatusPill } from "@/components/app/requests";
import { useApiHeaders } from "@/hooks/useApiHeaders";
import { requireRole } from "@/lib/authGuards";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  canCancel,
  cancelInventoryRequest,
  listMyCheckedOut,
  listMyRequests,
  type InventoryRequest,
  type RequestStatus,
} from "@/lib/inventoryRequests";
import { isMissingWorkerProfile } from "@/lib/workerAssignments";

export const Route = createFileRoute("/_authed/my-requests")({
  beforeLoad: requireRole("WORKER"),
  head: () => ({ meta: [{ title: "My Material Requests — Structura" }] }),
  component: MyRequests,
});

const PAGE_SIZE = 20;

const FILTERS: Array<{ label: string; value: RequestStatus | "" }> = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Issued", value: "ISSUED" },
  { label: "Partly returned", value: "PARTIALLY_RETURNED" },
  { label: "Returned", value: "RETURNED" },
  { label: "Closed with loss", value: "CLOSED_WITH_LOSS" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function MyRequests() {
  const { authInfo } = useApiHeaders();
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [page, setPage] = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [toCancel, setToCancel] = useState<InventoryRequest | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const requests = useApiQuery(
    (signal) => listMyRequests({ status, page, limit: PAGE_SIZE }, signal),
    [status, page],
  );
  const checkedOut = useApiQuery((signal) => listMyCheckedOut(signal), []);

  const reloadAll = () => {
    requests.reload();
    checkedOut.reload();
  };

  if (isMissingWorkerProfile(requests.error) || isMissingWorkerProfile(checkedOut.error)) {
    return (
      <>
        <PageHeader section="Work" title="My Requests" />
        <PageBody>
          <Panel>
            <div style={{ display: "flex", gap: "0.75rem", padding: "1rem" }}>
              <AlertCircle style={{ width: "1.25rem", height: "1.25rem", flexShrink: 0 }} />
              <div style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>
                <p style={{ margin: "0 0 0.25rem", fontWeight: 600 }}>
                  Your account isn&apos;t linked to a worker profile yet
                </p>
                <p style={{ margin: 0, color: "hsl(var(--muted-foreground))" }}>
                  Material requests are tied to a worker profile. Ask your administrator to link one
                  to <strong>{authInfo?.email}</strong>, then sign out and back in.
                </p>
              </div>
            </div>
          </Panel>
        </PageBody>
      </>
    );
  }

  const list = requests.data?.requests ?? [];
  const held = checkedOut.data?.items ?? [];

  return (
    <>
      <PageHeader section="Work" title="My Requests" />
      <PageBody>
        <SectionHeader
          title="Material requests"
          description="Ask for stock for an accepted or in-progress job. An admin approves and issues it, then records what you bring back."
          actions={
            <Button
              variant="primary"
              icon={<PackagePlus size={16} />}
              onClick={() => {
                setNotice(null);
                setShowNew(true);
              }}
            >
              New request
            </Button>
          }
        />

        {notice && (
          <Banner tone="success" onDismiss={() => setNotice(null)}>
            {notice}
          </Banner>
        )}

        <StatGrid min={160}>
          <StatCard label="Items I hold" value={checkedOut.data ? held.length : "—"} />
          <StatCard label="Requests (this filter)" value={requests.data?.pagination.total ?? "—"} />
        </StatGrid>

        <Panel>
          <div style={{ padding: "1rem" }}>
            <SubHeading>Checked out to me</SubHeading>
            {checkedOut.error && <Banner>{checkedOut.error}</Banner>}
            {checkedOut.loading && !checkedOut.data ? (
              <LoadingState />
            ) : held.length === 0 ? (
              <p style={{ margin: 0, fontSize: "0.875rem", color: "hsl(var(--muted-foreground))" }}>
                You don&apos;t hold any stock right now.
              </p>
            ) : (
              <Table minWidth={520}>
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th align="right">Quantity</Th>
                    <Th>From requests</Th>
                  </tr>
                </thead>
                <tbody>
                  {held.map((it) => (
                    <tr key={it.itemId}>
                      <Td>
                        <div style={{ fontWeight: 500 }}>{it.name}</div>
                        <code style={{ fontSize: "0.75rem" }}>{it.sku}</code>
                      </Td>
                      <Td align="right" style={{ fontWeight: 600 }}>
                        {it.quantity}
                      </Td>
                      <Td>
                        {it.requests.map((r) => (
                          <div key={r.requestId} style={{ fontSize: "0.8125rem" }}>
                            <code>{r.requestId}</code> · {r.quantity} since {formatDate(r.since)}
                          </div>
                        ))}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </Panel>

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

        {requests.error && <Banner>{requests.error}</Banner>}

        {requests.loading && !requests.data ? (
          <LoadingState label="Loading requests…" />
        ) : list.length === 0 && !requests.error ? (
          <Panel>
            <EmptyState title="No requests here">
              {status
                ? "Nothing with this status."
                : "Use “New request” to ask for materials for one of your jobs."}
            </EmptyState>
          </Panel>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {list.map((r) => (
              <Panel key={r.requestId}>
                <div
                  style={{
                    padding: "1rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.75rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "1rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        <code>{r.requestId}</code>
                      </div>
                      <div
                        style={{
                          fontSize: "0.8125rem",
                          color: "hsl(var(--muted-foreground))",
                        }}
                      >
                        Work order <code>{r.workOrderId}</code> · requested{" "}
                        {formatDateTime(r.createdAt)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <RequestStatusPill status={r.status} />
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<X size={14} />}
                        disabled={!canCancel(r)}
                        title={canCancel(r) ? undefined : "Only pending requests can be cancelled"}
                        onClick={() => setToCancel(r)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                  <RequestLinesTable lines={r.lines} />
                  {(r.note || r.decisionNote) && (
                    <div style={{ fontSize: "0.8125rem", lineHeight: 1.5 }}>
                      {r.note && (
                        <div>
                          <strong>My note:</strong> {r.note}
                        </div>
                      )}
                      {r.decisionNote && (
                        <div>
                          <strong>Admin:</strong> {r.decisionNote}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Panel>
            ))}
          </div>
        )}

        {requests.data && <Pager {...pagerProps(requests.data.pagination)} onPage={setPage} />}
      </PageBody>

      {showNew && (
        <NewRequestModal
          mode="worker"
          onClose={() => setShowNew(false)}
          onCreated={(r) => {
            setShowNew(false);
            setNotice(`Request ${r.requestId} submitted. An admin will review it.`);
            reloadAll();
          }}
        />
      )}

      {toCancel && (
        <CancelDialog
          request={toCancel}
          onClose={() => setToCancel(null)}
          onDone={(r) => {
            setToCancel(null);
            setNotice(`Request ${r.requestId} cancelled.`);
            reloadAll();
          }}
        />
      )}
    </>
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
  const action = useAction(cancelInventoryRequest);
  return (
    <Modal isOpen onClose={onClose} title="Cancel request">
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <p style={{ margin: 0, fontSize: "0.875rem" }}>
          Withdraw request <code>{request.requestId}</code>? This can&apos;t be undone.
        </p>
        {action.error && <Banner>{action.error}</Banner>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <Button onClick={onClose}>Keep it</Button>
          <Button
            variant="danger"
            busy={action.busy}
            onClick={async () => {
              const r = await action.run(request.requestId);
              if (r) onDone(r);
            }}
          >
            Cancel request
          </Button>
        </div>
      </div>
    </Modal>
  );
}
