"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Clock } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { todayInSP } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";

function IconFutebol() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5l4 3-1.5 4.7h-5L8 10.5z" />
      <path d="M12 3v4.5M16 10.5l4.3-1.4M14.5 15.2l2.7 3.8M9.5 15.2l-2.7 3.8M8 10.5L3.7 9.1" />
    </svg>
  );
}
function IconVolei() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c1.5 3.5 1.5 7-.5 9.5M3.6 14.5c3.6-1.4 7-1 9 1.2M20.4 14.3c-3.7 1.3-7.2.6-9-1.3" />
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
    <main className="pb-28">
      {/* Compact brand bar */}
      <div className="flex items-center justify-center gap-2 pt-5 pb-3">
        <Image
          src="/priesterhaus-logo.png"
          alt=""
          width={28}
          height={26}
          priority
          className="h-auto"
        />
        <span className="font-display text-sm font-bold uppercase tracking-[0.3em] text-cream-dim">
          Quadra Priesterhaus
        </span>
      </div>

      {/* Hero: real venue photo, dark warm overlay, headline + CTA on top */}
      <header className="relative">
        <div className="relative h-[440px] w-full overflow-hidden sm:h-[500px]">
          <Image
            src="/bg-lanchonete.webp"
            alt="Ambiente da Priesterhaus"
            fill
            priority
            sizes="100vw"
            className="object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-brasa/20 via-brasa/55 to-brasa" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

          <div className="absolute inset-x-0 bottom-0 px-5 pb-7 text-center">
            <h1 className="font-display text-[2.1rem] font-bold uppercase leading-[1.05] tracking-wide text-cream drop-shadow-[0_2px_10px_rgba(0,0,0,.6)]">
              Reserve sua
              <br />quadra
            </h1>
            <p className="mt-2 text-sm text-cream-dim">Seu jogo começa aqui.</p>

            <p className="mt-4 font-display text-4xl font-bold text-amber nums drop-shadow-[0_2px_10px_rgba(0,0,0,.6)]">
              {formatBRL(preco)} <span className="text-xl font-semibold text-cream-dim">/ hora</span>
            </p>

            <div className="mt-3 flex items-center justify-center gap-6 text-sm text-cream-dim">
              <span className="flex items-center gap-1.5"><IconFutebol /> Futebol</span>
              <span className="flex items-center gap-1.5"><IconVolei /> Vôlei</span>
            </div>

            <Link
              href="/reservar"
              className="btn-gold mt-5 flex items-center justify-center gap-2 rounded-xl px-4 py-4 font-display text-lg font-bold uppercase tracking-widest"
            >
              <CalendarDays size={20} aria-hidden /> Reservar agora
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-md px-4">
      {/* Opening hours */}
      <section className="card mt-6 p-5">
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
              <p className="text-sm text-cream-dim nums">11:00 às 22:00</p>
            </div>
          </div>
        </div>
      </section>

      <p className="mt-6 text-center text-[0.7rem] text-cream-dim">
        Quadra coberta · pague por Pix · Jaraguá do Sul, SC
      </p>
      </div>

      <BottomNav />
    </main>
  );
}
