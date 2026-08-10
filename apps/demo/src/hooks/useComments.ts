import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export function useComments(ticketId: Id<"tickets"> | undefined) {
  return useQuery(
    api.comments.listByTicket,
    ticketId ? { ticketId } : "skip",
  );
}
