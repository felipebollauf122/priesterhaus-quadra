import { describe, it, expect } from "vitest";
import { criarReservaGrupo, criarReservaPendente, confirmarReservaPorPagamento } from "@/lib/reservations";

const QUADRA = { id: "quadra-1", nome: "Quadra", preco_hora_centavos: 5000, ativa: true };

/** DB base com quadras/horarios/config funcionando — só o que cada teste precisa é sobrescrito. */
function baseFakeDb(overrides: {
  reservas?: any;
  rpc?: (name: string, args: any) => Promise<{ data: any; error: any }>;
} = {}) {
  return {
    from(table: string) {
      if (table === "quadras") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({ single: async () => ({ data: QUADRA, error: null }) }),
              }),
            }),
          }),
        };
      }
      if (table === "horarios_funcionamento") {
        return { select: async () => ({ data: null, error: { message: "fallback" } }) }; // usa HORARIOS_PADRAO
      }
      if (table === "configuracoes_reserva") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), // usa padrão (1..4h)
        };
      }
      if (table === "reservas" && overrides.reservas) return overrides.reservas();
      throw new Error(`tabela não mockada neste teste: ${table}`);
    },
    rpc: overrides.rpc ?? (async () => {
      throw new Error("rpc não deveria ser chamado neste teste");
    }),
  } as any;
}

describe("criarReservaGrupo validation", () => {
  it("rejeita horários não contíguos sem tocar o banco", async () => {
    const dbQueQuebra = {
      from() { throw new Error("não deveria consultar o banco"); },
      rpc() { throw new Error("não deveria chamar rpc"); },
    } as any;
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17, 19], nome: "X", telefone: "47984453086" },
      dbQueQuebra,
    );
    expect(r).toEqual({ ok: false, erro: "horarios_nao_contiguos" });
  });

  it("rejeita horário fora do funcionamento", async () => {
    const db = baseFakeDb();
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [11], nome: "X", telefone: "47984453086" }, // quarta, abre 17h
      db,
    );
    expect(r).toEqual({ ok: false, erro: "slot_invalido" });
  });

  it("rejeita telefone inválido", async () => {
    const db = baseFakeDb();
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17], nome: "X", telefone: "123" },
      db,
    );
    expect(r).toEqual({ ok: false, erro: "telefone_invalido" });
  });

  it("cria reserva de 1 hora com sucesso (atalho de compatibilidade)", async () => {
    const db = baseFakeDb({
      rpc: async () => ({ data: "grupo-1", error: null }),
      reservas: () => ({
        select: () => ({ eq: async () => ({ data: [{ id: "linha-1" }] }) }),
      }),
    });
    const r = await criarReservaPendente(
      { data: "2026-07-01", hora: 17, nome: "X", telefone: "47984453086" },
      db,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.grupoId).toBe("grupo-1");
      expect(r.reservaIds).toEqual(["linha-1"]);
      expect(r.valorCentavos).toBe(5000);
    }
  });

  it("cria reserva de múltiplas horas contíguas somando o valor", async () => {
    const db = baseFakeDb({
      rpc: async (_name, args) => {
        expect([...args.p_horas].sort((a: number, b: number) => a - b)).toEqual([19, 20, 21]);
        return { data: "grupo-2", error: null };
      },
      reservas: () => ({
        select: () => ({ eq: async () => ({ data: [{ id: "l1" }, { id: "l2" }, { id: "l3" }] }) }),
      }),
    });
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [21, 19, 20], nome: "X", telefone: "47984453086" },
      db,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.valorCentavos).toBe(15000);
  });

  it("recusa quando o slot já está ocupado (conflito no banco)", async () => {
    const db = baseFakeDb({
      rpc: async () => ({
        data: null,
        error: { code: "23505", message: 'duplicate key value violates unique constraint "reservas_slot_ativo"' },
      }),
    });
    const r = await criarReservaGrupo(
      { data: "2026-07-01", horas: [17], nome: "X", telefone: "47984453086" },
      db,
    );
    expect(r).toEqual({ ok: false, erro: "slot_ocupado" });
  });
});

describe("confirmarReservaPorPagamento idempotency", () => {
  it("só conta uma vez quando as linhas do grupo transicionam (confirmação idempotente)", async () => {
    let contado = 0;
    const linhas = [
      { id: "r1", status: "pendente", telefone: "47984453086", nome: "X", valor_centavos: 5000, data: "2026-07-04" },
      { id: "r2", status: "pendente", telefone: "47984453086", nome: "X", valor_centavos: 5000, data: "2026-07-04" },
    ];
    const fake = {
      from(table: string) {
        if (table === "reservas") {
          return {
            select: () => ({ eq: async () => ({ data: linhas }) }),
            update: () => ({
              in: () => ({
                eq: () => ({
                  select: async () => ({ data: linhas.map((l) => ({ ...l, status: "confirmada" })) }),
                }),
              }),
            }),
          };
        }
        // clientes
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
          insert: async () => { contado++; return { data: null }; },
        };
      },
    } as any;
    await confirmarReservaPorPagamento({ grupoId: "grupo-x" }, fake);
    expect(contado).toBe(1);
  });
});
