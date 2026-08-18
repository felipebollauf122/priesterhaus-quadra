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
    <main className="mx-auto max-w-md px-4 pb-28">
      <SignHeader
        titulo="Escolha a data"
        subtitulo="Selecione o dia para ver os horários disponíveis"
        voltarHref="/"
      />

      <div className="reveal">
        <DayPicker value={dia} onChange={setDia} />
      </div>

      <p className="reveal-sm mt-5 px-1 font-semibold text-cream" style={{ ["--d" as string]: ".1s" }}>{rotuloDia(dia)}</p>

      {/* legend — 3 estados, como na arte */}
      <div className="reveal-sm mt-3 flex items-center gap-5 px-1 text-sm text-cream-dim" style={{ ["--d" as string]: ".16s" }}>
        <span className="flex items-center gap-2">
          <span aria-hidden className="dot-live h-2.5 w-2.5 rounded-full bg-musgo" /> Disponível
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-croceta" /> Indisponível
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-amber" /> Selecionado
        </span>
      </div>

      <button
        onClick={() => router.push(`/reservar/${dia}`)}
        className="btn-gold reveal-sm mt-5 w-full rounded-xl px-4 py-4 font-display text-lg font-bold uppercase tracking-widest"
        style={{ ["--d" as string]: ".22s" }}
      >
        Ver horários
      </button>

      <BottomNav />
    </main>
  );
}
