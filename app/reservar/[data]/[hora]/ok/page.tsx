"use client";
import { use } from "react";
import Link from "next/link";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086"; // Priester House

export default function Ok({ params }: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const msg = encodeURIComponent(`Olá! Confirmei minha reserva da quadra para ${data} às ${hora}h.`);
  return (
    <main className="mx-auto max-w-md px-4 pb-24 text-center">
      <SignHeader />
      <div className="rounded-xl border border-[var(--moss)] bg-[var(--surface)] p-6">
        <p className="font-display text-3xl text-[var(--amber)]">Tá reservado! ✓</p>
        <p className="mt-2 text-[var(--cream)] nums">{data} · {hora}:00 · Quadra coberta</p>
        <a href={`https://wa.me/${WHATS}?text=${msg}`}
          className="mt-5 block rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">
          Abrir no WhatsApp
        </a>
        <Link href="/minhas-reservas" className="mt-3 block text-[var(--amber)]">Ver minhas reservas</Link>
      </div>
      <BottomNav />
    </main>
  );
}
