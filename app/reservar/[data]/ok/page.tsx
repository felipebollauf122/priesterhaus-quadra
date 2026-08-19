"use client";
import { use } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, CalendarPlus, Clock, Home, MessageCircle, Tag } from "lucide-react";
import { formatFaixaHoras } from "@/lib/horas";
import { formatBRL } from "@/lib/money";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086"; // Priesterhaus

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${num} (${dow.charAt(0).toUpperCase()}${dow.slice(1)})`;
}

export default function Ok({ params }: { params: Promise<{ data: string }> }) {
  const { data } = use(params);
  const searchParams = useSearchParams();
  const codigo = searchParams.get("codigo") ?? "";
  const valor = Number(searchParams.get("valor") ?? 0);
  const horas = (searchParams.get("horas") ?? "")
    .split(",").filter(Boolean).map(Number).sort((a, b) => a - b);
  const faixa = horas.length > 0 ? formatFaixaHoras(horas) : "";

  const msg = encodeURIComponent(
    `Olá! Confirmei minha reserva da quadra para ${rotuloData(data)}, ${faixa}. Código #${codigo}.`
  );

  const agendaHref = (() => {
    if (horas.length === 0) return "#";
    const dia = data.replace(/-/g, "");
    const ini = String(horas[0]).padStart(2, "0");
    const fim = String(horas[horas.length - 1] + 1).padStart(2, "0");
    const texto = encodeURIComponent("Quadra Priesterhaus");
    const detalhes = encodeURIComponent(`Reserva da quadra — código #${codigo}`);
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${texto}&dates=${dia}T${ini}0000/${dia}T${fim}0000&ctz=America/Sao_Paulo&details=${detalhes}`;
  })();

  return (
    <main className="page-enter mx-auto max-w-md px-4 pb-12 pt-10 text-center">
      <Image
        src="/emblem-gold.png"
        alt=""
        width={168}
        height={168}
        priority
        className="pop-in mx-auto h-42 w-42 mix-blend-screen"
      />

      <h1 className="font-display mt-1 text-3xl leading-tight text-cream">
        Reserva
        <br />
        confirmada!
      </h1>
      <p className="mt-2 text-sm text-cream/80" style={{ fontFamily: "Georgia, serif" }}>
        Sua quadra está reservada.
      </p>

      <div className="card mt-6 p-5 text-left">
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-3">
            <CalendarDays size={16} aria-hidden className="text-amber" />
            <span>
              <span className="block text-xs text-cream-dim">Data</span>
              <span className="text-cream">{rotuloData(data)}</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Clock size={16} aria-hidden className="text-amber" />
            <span>
              <span className="block text-xs text-cream-dim">Horário</span>
              <span className="text-cream nums">{faixa}</span>
            </span>
          </div>
          {valor > 0 && (
            <div className="flex items-center gap-3">
              <Tag size={16} aria-hidden className="text-amber" />
              <span>
                <span className="block text-xs text-cream-dim">Valor</span>
                <span className="text-cream nums">{formatBRL(valor)}</span>
              </span>
            </div>
          )}
        </div>
        {codigo && (
          <div className="divider-gold mt-4 pt-4">
            <p className="text-xs text-cream-dim">Código da reserva</p>
            <p
              className="pop-in nums mt-1 text-3xl font-bold text-amber"
              style={{ fontFamily: "Georgia, serif", animationDelay: "180ms" }}
            >
              #{codigo}
            </p>
          </div>
        )}
      </div>

      <a
        href={`https://wa.me/${WHATS}?text=${msg}`}
        className="btn-whatsapp mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-base tracking-widest"
      >
        <MessageCircle size={19} aria-hidden /> Enviar no WhatsApp
      </a>
      <a
        href={agendaHref}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-outline mt-3 flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-base tracking-widest"
      >
        <CalendarPlus size={19} aria-hidden /> Adicionar ao calendário
      </a>
      <Link
        href="/"
        className="mt-5 inline-flex items-center gap-1.5 text-sm text-cream-dim transition active:scale-95"
      >
        <Home size={15} aria-hidden /> Voltar para início
      </Link>
    </main>
  );
}
