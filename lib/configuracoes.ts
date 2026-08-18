import { supabaseAdmin } from "@/lib/supabase/server";

export type ConfiguracaoReserva = {
  horasMinimas: number;
  horasMaximas: number;
  intervaloMinutos: number;
  diasAntecedencia: number;
};

const PADRAO: ConfiguracaoReserva = {
  horasMinimas: 1,
  horasMaximas: 4,
  intervaloMinutos: 60,
  diasAntecedencia: 60,
};

export async function getConfiguracaoReserva(db = supabaseAdmin()): Promise<ConfiguracaoReserva> {
  const { data } = await db
    .from("configuracoes_reserva")
    .select("horas_minimas, horas_maximas, intervalo_minutos, dias_antecedencia")
    .eq("id", true)
    .maybeSingle();
  if (!data) return PADRAO;
  return {
    horasMinimas: data.horas_minimas,
    horasMaximas: data.horas_maximas,
    intervaloMinutos: data.intervalo_minutos,
    diasAntecedencia: data.dias_antecedencia,
  };
}

export async function atualizarConfiguracaoReserva(
  input: Partial<{ horasMinimas: number; horasMaximas: number }>,
  db = supabaseAdmin(),
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const patch: Record<string, number> = {};
  if (input.horasMinimas !== undefined) patch.horas_minimas = input.horasMinimas;
  if (input.horasMaximas !== undefined) patch.horas_maximas = input.horasMaximas;
  const { error } = await db.from("configuracoes_reserva").update(patch).eq("id", true);
  if (error) return { ok: false, erro: error.message };
  return { ok: true };
}
