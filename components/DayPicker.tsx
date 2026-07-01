"use client";
import { useState } from "react";
import { nextNDays, todayInSP, isWeekend } from "@/lib/datetime";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Fixed 4-column grid of days — NO horizontal scroll. Shows one week (8 days)
 * at a time; ‹ › step by a week within the next 14 days.
 */
export function DayPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (d: string) => void;
}) {
  const dias = nextNDays(todayInSP(new Date()), 14);
  const paginas = [dias.slice(0, 8), dias.slice(8, 16).filter(Boolean)];
  const [pag, setPag] = useState(0);
  const visiveis = paginas[pag] ?? [];

  const fmt = (d: string) => {
    const dt = new Date(`${d}T12:00:00Z`);
    const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dt);
    const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", timeZone: "UTC" }).format(dt);
    return { dow: dow.replace(".", "").toUpperCase(), num };
  };

  return (
    <section className="px-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-display text-xl tracking-wide text-cream">Escolha o dia</h2>
        <div className="flex gap-1">
          <button
            onClick={() => setPag(0)}
            disabled={pag === 0}
            aria-label="Semana anterior"
            className="grid h-9 w-9 place-items-center rounded-md border border-madeira-3 text-cream disabled:opacity-30"
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            onClick={() => setPag(1)}
            disabled={pag === 1 || paginas[1].length === 0}
            aria-label="Próxima semana"
            className="grid h-9 w-9 place-items-center rounded-md border border-madeira-3 text-cream disabled:opacity-30"
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {visiveis.map((d) => {
          const { dow, num } = fmt(d);
          const active = d === value;
          const fds = isWeekend(d);
          return (
            <button
              key={d}
              onClick={() => onChange(d)}
              aria-pressed={active}
              className={`nums rounded-lg border py-2 text-center transition ${
                active
                  ? "border-amber bg-[rgba(232,165,75,0.14)]"
                  : "border-madeira-3 bg-madeira"
              }`}
            >
              <span
                className={`block text-[0.62rem] font-semibold tracking-wider ${
                  fds ? "text-croceta" : "text-cream-dim"
                }`}
              >
                {dow}
              </span>
              <span
                className={`font-display block text-2xl leading-none ${
                  active ? "text-amber" : "text-cream"
                }`}
              >
                {num}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
