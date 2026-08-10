import { describe, expect, it } from "vitest";
import {
  isAllowedStatusTransition,
  priorityRank,
  statusLabel,
  statusTone,
} from "./status";

describe("isAllowedStatusTransition", () => {
  it("allows open → in_progress", () => {
    expect(isAllowedStatusTransition("open", "in_progress")).toBe(true);
  });

  it("blocks open → resolved (must go through in_progress)", () => {
    expect(isAllowedStatusTransition("open", "resolved")).toBe(false);
  });

  it("allows closed → open reopening", () => {
    expect(isAllowedStatusTransition("closed", "open")).toBe(true);
  });
});

describe("status display helpers", () => {
  it("labels resolved status", () => {
    expect(statusLabel("resolved")).toBe("Resolved");
  });

  it("returns tone tokens for badges", () => {
    const tone = statusTone("open");
    expect(tone.bg).toBeTruthy();
    expect(tone.fg).toBeTruthy();
  });
});

describe("priorityRank", () => {
  it("orders urgent before low", () => {
    expect(priorityRank("urgent")).toBeLessThan(priorityRank("low"));
  });
});
