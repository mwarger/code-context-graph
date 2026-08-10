import { useMutation } from "convex/react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { CommentList } from "../components/CommentList";
import { PriorityBadge } from "../components/PriorityBadge";
import { StatusSelect } from "../components/StatusSelect";
import { TicketStatusBadge } from "../components/TicketStatusBadge";
import { UserAvatar } from "../components/UserAvatar";
import { useComments } from "../hooks/useComments";
import { useTicket } from "../hooks/useTicket";
import { useUsers } from "../hooks/useUsers";
import type { TicketStatus } from "../lib/status";

export function TicketDetailPage() {
  const { ticketId } = useParams();
  const id = ticketId as Id<"tickets"> | undefined;
  const data = useTicket(id);
  const comments = useComments(id);
  const users = useUsers();
  const updateStatus = useMutation(api.tickets.updateStatus);
  const assign = useMutation(api.tickets.assign);

  if (data === undefined) {
    return <p className="muted">Loading ticket…</p>;
  }
  if (data === null) {
    return (
      <p>
        Ticket not found. <Link to="/">Back to list</Link>
      </p>
    );
  }

  const { ticket, assignee, reporter, team, tags } = data as any;
  // Demo actor: first user (no real auth)
  const actorId = (users?.[0]?._id ?? reporter?._id) as Id<"users">;

  return (
    <section>
      <p>
        <Link to="/">← Tickets</Link>
      </p>
      <header className="page-header">
        <div>
          <h1>{ticket.title}</h1>
          <p className="muted">
            {team?.name ?? "Unknown team"} · updated{" "}
            {new Date(ticket.updatedAt).toLocaleString()}
          </p>
        </div>
        <div className="ticket-meta">
          <TicketStatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </header>

      <p className="ticket-description">{ticket.description}</p>

      <div className="detail-grid">
        <div className="card">
          <h2>Status</h2>
          <StatusSelect
            value={ticket.status}
            onChange={async (next: TicketStatus) => {
              if (!id || !actorId) return;
              try {
                await updateStatus({
                  ticketId: id,
                  status: next,
                  actorId,
                });
              } catch (e) {
                alert(e instanceof Error ? e.message : String(e));
              }
            }}
          />
        </div>
        <div className="card">
          <h2>People</h2>
          <div className="person-row">
            <span className="muted">Assignee</span>
            {assignee ? (
              <span className="person">
                <UserAvatar
                  name={assignee.name}
                  color={assignee.avatarColor}
                />
                {assignee.name}
              </span>
            ) : (
              <span className="muted">Unassigned</span>
            )}
          </div>
          <div className="person-row">
            <span className="muted">Reporter</span>
            {reporter ? (
              <span className="person">
                <UserAvatar name={reporter.name} color={reporter.avatarColor} />
                {reporter.name}
              </span>
            ) : null}
          </div>
          <label className="assign-label">
            Reassign
            <select
              value={assignee?._id ?? ""}
              onChange={async (e) => {
                if (!id || !actorId || !e.target.value) return;
                await assign({
                  ticketId: id,
                  assigneeId: e.target.value as Id<"users">,
                  actorId,
                });
              }}
            >
              <option value="" disabled>
                Choose user
              </option>
              {(users ?? []).map((u: any) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="card">
          <h2>Tags</h2>
          <div className="tag-row">
            {(tags ?? []).length === 0 && (
              <span className="muted">No tags</span>
            )}
            {(tags ?? []).map((t: any) => (
              <span
                key={t._id}
                className="tag"
                style={{ background: t.color + "22", borderColor: t.color }}
              >
                {t.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Comments</h2>
        <CommentList rows={(comments as any) ?? []} />
      </div>
    </section>
  );
}
