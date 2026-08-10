import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export function useTicket(ticketId: Id<"tickets"> | undefined) {
  return useQuery(
    api.tickets.getById,
    ticketId ? { ticketId } : "skip",
  );
}
