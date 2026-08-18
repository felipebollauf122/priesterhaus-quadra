"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bell, CalendarDays, Clock } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { todayInSP } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";

function IconFutebol() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="11" fill="#0C0805" />
      <g fill="none" stroke="#F1E6CE" strokeWidth="1.3">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 8l3.6 2.7-1.4 4.2h-4.4L8.4 10.7z" fill="#F1E6CE" stroke="none" />
        <path d="M12 3.5v4.5M15.6 10.7l4-1.3M14.2 14.9l2.5 3.5M9.8 14.9l-2.5 3.5M8.4 10.7l-4-1.3" />
      </g>
    </svg>
  );
}
function IconVolei() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="11" fill="#0C0805" />
      <g fill="none" stroke="#F1E6CE" strokeWidth="1.3">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5c1.5 3.4 1.5 6.7-.5 9M4 14.4c3.5-1.4 6.8-1 8.7 1.1M20 14.2c-3.6 1.3-7 .6-8.7-1.2" />
      </g>
    </svg>
  );
}

export default function Home() {
  const [preco, setPreco] = useState(5000);

  useEffect(() => {
    fetch(`/api/disponibilidade?data=${todayInSP(new Date())}`)
      .then((r) => r.json())
      .then((j) => j?.preco && setPreco(j.preco))
      .catch(() => {});
  }, []);

  return (
    <main className="relative min-h-dvh pb-24">
      {/* Full-page venue photo, dark warm overlay — content floats on top */}
      <div className="fixed inset-0">
        <Image
          src="/bg-lanchonete.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-brasa/50" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/85" />
      </div>

      <div className="relative mx-auto max-w-md px-5">
        {/* Notification bell */}
        <div className="flex justify-end pt-4">
          <button type="button" aria-label="Notificações" className="p-1 text-cream/90">
            <Bell size={22} strokeWidth={1.8} aria-hidden />
          </button>
        </div>

        {/* Brand lockup: monk badge + QUADRA + wordmark */}
        <div className="flex flex-col items-center text-center">
          <Image
            src="/priesterhaus-logo.png"
            alt="Priesterhaus — monge com caneca de chope"
            width={150}
            height={140}
            priority
            className="reveal-pop h-auto w-[150px] drop-shadow-[0_4px_18px_rgba(0,0,0,.6)]"
          />
          <div className="reveal-fade mt-3 flex w-full max-w-[250px] items-center gap-3" style={{ ["--d" as string]: ".15s" }}>
            <span className="h-px flex-1 bg-cream/45" aria-hidden />
            <span className="font-display text-xs font-semibold uppercase tracking-[0.45em] text-cream">
              Quadra
            </span>
            <span className="h-px flex-1 bg-cream/45" aria-hidden />
          </div>
          <p className="reveal-fade mt-1 whitespace-nowrap font-display text-[min(6.6vw,1.75rem)] font-bold uppercase leading-none text-cream" style={{ ["--d" as string]: ".22s" }}>
            Priesterhaus
          </p>
        </div>

        {/* Headline + price, left aligned like the poster */}
        <h1 className="reveal mt-8 font-display text-[2rem] font-bold uppercase leading-[1.12] tracking-wide text-cream drop-shadow-[0_2px_10px_rgba(0,0,0,.6)]" style={{ ["--d" as string]: ".3s" }}>
          Reserve
          <br />sua quadra
          <br />e viva o jogo!
        </h1>

        <p className="reveal-sm mt-5 text-[0.95rem] text-cream-dim" style={{ ["--d" as string]: ".4s" }}>Aluguel da quadra por apenas</p>
        <p className="reveal-sm mt-1 text-4xl font-bold text-amber nums drop-shadow-[0_2px_12px_rgba(0,0,0,.6)]" style={{ ["--d" as string]: ".46s" }}>
          {formatBRL(preco)}{" "}
          <span className="text-xl font-semibold text-cream-dim">/ hora</span>
        </p>

        <div className="reveal-sm mt-4 flex items-center gap-7 text-[0.95rem] font-medium text-cream" style={{ ["--d" as string]: ".54s" }}>
          <span className="flex items-center gap-2"><IconFutebol /> Futebol</span>
          <span className="flex items-center gap-2"><IconVolei /> Vôlei</span>
        </div>

        <Link
          href="/reservar"
          className="btn-gold reveal mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-4 font-display text-lg font-bold uppercase tracking-widest"
          style={{ ["--d" as string]: ".62s" }}
        >
          <CalendarDays size={20} aria-hidden /> Reservar agora
        </Link>

        {/* Opening hours */}
        <section className="card reveal mt-6 p-5" style={{ ["--d" as string]: ".7s" }}>
          <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.25em] text-amber">
            Horários de funcionamento
          </h3>
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full border border-madeira-3 text-amber">
                <Clock size={17} aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-cream">Segunda a Sexta</p>
                <p className="text-sm text-cream-dim nums">17:00 às 22:00</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full border border-madeira-3 text-amber">
                <Clock size={17} aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-cream">Sábado e Domingo</p>
                <p className="text-sm text-cream-dim nums">10:00 às 22:00</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <BottomNav />
    </main>
  );
}
