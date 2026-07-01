"use client";
import { useEffect, useState } from "react";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

type Item = { id: string; data: string; hora: string };

export default function Minhas() {
  const [itens, setItens] = useState<Item[]>([]);
  useEffect(() => {
    const out: Item[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("reserva:")) {
        const v = JSON.parse(localStorage.getItem(k)!);
        out.push({ id: k.slice(8), data: v.data, hora: v.hora });
      }
    }
    out.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    setItens(out);
  }, []);

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader />
      {itens.length === 0 ? (
        <p className="px-2 py-8 text-center text-[var(--cream)]/70">
          Você ainda não reservou nenhum horário. Toque em “Reservar”.
        </p>
      ) : (
        <ul className="space-y-3">
          {itens.map((r) => (
            <li key={r.id} className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4 nums">
              <span className="font-display text-xl text-[var(--cream)]">{r.hora}:00</span>
              <span className="ml-2 text-[var(--amber)]">{r.data}</span>
            </li>
          ))}
        </ul>
      )}
      <BottomNav />
    </main>
  );
}
