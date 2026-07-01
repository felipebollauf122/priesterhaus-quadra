"use client";
import { nextNDays, todayInSP, isWeekend } from "@/lib/datetime";

export function DayPicker({
  value, onChange,
}: { value: string; onChange: (d: string) => void }) {
  const dias = nextNDays(todayInSP(new Date()), 14);
  const fmt = (d: string) => {
    const dt = new Date(`${d}T12:00:00Z`);
    const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dt);
    const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", timeZone: "UTC" }).format(dt);
    return { dow: dow.replace(".", ""), num };
  };
  return (
    <div className="flex gap-2 overflow-x-auto px-4 py-3">
      {dias.map((d) => {
        const { dow, num } = fmt(d);
        const active = d === value;
        return (
          <button
            key={d}
            onClick={() => onChange(d)}
            aria-pressed={active}
            className="min-w-[60px] rounded-lg border px-3 py-2 text-center nums"
            style={{
              borderColor: active ? "var(--amber)" : "var(--surface-2)",
              background: active ? "rgba(232,165,75,.12)" : "var(--surface)",
              color: isWeekend(d) ? "var(--amber)" : "var(--cream)",
            }}
          >
            <span className="block text-xs uppercase">{dow}</span>
            <span className="block text-lg font-semibold">{num}</span>
          </button>
        );
      })}
    </div>
  );
}
