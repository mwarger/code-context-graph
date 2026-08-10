import {
  statusLabel,
  statusTone,
  type TicketStatus,
} from "../lib/status";

type Props = {
  status: TicketStatus;
  /** Optional size for list vs detail */
  size?: "sm" | "md";
};

/**
 * Primary UI surface for ticket status display.
 * Benchmark T1: "change how ticket status is displayed" lands here.
 */
export function TicketStatusBadge({ status, size = "md" }: Props) {
  const tone = statusTone(status);
  const pad = size === "sm" ? "2px 8px" : "4px 10px";
  const fontSize = size === "sm" ? 12 : 13;

  return (
    <span
      data-testid="ticket-status-badge"
      data-status={status}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: pad,
        borderRadius: 999,
        fontSize,
        fontWeight: 600,
        letterSpacing: 0.2,
        background: tone.bg,
        color: tone.fg,
        border: `1px solid ${tone.border}`,
        textTransform: "none",
      }}
    >
      <span
        aria-hidden
        style={{
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: tone.fg,
          opacity: 0.85,
        }}
      />
      {statusLabel(status)}
    </span>
  );
}
