export type DateStr = string; // YYYY-MM-DD

const SP = "America/Sao_Paulo";

export function todayInSP(now: Date): DateStr {
  // en-CA gives YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: SP }).format(now);
}

export function weekdayOf(data: DateStr): number {
  // Parse as noon UTC to avoid any DST/offset edge landing on prev/next day,
  // then read the weekday in SP.
  const d = new Date(`${data}T12:00:00Z`);
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: SP,
    weekday: "short",
  }).format(d);
  const map: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return map[name];
}

export function isWeekend(data: DateStr): boolean {
  const w = weekdayOf(data);
  return w === 0 || w === 6;
}

/**
 * Instante UTC (ms) do início de um slot, assumindo o offset fixo de
 * America/Sao_Paulo (-03:00 — o Brasil não observa horário de verão desde 2019).
 */
export function inicioSlotUTC(data: DateStr, hora: number): number {
  return Date.parse(`${data}T${String(hora).padStart(2, "0")}:00:00-03:00`);
}

/** "Quinta-feira, 20 de agosto" — usado em textos de notificação e confirmação. */
export function formatDataCompleta(data: DateStr): string {
  const dt = new Date(`${data}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${dow.charAt(0).toUpperCase()}${dow.slice(1)}, ${num}`;
}

export function nextNDays(startInclusive: DateStr, n: number): DateStr[] {
  const out: DateStr[] = [];
  const base = new Date(`${startInclusive}T12:00:00Z`);
  for (let i = 0; i < n; i++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + i);
    out.push(new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(d));
  }
  return out;
}
