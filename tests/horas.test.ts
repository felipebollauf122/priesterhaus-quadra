import { describe, it, expect } from "vitest";
import { somaCentavos, formatFaixaHoras, saoContiguas, gerarCodigoReserva } from "@/lib/horas";

describe("horas", () => {
  it("soma o total em centavos", () => {
    expect(somaCentavos([19, 20, 21], 5000)).toBe(15000);
    expect(somaCentavos([19], 5000)).toBe(5000);
  });
  it("detecta horas contíguas", () => {
    expect(saoContiguas([19, 20, 21])).toBe(true);
    expect(saoContiguas([19, 21])).toBe(false);
    expect(saoContiguas([19])).toBe(true);
  });
  it("formata faixa contígua como intervalo", () => {
    expect(formatFaixaHoras([19, 20, 21])).toBe("19:00–22:00");
    expect(formatFaixaHoras([11])).toBe("11:00–12:00");
  });
  it("formata horas separadas como lista", () => {
    expect(formatFaixaHoras([19, 21])).toBe("19:00, 21:00");
  });
  it("ordena antes de formatar", () => {
    expect(formatFaixaHoras([21, 19, 20])).toBe("19:00–22:00");
  });
  it("gera código de 6 caracteres sem ambiguidade (0/O, 1/I)", () => {
    const c = gerarCodigoReserva();
    expect(c).toHaveLength(6);
    expect(c).not.toMatch(/[01OI]/);
  });
});
