import { type DateStr } from "@/lib/datetime";
import { slotsForDate } from "@/lib/slots";

export type SlotState = {
  hora: number;
  livre: boolean;
  motivo?: "reservado" | "bloqueado";
};

export function computeSlots(
  data: DateStr,
  ocupados: number[],
  bloqueados: number[],
): SlotState[] {
  const oc = new Set(ocupados);
  const bl = new Set(bloqueados);
  return slotsForDate(data).map((hora) => {
    if (bl.has(hora)) return { hora, livre: false, motivo: "bloqueado" as const };
    if (oc.has(hora)) return { hora, livre: false, motivo: "reservado" as const };
    return { hora, livre: true };
  });
}
