import { describe, it, expect } from "vitest";
import { PRECO_HORA_CENTAVOS, formatBRL } from "@/lib/money";

describe("money", () => {
  it("price is 5000 centavos", () => {
    expect(PRECO_HORA_CENTAVOS).toBe(5000);
  });
  it("formats centavos as BRL", () => {
    expect(formatBRL(5000).replace(/ /g, " ")).toBe("R$ 50,00");
    expect(formatBRL(0).replace(/ /g, " ")).toBe("R$ 0,00");
    expect(formatBRL(12345).replace(/ /g, " ")).toBe("R$ 123,45");
  });
});
