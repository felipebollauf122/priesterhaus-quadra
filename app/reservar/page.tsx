"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { DayPicker } from "@/components/DayPicker";
import { todayInSP } from "@/lib/datetime";

function rotuloDia(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${dow.charAt(0).toUpperCase()}${dow.slice(1)}, ${num}`;
}

export default function EscolhaData() {
  const router = useRouter();
  const [dia, setDia] = useState(todayInSP(new Date()));

  return (
    <main className="page-enter mx-auto max-w-md px-4 pb-28">
      <SignHeader
        titulo="Escolha a data"
        subtitulo="Selecione o dia para ver os horários disponíveis"
        voltarHref="/"
        decorativo
      />

      <DayPicker value={dia} onChange={setDia} />

      {/* legend */}
      <div className="mt-4 flex items-center gap-5 px-1 text-xs text-cream-dim">
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-linear-to-b from-amber-light to-amber-deep" /> Selecionado
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-amber/60" /> Hoje
        </span>
      </div>

      <p className="mt-5 px-1" style={{ fontFamily: "Georgia, serif" }}>{rotuloDia(dia)}</p>

      <button
        onClick={() => router.push(`/reservar/${dia}`)}
        className="btn-gold mt-4 w-full rounded-xl px-4 py-4 font-display text-lg tracking-widest"
      >
        Ver horários
      </button>

      <BottomNav />
    </main>
  );
}
