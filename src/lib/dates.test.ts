import { describe, it, expect } from "vitest";
import { dueStatus, isDueThisWeek, formatDue, startOfWeek, DUE_SOON_HOURS } from "./dates";

const NOW = new Date("2026-06-10T12:00:00");

describe("dueStatus", () => {
  it("returns none for missing/invalid dates", () => {
    expect(dueStatus(null, NOW)).toBe("none");
    expect(dueStatus(undefined, NOW)).toBe("none");
    expect(dueStatus("garbage", NOW)).toBe("none");
  });

  it("flags overdue for any past date", () => {
    expect(dueStatus(new Date("2026-06-10T11:59:59"), NOW)).toBe("overdue");
    expect(dueStatus(new Date("2020-01-01"), NOW)).toBe("overdue");
  });

  it("flags due-soon inside the 48h window", () => {
    expect(dueStatus(new Date("2026-06-10T13:00:00"), NOW)).toBe("due-soon");
    const edge = new Date(NOW.getTime() + DUE_SOON_HOURS * 3600 * 1000);
    expect(dueStatus(edge, NOW)).toBe("due-soon");
  });

  it("flags scheduled beyond the window", () => {
    expect(dueStatus(new Date("2026-06-20T12:00:00"), NOW)).toBe("scheduled");
  });
});

describe("isDueThisWeek", () => {
  it("uses a Monday-start week", () => {
    // 2026-06-10 is a Wednesday; week = Mon 8th .. Sun 14th.
    expect(startOfWeek(NOW).getDate()).toBe(8);
    expect(isDueThisWeek(new Date("2026-06-08T00:00:00"), NOW)).toBe(true);
    expect(isDueThisWeek(new Date("2026-06-14T23:59:59"), NOW)).toBe(true);
    expect(isDueThisWeek(new Date("2026-06-15T00:00:00"), NOW)).toBe(false);
    expect(isDueThisWeek(new Date("2026-06-07T23:59:59"), NOW)).toBe(false);
    expect(isDueThisWeek(null, NOW)).toBe(false);
  });
});

describe("formatDue", () => {
  it("uses relative words near today", () => {
    expect(formatDue(new Date("2026-06-10T17:00:00"), NOW)).toBe("Today");
    expect(formatDue(new Date("2026-06-11T09:00:00"), NOW)).toBe("Tomorrow");
    expect(formatDue(new Date("2026-06-09T09:00:00"), NOW)).toBe("Yesterday");
  });

  it("falls back to a compact date (with year only when different)", () => {
    expect(formatDue(new Date("2026-06-20T09:00:00"), NOW)).toBe("Jun 20");
    expect(formatDue(new Date("2027-01-02T09:00:00"), NOW)).toBe("Jan 2 2027");
  });
});
