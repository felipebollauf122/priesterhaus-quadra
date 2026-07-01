"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

type Item = { id: string; data: string; hora: string };

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow.replace(".", "")}, ${num}`;
}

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
    <main className="mx-auto max-w-md px-4 pb-28">
      <SignHeader subtitulo="Minhas reservas" />

      {itens.length === 0 ? (
        <div className="enamel--free rounded-xl p-8 text-center">
          <p className="text-cream">Você ainda não reservou nenhum horário.</p>
          <Link href="/" className="brass mt-4 inline-block rounded-lg px-5 py-2.5 font-display text-lg tracking-wide">
            Reservar agora
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {itens.map((r) => (
            <li
              key={r.id}
              className="enamel--free bolt relative flex items-center justify-between rounded-xl p-4 pt-5"
            >
              <span className="b3" aria-hidden />
              <span className="b4" aria-hidden />
              <span className="font-display nums text-3xl text-cream">
                {String(r.hora).padStart(2, "0")}:00
              </span>
              <span className="capitalize text-amber">{rotuloData(r.data)}</span>
            </li>
          ))}
        </ul>
      )}

      <BottomNav />
    </main>
  );
}
