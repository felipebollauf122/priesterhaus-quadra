import { supabaseAdmin } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";
import { getHorariosFuncionamento } from "@/lib/horarios";
import { getQuadraAtiva } from "@/lib/quadras";
import { nextNDays, weekdayOf, todayInSP, type DateStr } from "@/lib/datetime";
import { criarReservaManual } from "@/lib/reservations";

export const HORIZONTE_SEMANAS_PADRAO = 8;

export type HorarioFixo = {
  id: string;
  quadra_id: string | null;
  dia_semana: number;
  hora_inicio: number;
  hora_fim: number;
  nome: string;
  telefone: string;
  tipo_jogo: string | null;
  observacao: string | null;
  ativo: boolean;
  criado_por: string | null;
  criado_em: string;
  atualizado_em: string;
};

type CriarHorarioFixoInput = {
  diaSemana: number;
  horaInicio: number;
  horaFim: number;
  nome: string;
  telefone: string;
  tipoJogo?: string;
  observacao?: string;
  criadoPor?: string;
};

export async function listarHorariosFixos(db = supabaseAdmin()): Promise<HorarioFixo[]> {
  const { data } = await db
    .from("horarios_fixos").select("*")
    .order("dia_semana").order("hora_inicio");
  return data ?? [];
}

export async function criarHorarioFixo(
  input: CriarHorarioFixoInput,
  db = supabaseAdmin(),
): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  if (!Number.isInteger(input.diaSemana) || input.diaSemana < 0 || input.diaSemana > 6) {
    return { ok: false, erro: "dia_semana_invalido" };
  }
  if (
    !Number.isInteger(input.horaInicio) || !Number.isInteger(input.horaFim) ||
    input.horaInicio < 0 || input.horaFim > 23 || input.horaFim < input.horaInicio
  ) {
    return { ok: false, erro: "faixa_horas_invalida" };
  }
  if (!input.nome?.trim()) return { ok: false, erro: "nome_obrigatorio" };
  const tel = normalizePhone(input.telefone);
  if (!tel) return { ok: false, erro: "telefone_invalido" };

  const horarios = await getHorariosFuncionamento(db);
  const funcionamento = horarios.find((h) => h.dia_semana === input.diaSemana);
  if (
    !funcionamento || !funcionamento.ativo ||
    input.horaInicio < funcionamento.hora_abertura || input.horaFim >= funcionamento.hora_fechamento
  ) {
    return { ok: false, erro: "fora_do_horario_funcionamento" };
  }

  const quadra = await getQuadraAtiva(db);
  const { data, error } = await db.from("horarios_fixos").insert({
    quadra_id: quadra.id,
    dia_semana: input.diaSemana,
    hora_inicio: input.horaInicio,
    hora_fim: input.horaFim,
    nome: input.nome.trim(),
    telefone: tel,
    tipo_jogo: input.tipoJogo ?? null,
    observacao: input.observacao ?? null,
    criado_por: input.criadoPor ?? null,
  }).select("id").single();
  if (error || !data) return { ok: false, erro: "erro_interno" };
  return { ok: true, id: data.id };
}

export async function atualizarHorarioFixo(
  id: string,
  ativo: boolean,
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await db.from("horarios_fixos")
    .update({ ativo, atualizado_em: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, erro: error.message };
  return { ok: true };
}

export async function removerHorarioFixo(
  id: string,
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await db.from("horarios_fixos").delete().eq("id", id);
  if (error) return { ok: false, erro: error.message };
  return { ok: true };
}

/**
 * Materializa as próximas ocorrências de cada horário fixo ativo em `reservas`
 * reais. Idempotente: uma data já processada para um horário fixo (gerada OU
 * cancelada pelo admin) nunca é recriada — é assim que "pular uma semana"
 * funciona, sem precisar de uma tabela de exceções à parte.
 */
export async function gerarOcorrenciasHorariosFixos(
  db = supabaseAdmin(),
  semanas = HORIZONTE_SEMANAS_PADRAO,
): Promise<{ geradas: number; falhas: { data: DateStr; nome: string; motivo: string }[] }> {
  const { data: fixos } = await db.from("horarios_fixos").select("*").eq("ativo", true);
  if (!fixos || fixos.length === 0) return { geradas: 0, falhas: [] };

  const hoje = todayInSP(new Date());
  const janela = nextNDays(hoje, semanas * 7);
  let geradas = 0;
  const falhas: { data: DateStr; nome: string; motivo: string }[] = [];

  for (const fixo of fixos as HorarioFixo[]) {
    const horas = Array.from(
      { length: fixo.hora_fim - fixo.hora_inicio + 1 },
      (_, i) => fixo.hora_inicio + i,
    );
    const datas = janela.filter((d) => weekdayOf(d) === fixo.dia_semana);

    for (const data of datas) {
      const { data: existente } = await db
        .from("reservas").select("id")
        .eq("horario_fixo_id", fixo.id).eq("data", data).limit(1);
      if (existente && existente.length > 0) continue;

      const criada = await criarReservaManual(
        {
          data, horas, nome: fixo.nome, telefone: fixo.telefone,
          tipoJogo: fixo.tipo_jogo ?? undefined, observacao: fixo.observacao ?? undefined,
        },
        db,
        { notificar: false },
      );
      if (criada.ok) {
        await db.from("reservas").update({ horario_fixo_id: fixo.id }).eq("grupo_id", criada.grupoId);
        geradas++;
      } else {
        falhas.push({ data, nome: fixo.nome, motivo: criada.erro });
      }
    }
  }
  return { geradas, falhas };
}
