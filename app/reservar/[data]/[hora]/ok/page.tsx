"use client";
import { use } from "react";
import Link from "next/link";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086"; // Priester House

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow}, ${num}`;
}

export default function Ok({ params }: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const fim = String(Number(hora) + 1).padStart(2, "0");
  const msg = encodeURIComponent(
    `Olá! Confirmei minha reserva da quadra para ${rotuloData(data)} às ${hora}h.`
  );
  return (
    <main className="mx-auto max-w-md px-4 pb-28 text-center">
      <SignHeader subtitulo="Reserva confirmada" />

      <div className="enamel--free bolt relative rounded-xl p-6 pt-7">
        <span className="b3" aria-hidden />
        <span className="b4" aria-hidden />
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full border-2 border-musgo text-musgo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <p className="font-display text-3xl tracking-wide text-cream">Tá reservado!</p>
        <p className="mt-1 font-display nums text-2xl text-amber">
          {String(hora).padStart(2, "0")}:00 – {fim}:00
        </p>
        <p className="mt-1 capitalize text-cream-dim">{rotuloData(data)} · Quadra coberta</p>

        <a
          href={`https://wa.me/${WHATS}?text=${msg}`}
          className="brass mt-6 block rounded-xl px-4 py-3 font-display text-xl tracking-wide"
        >
          Abrir no WhatsApp
        </a>
        <Link href="/minhas-reservas" className="mt-3 block text-sm text-amber underline">
          Ver minhas reservas
        </Link>
      </div>

      <BottomNav />
    </main>
  );
}
