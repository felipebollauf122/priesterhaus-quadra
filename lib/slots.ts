import { weekdayOf, type DateStr } from "@/lib/datetime";
import { HORARIOS_PADRAO, type Horario } from "@/lib/horarios";

function range(start: number, endInclusive: number): number[] {
  const out: number[] = [];
  for (let h = start; h <= endInclusive; h++) out.push(h);
  return out;
}

export function slotsForDate(data: DateStr, horarios: Horario[] = HORARIOS_PADRAO): number[] {
  const dia = weekdayOf(data);
  const h = horarios.find((x) => x.dia_semana === dia);
  if (!h || !h.ativo) return [];
  return range(h.hora_abertura, h.hora_fechamento - 1);
}

export function isValidSlot(
  data: DateStr,
  hora: number,
  horarios: Horario[] = HORARIOS_PADRAO,
): boolean {
  return slotsForDate(data, horarios).includes(hora);
}
