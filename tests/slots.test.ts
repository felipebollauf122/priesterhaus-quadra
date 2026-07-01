import { describe, it, expect } from "vitest";
import { slotsForDate, isValidSlot } from "@/lib/slots";

describe("slots", () => {
  it("weekday hours are 17..21", () => {
    // 2026-07-01 is Wednesday
    expect(slotsForDate("2026-07-01")).toEqual([17, 18, 19, 20, 21]);
  });
  it("weekend hours are 11..21", () => {
    // 2026-07-04 is Saturday
    expect(slotsForDate("2026-07-04")).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ]);
  });
  it("validates slot membership", () => {
    expect(isValidSlot("2026-07-01", 17)).toBe(true);
    expect(isValidSlot("2026-07-01", 11)).toBe(false); // weekday, too early
    expect(isValidSlot("2026-07-01", 22)).toBe(false); // closing hour, no slot
  });
});
