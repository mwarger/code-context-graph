import { Link } from "react-router-dom";
import type { TicketPriority, TicketStatus } from "../lib/status";
import { PriorityBadge } from "./PriorityBadge";
import { TicketStatusBadge } from "./TicketStatusBadge";

export type TicketListItem = {
  _id: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  updatedAt: number;
};

export function TicketList({ tickets }: { tickets: TicketListItem[] }) {
  if (tickets.length === 0) {
    return <p className="muted">No tickets match this filter.</p>;
  }

  return (
    <ul className="ticket-list">
      {tickets.map((t) => (
        <li key={t._id} className="ticket-row">
          <div className="ticket-row-main">
            <Link to={`/tickets/${t._id}`} className="ticket-title">
              {t.title}
            </Link>
            <div className="ticket-meta">
              <TicketStatusBadge status={t.status} size="sm" />
              <PriorityBadge priority={t.priority} />
            </div>
          </div>
          <time className="muted" dateTime={new Date(t.updatedAt).toISOString()}>
            {new Date(t.updatedAt).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  );
}
