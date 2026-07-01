"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { DayPicker } from "@/components/DayPicker";
import { SlotGrid } from "@/components/SlotGrid";
import { todayInSP } from "@/lib/datetime";
import type { SlotState } from "@/lib/availability";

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
      .then((j) => { setSlots(j.slots ?? []); setPreco(j.preco ?? 5000); })
      .finally(() => setLoading(false));
  }, [dia]);

  return (
    <main className="mx-auto max-w-md pb-24">
      <SignHeader />
      <DayPicker value={dia} onChange={setDia} />
      {loading
        ? <p className="px-4 py-8 text-center text-[var(--cream)]/70">Carregando horários…</p>
        : <SlotGrid slots={slots} preco={preco} onPick={(h) => router.push(`/reservar/${dia}/${h}`)} />}
      <BottomNav />
    </main>
  );
}
