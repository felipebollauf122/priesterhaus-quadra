"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { DayPicker } from "@/components/DayPicker";
import { SlotGrid } from "@/components/SlotGrid";
import { todayInSP } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import type { SlotState } from "@/lib/availability";

function rotuloDia(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow} · ${num}`;
}

export default function Home() {
  const router = useRouter();
  const [dia, setDia] = useState(todayInSP(new Date()));
  const [slots, setSlots] = useState<SlotState[]>([]);
  const [preco, setPreco] = useState(5000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/disponibilidade?data=${dia}`)
      .then((r) => r.json())
      .then((j) => {
        setSlots(j.slots ?? []);
        setPreco(j.preco ?? 5000);
      })
      .finally(() => setLoading(false));
  }, [dia]);

  const livres = slots.filter((s) => s.livre).length;

  return (
    <main className="mx-auto max-w-md pb-28">
      <SignHeader />

      <DayPicker value={dia} onChange={setDia} />

      {/* Section header for the chosen day, with an LED "heartbeat" count */}
      <div className="mt-6 mb-3 flex items-center justify-between px-4">
        <h2 className="font-display text-xl capitalize tracking-wide text-cream">
          {rotuloDia(dia)}
        </h2>
        <div className="led-panel flex items-center gap-2 px-2.5 py-1">
          <span className="led text-sm nums">{String(livres).padStart(2, "0")}</span>
          <span className="text-[0.55rem] uppercase tracking-widest text-cream-dim">livres</span>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 px-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-lg bg-madeira" />
          ))}
        </div>
      ) : (
        <SlotGrid
          slots={slots}
          preco={preco}
          onPick={(h) => router.push(`/reservar/${dia}/${h}`)}
        />
      )}

      <p className="mt-6 px-4 text-center text-[0.7rem] text-cream-dim">
        Quadra coberta · {formatBRL(preco)} a hora · pague por Pix
      </p>

      <BottomNav />
    </main>
  );
}
