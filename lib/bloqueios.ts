import { supabaseAdmin } from "@/lib/supabase/server";
import { type DateStr } from "@/lib/datetime";

export type Bloqueio = {
  id: string;
  data: string;
  hora_inicio: number | null;
  hora_fim: number | null;
  motivo: string | null;
};

/** Horas bloqueadas num dia: bloqueio de dia inteiro (hora_inicio null) cobre tudo. */
export async function getHorasBloqueadas(
  data: DateStr,
  todasAsHoras: number[],
  db = supabaseAdmin(),
): Promise<number[]> {
  const { data: rows } = await db
    .from("bloqueios")
    .select("hora_inicio, hora_fim")
    .eq("data", data);
  if (!rows || rows.length === 0) return [];

  const bloqueadas = new Set<number>();
  for (const b of rows) {
    if (b.hora_inicio === null) {
      todasAsHoras.forEach((h) => bloqueadas.add(h));
      continue;
    }
    const fim = b.hora_fim ?? b.hora_inicio;
    for (let h = b.hora_inicio; h <= fim; h++) bloqueadas.add(h);
  }
  return [...bloqueadas];
}

export async function criarBloqueio(
  input: { data: string; horaInicio?: number; horaFim?: number; motivo?: string; criadoPor?: string },
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await db.from("bloqueios").insert({
    data: input.data,
    hora_inicio: input.horaInicio ?? null,
    hora_fim: input.horaFim ?? null,
    motivo: input.motivo ?? null,
    criado_por: input.criadoPor ?? null,
  });
  if (error) return { ok: false, erro: error.message };
  return { ok: true };
}

export async function removerBloqueio(
  id: string,
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await db.from("bloqueios").delete().eq("id", id);
  if (error) return { ok: false, erro: error.message };
  return { ok: true };
}
