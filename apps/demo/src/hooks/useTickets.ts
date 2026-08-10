import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { TicketStatus } from "../lib/status";

export function useTickets(opts?: {
  teamId?: Id<"teams">;
  status?: TicketStatus;
}) {
  return useQuery(api.tickets.list, {
    teamId: opts?.teamId,
    status: opts?.status,
  });
}
