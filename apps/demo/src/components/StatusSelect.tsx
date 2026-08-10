import {
  isAllowedStatusTransition,
  statusLabel,
  type TicketStatus,
} from "../lib/status";

const ALL: TicketStatus[] = ["open", "in_progress", "resolved", "closed"];

type Props = {
  value: TicketStatus;
  onChange: (next: TicketStatus) => void;
  disabled?: boolean;
};

/**
 * UI control for status changes. Illegal transitions are disabled in the
 * select — domain rule lives in isAllowedStatusTransition (shared with API).
 */
export function StatusSelect({ value, onChange, disabled }: Props) {
  return (
    <select
      data-testid="status-select"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as TicketStatus)}
    >
      {ALL.map((s) => {
        const allowed = isAllowedStatusTransition(value, s);
        return (
          <option key={s} value={s} disabled={!allowed}>
            {statusLabel(s)}
            {!allowed ? " (not allowed)" : ""}
          </option>
        );
      })}
    </select>
  );
}
