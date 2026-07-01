import { describe, it, expect } from "vitest";
import { criarReservaPendente } from "@/lib/reservations";

const fakeDbOk = {
  from() {
    return {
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
