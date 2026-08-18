"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { formatBRL } from "@/lib/money";
import { saoContiguas, formatFaixaHoras } from "@/lib/horas";
import type { SlotState } from "@/lib/availability";

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${num} (${dow.charAt(0).toUpperCase()}${dow.slice(1)})`;
}

export default function EscolhaHorario({
  params,
}: {
  params: Promise<{ data: string }>;
}) {
  const { data } = use(params);
  const router = useRouter();
  const [slots, setSlots] = useState<SlotState[]>([]);
  const [preco, setPreco] = useState(5000);
  const [loading, setLoading] = useState(true);
  const [selecionados, setSelecionados] = useState<number[]>([]);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/disponibilidade?data=${data}`)
      .then((r) => r.json())
      .then((j) => {
        setSlots(j.slots ?? []);
        setPreco(j.preco ?? 5000);
      })
      .finally(() => setLoading(false));
  }, [data]);

  function toggle(hora: number) {
    setSelecionados((atual) => {
      if (atual.includes(hora)) return atual.filter((h) => h !== hora);
      const proximo = [...atual, hora];
      // Só aceita se continuar contíguo; senão recomeça a seleção por este horário.
      return saoContiguas(proximo) ? proximo : [hora];
    });
  }

  function continuar() {
    const horas = [...selecionados].sort((a, b) => a - b);
    router.push(`/reservar/${data}/dados?horas=${horas.join(",")}`);
  }

  const horasOrdenadas = [...selecionados].sort((a, b) => a - b);
  const total = selecionados.length * preco;

  return (
    <main className="mx-auto max-w-md px-4 pb-10">
      <SignHeader
        titulo="Escolha o horário"
        subtitulo={`Horários disponíveis para ${rotuloData(data)}`}
        voltarHref="/reservar"
      />

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-xl bg-madeira" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-cream">Sem horários neste dia.</p>
          <p className="mt-1 text-sm text-cream-dim">Volte e escolha outra data.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {slots.map((s, i) => {
            const selecionado = selecionados.includes(s.hora);
            const fim = String(s.hora + 1).padStart(2, "0");
            const rotulo = selecionado
              ? "Selecionado"
              : s.livre
              ? "Disponível"
              : "Indisponível";
            return (
              <li key={s.hora} className="reveal-sm" style={{ ["--d" as string]: `${i * 0.06}s` }}>
                <button
                  disabled={!s.livre && !selecionado}
                  onClick={() => toggle(s.hora)}
                  aria-pressed={selecionado}
                  aria-label={`${s.hora}h às ${fim}h — ${rotulo}${s.livre ? `, ${formatBRL(preco)}` : ""}`}
                  className={`flex w-full items-center justify-between rounded-xl p-4 text-left transition active:scale-[0.99] ${
                    selecionado
                      ? "card ring-1 ring-amber"
                      : s.livre
                      ? "card card-tap cursor-pointer"
                      : "enamel--taken cursor-not-allowed"
                  }`}
                >
                  <span>
                    <span className={`font-display block text-lg font-bold nums ${s.livre || selecionado ? "text-cream" : "text-cream-dim"}`}>
                      {String(s.hora).padStart(2, "0")}:00 - {fim}:00
                    </span>
                    <span className={`mt-0.5 block text-sm nums ${s.livre || selecionado ? "text-amber" : "text-cream-dim"}`}>
                      {formatBRL(preco)}
                    </span>
                  </span>
                  <span className={`pill ${selecionado ? "pill--gold" : s.livre ? "pill--ok dot-live" : "pill--no"}`}>
                    {rotulo}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selecionados.length > 0 && (
        <>
          <div className="card reveal-sm mt-5 flex items-center justify-between p-4">
            <span>
              <span className="block text-xs text-cream-dim">
                {selecionados.length === 1 ? "Horário selecionado" : `${selecionados.length} horários selecionados`}
              </span>
              <span className="font-display mt-0.5 block text-lg font-bold text-cream nums">
                {formatFaixaHoras(horasOrdenadas)}
              </span>
            </span>
            <span className="text-right">
              <span className="block text-xs text-cream-dim">Valor</span>
              <span className="font-display mt-0.5 block text-lg font-bold text-amber nums">
                {formatBRL(total)}
              </span>
            </span>
          </div>

          <button
            onClick={continuar}
            className="btn-gold mt-4 w-full rounded-xl px-4 py-4 font-display text-lg font-bold uppercase tracking-widest"
          >
            Continuar
          </button>
        </>
      )}
    </main>
  );
}
