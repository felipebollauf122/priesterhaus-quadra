import { supabaseAdmin } from "@/lib/supabase/server";
import { isValidSlot } from "@/lib/slots";
import { normalizePhone } from "@/lib/phone";
import { PRECO_HORA_CENTAVOS } from "@/lib/money";
import { registrarReservaConfirmada } from "@/lib/customers";

export const HOLD_MINUTES = 10;

type CriarInput = {
  data: string; hora: number; nome: string; telefone: string; tipoJogo?: string;
};

export async function criarReservaPendente(
  input: CriarInput,
  db = supabaseAdmin(),
): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  if (!isValidSlot(input.data, input.hora)) return { ok: false, erro: "slot_invalido" };
  const tel = normalizePhone(input.telefone);
  if (!tel) return { ok: false, erro: "telefone_invalido" };
  if (!input.nome?.trim()) return { ok: false, erro: "nome_obrigatorio" };

  const expira = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();

  // Sweep expired-but-unswept holds for this slot so a lapsed hold doesn't
  // falsely block a new booking via the partial unique index.
  await db.from("reservas")
    .update({ status: "expirada" })
    .eq("status", "pendente")
    .eq("data", input.data)
    .eq("hora_inicio", input.hora)
    .lt("expira_em", new Date().toISOString());

  const { data, error } = await db
    .from("reservas")
    .insert({
      data: input.data, hora_inicio: input.hora, nome: input.nome.trim(),
      telefone: tel, tipo_jogo: input.tipoJogo ?? null,
      status: "pendente", valor_centavos: PRECO_HORA_CENTAVOS, expira_em: expira,
    })
    .select("id")
    .single();

  if (error) {
    // 23505 = unique_violation -> slot already held/confirmed
    if ((error as any).code === "23505") return { ok: false, erro: "slot_ocupado" };
    return { ok: false, erro: "erro_interno" };
  }
  return { ok: true, id: data.id };
}

export async function confirmarReservaPorPagamento(
  ref: { reservaId?: string; pagamentoId?: string },
  db = supabaseAdmin(),
): Promise<void> {
  const query = db.from("reservas").select("id, status, telefone, nome, valor_centavos, data");
  const { data: r } = ref.reservaId
    ? await query.eq("id", ref.reservaId).maybeSingle()
    : await query.eq("pagamento_id", ref.pagamentoId).maybeSingle();
  if (!r) return;

  // Atomic, idempotent transition: only the call that flips pendente->confirmada
  // proceeds to count the reservation, so duplicate webhooks can't double-count.
  const { data: updated } = await db
    .from("reservas")
    .update({ status: "confirmada" })
    .eq("id", r.id)
    .eq("status", "pendente")
    .select("id")
    .maybeSingle();
  if (!updated) return; // someone else already confirmed → do NOT double-count
  await registrarReservaConfirmada(r.telefone, r.nome, r.valor_centavos, r.data, db);
}
