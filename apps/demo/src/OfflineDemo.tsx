import { useMemo, useState } from "react";
import { CommentList } from "./components/CommentList";
import { PriorityBadge } from "./components/PriorityBadge";
import { StatusSelect } from "./components/StatusSelect";
import { TicketList } from "./components/TicketList";
import { TicketStatusBadge } from "./components/TicketStatusBadge";
import { UserAvatar } from "./components/UserAvatar";
import type { TicketStatus } from "./lib/status";

/**
 * Offline stand-in so the UI is demoable without Convex cloud.
 * Live data path uses Convex hooks + api.* (what the graph extracts).
 */
const SEED_TICKETS = [
  {
    _id: "t1",
    title: "Status badge hard to read on dark theme",
    status: "open" as TicketStatus,
    priority: "medium" as const,
    updatedAt: Date.now() - 3_600_000,
    description:
      "The resolved status uses a low-contrast green. Agents often land here first.",
  },
  {
    _id: "t2",
    title: "Cannot reassign ticket across teams",
    status: "in_progress" as TicketStatus,
    priority: "high" as const,
    updatedAt: Date.now() - 7_200_000,
    description: "Assignment mutation should validate team membership.",
  },
  {
    _id: "t3",
    title: "Export audit trail CSV",
    status: "resolved" as TicketStatus,
    priority: "low" as const,
    updatedAt: Date.now() - 86_400_000,
    description: "Operators want status change history export.",
  },
];

export function OfflineDemo() {
  const [selected, setSelected] = useState(SEED_TICKETS[0]!);
  const [status, setStatus] = useState<TicketStatus>(selected.status);
  const tickets = useMemo(
    () => SEED_TICKETS.map((t) => (t._id === selected._id ? { ...t, status } : t)),
    [selected._id, status],
  );

  return (
    <div className="app">
      <nav className="topnav">
        <span className="brand">TinyDesk</span>
        <span className="nav-note muted">
          offline demo · set VITE_CONVEX_URL for live Convex
        </span>
      </nav>
      <main className="main offline-grid">
        <section>
          <header className="page-header">
            <div>
              <h1>Tickets</h1>
              <p className="muted">Static seed data (offline mode)</p>
            </div>
          </header>
          <div
            onClick={(e) => {
              const a = (e.target as HTMLElement).closest("a");
              if (!a) return;
              e.preventDefault();
              const id = a.getAttribute("href")?.split("/").pop();
              const t = SEED_TICKETS.find((x) => x._id === id);
              if (t) {
                setSelected(t);
                setStatus(t.status);
              }
            }}
          >
            <TicketList tickets={tickets} />
          </div>
        </section>
        <section>
          <header className="page-header">
            <div>
              <h1>{selected.title}</h1>
              <p className="muted">Detail surface for status display demos</p>
            </div>
            <div className="ticket-meta">
              <TicketStatusBadge status={status} />
              <PriorityBadge priority={selected.priority} />
            </div>
          </header>
          <p className="ticket-description">{selected.description}</p>
          <div className="card">
            <h2>Status</h2>
            <StatusSelect value={status} onChange={setStatus} />
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h2>Comments</h2>
            <CommentList
              rows={[
                {
                  comment: {
                    _id: "c1",
                    body: "Customers on dark mode miss the status entirely.",
                    createdAt: Date.now() - 2_000_000,
                  },
                  author: {
                    _id: "u1",
                    name: "Bob Rivera",
                    avatarColor: "#10b981",
                  },
                },
                {
                  comment: {
                    _id: "c2",
                    body: "Will adjust TicketStatusBadge contrast tokens.",
                    createdAt: Date.now() - 1_000_000,
                  },
                  author: {
                    _id: "u2",
                    name: "Alice Chen",
                    avatarColor: "#3b82f6",
                  },
                },
              ]}
            />
            <div style={{ marginTop: 12, displayItems: "center", gap: 8, display: "flex" }}>
              <UserAvatar name="Alice Chen" color="#3b82f6" />
              <span className="muted">Assignee preview</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
