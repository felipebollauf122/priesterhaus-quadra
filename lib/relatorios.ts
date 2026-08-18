import { supabaseAdmin } from "@/lib/supabase/server";
import { getHorariosFuncionamento } from "@/lib/horarios";
import { slotsForDate } from "@/lib/slots";
import { nextNDays, type DateStr } from "@/lib/datetime";

export type Relatorio = {
  faturamentoCentavos: number;
  numeroReservas: number;
  horasAlugadas: number;
  ticketMedioCentavos: number;
  taxaOcupacao: number; // 0..1
};

function diasEntre(inicio: DateStr, fim: DateStr): DateStr[] {
  const dias = Math.round(
    (new Date(`${fim}T12:00:00Z`).getTime() - new Date(`${inicio}T12:00:00Z`).getTime())
      / 86_400_000,
  ) + 1;
  return nextNDays(inicio, Math.max(dias, 0));
}

export async function getRelatorio(
  inicio: DateStr,
  fim: DateStr,
  db = supabaseAdmin(),
): Promise<Relatorio> {
  const [{ data: confirmadas }, horarios] = await Promise.all([
    db.from("reservas")
      .select("grupo_id, valor_centavos")
      .eq("status", "confirmada")
      .gte("data", inicio)
      .lte("data", fim),
    getHorariosFuncionamento(db),
  ]);

  const linhas = confirmadas ?? [];
  const faturamentoCentavos = linhas.reduce((s, r) => s + r.valor_centavos, 0);
  const horasAlugadas = linhas.length;
  const numeroReservas = new Set(linhas.map((r) => r.grupo_id)).size;
  const ticketMedioCentavos = numeroReservas > 0
    ? Math.round(faturamentoCentavos / numeroReservas)
    : 0;

  const horasDisponiveis = diasEntre(inicio, fim)
    .reduce((s, dia) => s + slotsForDate(dia, horarios).length, 0);
  const taxaOcupacao = horasDisponiveis > 0 ? horasAlugadas / horasDisponiveis : 0;

  return { faturamentoCentavos, numeroReservas, horasAlugadas, ticketMedioCentavos, taxaOcupacao };
}
