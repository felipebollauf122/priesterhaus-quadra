"use client";
import type { SlotState } from "@/lib/availability";
import { formatBRL } from "@/lib/money";

/**
 * Enamel-plaque slot grid. Each hour is a small bolted enamel sign, not a
 * dashboard card. Free = amber-bordered dark enamel; taken = worn hatched
 * enamel. State is always carried by a text label (never color alone).
 */
export function SlotGrid({
  slots,
  preco,
  onPick,
}: {
  slots: SlotState[];
  preco: number;
  onPick: (hora: number) => void;
}) {
  if (slots.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-cream-dim">
        Sem horários neste dia. Escolha outro dia acima.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 px-4">
      {slots.map((s) => {
        const rotulo = s.livre
          ? "Livre"
          : s.motivo === "bloqueado"
          ? "Indisponível"
          : "Reservado";
        const fim = String(s.hora + 1).padStart(2, "0");
        return (
          <button
            key={s.hora}
            disabled={!s.livre}
            onClick={() => onPick(s.hora)}
            aria-label={`${s.hora}h às ${fim}h — ${rotulo}${s.livre ? `, ${formatBRL(preco)}` : ""}`}
            className={`bolt relative overflow-hidden p-3 pt-4 text-left transition active:scale-[0.97] ${
              s.livre ? "enamel--free cursor-pointer" : "enamel--taken cursor-not-allowed"
            }`}
          >
            <span className="b3" aria-hidden />
            <span className="b4" aria-hidden />
            <div
              className={`font-display nums text-3xl leading-none ${
                s.livre ? "text-cream" : "text-cream-dim"
              }`}
            >
              {String(s.hora).padStart(2, "0")}:00
            </div>
            <div className="mt-0.5 text-[0.65rem] uppercase tracking-wider text-cream-dim">
              até {fim}:00
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span
                className={`text-sm font-semibold nums ${
                  s.livre ? "text-amber" : "text-cream-dim"
                }`}
              >
                {s.livre ? formatBRL(preco) : "—"}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide ${
                  s.livre
                    ? "bg-musgo/25 text-musgo"
                    : "bg-black/30 text-cream-dim"
                }`}
              >
                {rotulo}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
