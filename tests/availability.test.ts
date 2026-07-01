import { describe, it, expect } from "vitest";
import { computeSlots } from "@/lib/availability";

describe("availability", () => {
  it("marks reserved and blocked slots as not free", () => {
    // 2026-07-01 Wednesday -> [17,18,19,20,21]
    const slots = computeSlots("2026-07-01", [19], [21]);
    expect(slots).toEqual([
      { hora: 17, livre: true },
      { hora: 18, livre: true },
      { hora: 19, livre: false, motivo: "reservado" },
      { hora: 20, livre: true },
      { hora: 21, livre: false, motivo: "bloqueado" },
    ]);
  });
});
