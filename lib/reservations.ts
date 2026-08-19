import { supabaseAdmin } from "@/lib/supabase/server";
import { isValidSlot } from "@/lib/slots";
import { normalizePhone } from "@/lib/phone";
import { registrarReservaConfirmada } from "@/lib/customers";
import { getQuadraAtiva } from "@/lib/quadras";
import { getHorariosFuncionamento } from "@/lib/horarios";
import { getConfiguracaoReserva } from "@/lib/configuracoes";
import { somaCentavos, saoContiguas, gerarCodigoReserva } from "@/lib/horas";
import { notificarNovaVenda, notificarReservaCancelada } from "@/lib/notifications";

export const HOLD_MINUTES = 10;

type CriarGrupoInput = {
  data: string; horas: number[]; nome: string; telefone: string;
  tipoJogo?: string; observacao?: string;
};

export type ReservaGrupoOk = {
  ok: true; grupoId: string; codigo: string; reservaIds: string[]; valorCentavos: number;
};

export async function criarReservaGrupo(
  input: CriarGrupoInput,
  db = supabaseAdmin(),
): Promise<ReservaGrupoOk | { ok: false; erro: string }> {
  const horas = [...new Set(input.horas)];
  if (horas.length === 0) return { ok: false, erro: "sem_horarios" };
  if (!saoContiguas(horas)) return { ok: false, erro: "horarios_nao_contiguos" };

  const [horarios, config, quadra] = await Promise.all([
    getHorariosFuncionamento(db),
    getConfiguracaoReserva(db),
    getQuadraAtiva(db),
  ]);

  if (horas.length < config.horasMinimas || horas.length > config.horasMaximas) {
    return { ok: false, erro: "duracao_invalida" };
  }
  if (!horas.every((h) => isValidSlot(input.data, h, horarios))) {
    return { ok: false, erro: "slot_invalido" };
  }
  const tel = normalizePhone(input.telefone);
  if (!tel) return { ok: false, erro: "telefone_invalido" };
  if (!input.nome?.trim()) return { ok: false, erro: "nome_obrigatorio" };

  const expira = new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString();
  const valorCentavos = somaCentavos(horas, quadra.preco_hora_centavos);

  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const codigo = gerarCodigoReserva();
    const { data: grupoId, error } = await db.rpc("criar_reserva_grupo", {
      p_data: input.data,
      p_horas: horas,
      p_nome: input.nome.trim(),
      p_telefone: tel,
      p_tipo_jogo: input.tipoJogo ?? null,
      p_observacao: input.observacao ?? null,
      p_valor_centavos: quadra.preco_hora_centavos,
      p_expira_em: expira,
      p_codigo: codigo,
      p_quadra_id: quadra.id,
    });

    if (!error) {
      const { data: rows } = await db
        .from("reservas").select("id").eq("grupo_id", grupoId);
      return {
        ok: true,
        grupoId,
        codigo,
        reservaIds: (rows ?? []).map((r) => r.id),
        valorCentavos,
      };
    }
    // 23505 = unique_violation: slot já ocupado OU colisão rara de código -> tenta de novo
    if ((error as any).code !== "23505") return { ok: false, erro: "erro_interno" };
    if (String((error as any).message).includes("reservas_slot_ativo")) {
      return { ok: false, erro: "slot_ocupado" };
    }
    // colisão de código: tenta outro
  }
  return { ok: false, erro: "erro_interno" };
}

/** Atalho para reserva de 1 hora — mesmo caminho, grupo de tamanho 1. */
export async function criarReservaPendente(
  input: { data: string; hora: number; nome: string; telefone: string; tipoJogo?: string },
  db = supabaseAdmin(),
) {
  return criarReservaGrupo({ ...input, horas: [input.hora] }, db);
}

export async function confirmarReservaPorPagamento(
  ref: { grupoId?: string; pagamentoId?: string },
  db = supabaseAdmin(),
): Promise<void> {
  const query = db.from("reservas")
    .select("id, status, telefone, nome, valor_centavos, data");
  const { data: rows } = ref.grupoId
    ? await query.eq("grupo_id", ref.grupoId)
    : await query.eq("pagamento_id", ref.pagamentoId);
  if (!rows || rows.length === 0) return;

  const pendentes = rows.filter((r) => r.status === "pendente").map((r) => r.id);
  if (pendentes.length === 0) return;

  // Atomic, idempotent transition: só quem efetivamente vira pendente->confirmada
  // conta pro cliente, então webhooks duplicados nunca contam duas vezes.
  const { data: updated } = await db
    .from("reservas")
    .update({ status: "confirmada" })
    .in("id", pendentes)
    .eq("status", "pendente")
    .select("valor_centavos, telefone, nome, data");
  if (!updated || updated.length === 0) return;

  const total = updated.reduce((s, r) => s + r.valor_centavos, 0);
  const { telefone, nome, data } = updated[0];
  await registrarReservaConfirmada(telefone, nome, total, data, db);

  const { data: linhas } = await db.from("reservas").select("hora_inicio").in("id", pendentes);
  await notificarNovaVenda({
    nome, telefone, data,
    horas: (linhas ?? []).map((l) => l.hora_inicio),
    valorCentavos: total,
  }, db);
}

/** Reserva criada pelo admin (presencial) — confirmada direto, sem Pix. */
export async function criarReservaManual(
  input: CriarGrupoInput,
  db = supabaseAdmin(),
  opcoes: { notificar?: boolean } = {},
): Promise<ReservaGrupoOk | { ok: false; erro: string }> {
  const criada = await criarReservaGrupo(input, db);
  if (!criada.ok) return criada;

  const { data: updated } = await db
    .from("reservas")
    .update({ status: "confirmada" })
    .eq("grupo_id", criada.grupoId)
    .select("valor_centavos, telefone, nome, data");
  if (updated && updated.length > 0) {
    const total = updated.reduce((s, r) => s + r.valor_centavos, 0);
    const { telefone, nome, data } = updated[0];
    await registrarReservaConfirmada(telefone, nome, total, data, db);
    if (opcoes.notificar !== false) {
      await notificarNovaVenda({
        nome, telefone, data,
        horas: input.horas,
        valorCentavos: total,
      }, db);
    }
  }
  return criada;
}

export async function cancelarReserva(
  id: string,
  canceladoPor: string | null,
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { data: cancelada, error } = await db
    .from("reservas")
    .update({ status: "cancelada", cancelada_em: new Date().toISOString(), cancelada_por: canceladoPor })
    .eq("id", id)
    .select("grupo_id, nome, telefone, data")
    .single();
  if (error) return { ok: false, erro: error.message };

  // Reservas de múltiplas horas cancelam uma linha por vez (uma por hora) —
  // só notifica quando a última hora do grupo terminar de ser cancelada, pra
  // não disparar N notificações pra uma única reserva de N horas.
  if (cancelada?.grupo_id) {
    const { count } = await db
      .from("reservas")
      .select("id", { count: "exact", head: true })
      .eq("grupo_id", cancelada.grupo_id)
      .neq("status", "cancelada");
    if (!count) {
      const { data: linhas } = await db
        .from("reservas").select("hora_inicio").eq("grupo_id", cancelada.grupo_id);
      await notificarReservaCancelada({
        nome: cancelada.nome, telefone: cancelada.telefone, data: cancelada.data,
        horas: (linhas ?? []).map((l) => l.hora_inicio),
        valorCentavos: 0,
      }, canceladoPor !== null, db);
    }
  }
  return { ok: true };
}
