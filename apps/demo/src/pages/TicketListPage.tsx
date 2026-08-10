import { useMemo, useState } from "react";
import { TicketList } from "../components/TicketList";
import { useTeams } from "../hooks/useTeams";
import { useTickets } from "../hooks/useTickets";
import type { TicketStatus } from "../lib/status";
import type { Id } from "../../convex/_generated/dataModel";

export function TicketListPage() {
  const teams = useTeams();
  const [teamId, setTeamId] = useState<Id<"teams"> | undefined>();
  const [status, setStatus] = useState<TicketStatus | "">("");
  const tickets = useTickets({
    teamId,
    status: status || undefined,
  });

  const subtitle = useMemo(() => {
    if (!teams) return "Loading teams…";
    return `${teams.length} teams · filterable list`;
  }, [teams]);

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Tickets</h1>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="filters">
          <label>
            Team
            <select
              value={teamId ?? ""}
              onChange={(e) =>
                setTeamId(
                  e.target.value ? (e.target.value as Id<"teams">) : undefined,
                )
              }
            >
              <option value="">All teams</option>
              {(teams ?? []).map((t: { _id: string; name: string }) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TicketStatus | "")}
            >
              <option value="">Any</option>
              <option value="open">Open</option>
              <option value="in_progress">In progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </label>
        </div>
      </header>

      {tickets === undefined ? (
        <p className="muted">Loading tickets…</p>
      ) : (
        <TicketList tickets={tickets as any} />
      )}
    </section>
  );
}
