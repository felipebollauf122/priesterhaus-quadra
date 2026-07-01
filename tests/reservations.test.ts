import { describe, it, expect } from "vitest";
import { criarReservaPendente, confirmarReservaPorPagamento } from "@/lib/reservations";

const fakeDbOk = {
  from() {
    return {
      update: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ lt: async () => ({ data: null }) }) }) }) }),
      insert() {
        return { select() { return { single: async () => ({ data: { id: "abc" }, error: null }) }; } };
      },
    };
  },
} as any;

describe("criarReservaPendente validation", () => {
  it("rejects an invalid slot before touching the db", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 11, nome: "X", telefone: "47984453086" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: false, erro: "slot_invalido" });
  });
  it("rejects an invalid phone", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 17, nome: "X", telefone: "123" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: false, erro: "telefone_invalido" });
  });
  it("inserts a pending reservation when valid", async () => {
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 17, nome: "X", telefone: "47984453086" },
      fakeDbOk,
    );
    expect(r).toEqual({ ok: true, id: "abc" });
  });
});

describe("confirmarReservaPorPagamento idempotency", () => {
  it("only counts once when the row transitions (idempotent confirm)", async () => {
    let counted = 0;
    const fake = {
      from(table: string) {
        if (table === "reservas") {
          return {
            select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "r1", status: "pendente", telefone: "47984453086", nome: "X", valor_centavos: 5000, data: "2026-07-04" } }) }) }),
            update: () => ({ eq: () => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: "r1" } }) }) }) }) }),
          };
        }
        // clientes
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
          insert: async () => { counted++; return { data: null }; },
        };
      },
    } as any;
    await confirmarReservaPorPagamento({ reservaId: "r1" }, fake);
    expect(counted).toBe(1);
  });
});
