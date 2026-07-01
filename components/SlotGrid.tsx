"use client";
import type { SlotState } from "@/lib/availability";
import { formatBRL } from "@/lib/money";

export function SlotGrid({
  slots, preco, onPick,
}: { slots: SlotState[]; preco: number; onPick: (hora: number) => void }) {
  if (slots.length === 0) {
    return <p className="px-4 py-8 text-center text-[var(--cream)]/70">Sem horários neste dia.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3">
      {slots.map((s) => {
        const rotulo = s.livre ? "Livre" : s.motivo === "bloqueado" ? "Indisponível" : "Reservado";
        return (
          <button
            key={s.hora}
            disabled={!s.livre}
            onClick={() => onPick(s.hora)}
            className="rounded-xl border p-3 text-left transition disabled:opacity-45"
            style={{
              borderColor: s.livre ? "var(--moss)" : "var(--surface-2)",
              background: "var(--surface)",
              cursor: s.livre ? "pointer" : "not-allowed",
            }}
          >
            <div className="font-display text-2xl nums text-[var(--cream)]">
              {String(s.hora).padStart(2, "0")}:00
            </div>
            <div className="mt-1 text-sm" style={{ color: s.livre ? "var(--amber)" : "var(--cream)" }}>
              {s.livre ? formatBRL(preco) : rotulo}
            </div>
            <div className="text-xs text-[var(--cream)]/60">{s.livre ? "Livre" : rotulo}</div>
          </button>
        );
      })}
    </div>
  );
}
