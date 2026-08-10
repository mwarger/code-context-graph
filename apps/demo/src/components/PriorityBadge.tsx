import { priorityLabel, type TicketPriority } from "../lib/status";

const TONES: Record<TicketPriority, { bg: string; fg: string }> = {
  low: { bg: "#f3f4f6", fg: "#4b5563" },
  medium: { bg: "#e0e7ff", fg: "#3730a3" },
  high: { bg: "#ffedd5", fg: "#9a3412" },
  urgent: { bg: "#fee2e2", fg: "#991b1b" },
};

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const tone = TONES[priority];
  return (
    <span
      data-testid="priority-badge"
      style={{
        padding: "2px 8px",
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 600,
        background: tone.bg,
        color: tone.fg,
      }}
    >
      {priorityLabel(priority)}
    </span>
  );
}
