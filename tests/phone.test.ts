import { describe, it, expect } from "vitest";
import { normalizePhone, formatPhone } from "@/lib/phone";

describe("phone", () => {
  it("strips formatting and keeps 11 digits", () => {
    expect(normalizePhone("(47) 98445-3086")).toBe("47984453086");
    expect(normalizePhone("47 98445 3086")).toBe("47984453086");
  });
  it("accepts 10-digit landline with DDD", () => {
    expect(normalizePhone("4733701234")).toBe("4733701234");
  });
  it("rejects too-short or too-long", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("470000000000000")).toBeNull();
  });
  it("strips the Brazil +55 country code (common when copied from WhatsApp)", () => {
    expect(normalizePhone("+55 47 98445-3086")).toBe("47984453086");
    expect(normalizePhone("5547984453086")).toBe("47984453086");
    expect(normalizePhone("554733701234")).toBe("4733701234");
  });
  it("formats an 11-digit mobile", () => {
    expect(formatPhone("47984453086")).toBe("(47) 98445-3086");
  });
});
