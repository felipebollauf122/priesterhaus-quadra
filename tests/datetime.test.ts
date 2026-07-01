import { describe, it, expect } from "vitest";
import { weekdayOf, isWeekend, nextNDays, todayInSP } from "@/lib/datetime";

describe("datetime", () => {
  it("computes weekday for a known date", () => {
    // 2026-07-04 is a Saturday
    expect(weekdayOf("2026-07-04")).toBe(6);
    expect(isWeekend("2026-07-04")).toBe(true);
    // 2026-07-01 is a Wednesday
    expect(weekdayOf("2026-07-01")).toBe(3);
    expect(isWeekend("2026-07-01")).toBe(false);
  });
  it("lists next N days inclusive", () => {
    expect(nextNDays("2026-07-01", 3)).toEqual([
      "2026-07-01", "2026-07-02", "2026-07-03",
    ]);
  });
  it("gets SP calendar date near midnight UTC", () => {
    // 2026-07-02T02:00:00Z is still 2026-07-01 23:00 in SP (UTC-3)
    expect(todayInSP(new Date("2026-07-02T02:00:00Z"))).toBe("2026-07-01");
  });
});
