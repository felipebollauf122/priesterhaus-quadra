import { isWeekend, type DateStr } from "@/lib/datetime";

function range(start: number, endInclusive: number): number[] {
  const out: number[] = [];
  for (let h = start; h <= endInclusive; h++) out.push(h);
  return out;
}

export function slotsForDate(data: DateStr): number[] {
  return isWeekend(data) ? range(11, 21) : range(17, 21);
}

export function isValidSlot(data: DateStr, hora: number): boolean {
  return slotsForDate(data).includes(hora);
}
