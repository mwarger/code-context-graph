export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type TicketPriority = "low" | "medium" | "high" | "urgent";

const ALLOWED: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress", "closed"],
  in_progress: ["resolved", "open", "closed"],
  resolved: ["closed", "in_progress"],
  closed: ["open"],
};

/** Domain rule: which status transitions are legal. */
export function isAllowedStatusTransition(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  if (from === to) return true;
  return ALLOWED[from]?.includes(to) ?? false;
}

export function statusLabel(status: TicketStatus): string {
  switch (status) {
    case "open":
      return "Open";
    case "in_progress":
      return "In progress";
    case "resolved":
      return "Resolved";
    case "closed":
      return "Closed";
  }
}

/** Display tokens used by TicketStatusBadge — intentional demo surface. */
export function statusTone(status: TicketStatus): {
  bg: string;
  fg: string;
  border: string;
} {
  switch (status) {
    case "open":
      return { bg: "#dbeafe", fg: "#1e40af", border: "#93c5fd" };
    case "in_progress":
      return { bg: "#fef3c7", fg: "#92400e", border: "#fcd34d" };
    case "resolved":
      // Intentionally low-contrast in default theme — T1 benchmark surface.
      return { bg: "#d1fae5", fg: "#065f46", border: "#6ee7b7" };
    case "closed":
      return { bg: "#f3f4f6", fg: "#374151", border: "#d1d5db" };
  }
}

export function priorityRank(priority: TicketPriority): number {
  switch (priority) {
    case "urgent":
      return 0;
    case "high":
      return 1;
    case "medium":
      return 2;
    case "low":
      return 3;
  }
}

export function priorityLabel(priority: TicketPriority): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}
