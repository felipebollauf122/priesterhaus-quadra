"use client";
import { use } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, CalendarPlus, Clock, Home, MessageCircle, Tag } from "lucide-react";
import { formatFaixaHoras } from "@/lib/horas";
import { formatBRL } from "@/lib/money";

/** Caneca de chope dentro de uma coroa de lúpulo — selo de "reserva confirmada". */
function SeloChope() {
  return (
    <div className="relative mx-auto grid h-32 w-32 place-items-center">
      {/* faíscas ao redor */}
      <span aria-hidden className="twinkle absolute left-1 top-3 text-amber-light" style={{ ["--d" as string]: ".2s" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0l2.2 9.8L24 12l-9.8 2.2L12 24l-2.2-9.8L0 12l9.8-2.2z" /></svg>
      </span>
      <span aria-hidden className="twinkle absolute right-2 top-6 text-amber-light" style={{ ["--d" as string]: ".6s" }}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0l2.2 9.8L24 12l-9.8 2.2L12 24l-2.2-9.8L0 12l9.8-2.2z" /></svg>
      </span>
      <span aria-hidden className="twinkle absolute bottom-3 left-6 text-amber-light" style={{ ["--d" as string]: "1s" }}>
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0l2.2 9.8L24 12l-9.8 2.2L12 24l-2.2-9.8L0 12l9.8-2.2z" /></svg>
      </span>

      <svg viewBox="0 0 200 200" className="h-32 w-32" aria-hidden>
        <defs>
          <linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#EFCB78" />
            <stop offset="0.5" stopColor="#D8A94E" />
            <stop offset="1" stopColor="#A97C2F" />
          </linearGradient>
        </defs>
        {/* anel */}
        <circle cx="100" cy="100" r="70" fill="none" stroke="url(#ouro)" strokeWidth="2.5" opacity="0.75" />
        {/* ramos de lúpulo laterais */}
        <g stroke="url(#ouro)" strokeWidth="2" fill="none" opacity="0.8" strokeLinecap="round">
          <path d="M42 74 C30 90 30 112 44 128" />
          <path d="M158 74 C170 90 170 112 156 128" />
        </g>
        <g fill="url(#ouro)" opacity="0.85">
          <ellipse cx="38" cy="86" rx="5" ry="8" transform="rotate(-25 38 86)" />
          <ellipse cx="36" cy="104" rx="5" ry="8" transform="rotate(-10 36 104)" />
          <ellipse cx="42" cy="122" rx="5" ry="8" transform="rotate(15 42 122)" />
          <ellipse cx="162" cy="86" rx="5" ry="8" transform="rotate(25 162 86)" />
          <ellipse cx="164" cy="104" rx="5" ry="8" transform="rotate(10 164 104)" />
          <ellipse cx="158" cy="122" rx="5" ry="8" transform="rotate(-15 158 122)" />
        </g>
      </svg>

      {/* caneca — anima ao montar */}
      <svg viewBox="0 0 64 64" className="cheers absolute h-16 w-16" aria-hidden style={{ transformOrigin: "50% 70%" }}>
        <g stroke="#EFCB78" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none">
          {/* espuma */}
          <path d="M18 20c0-4 3-7 7-7 1-3 5-5 8-3 3-2 7 0 7 4 3 0 5 3 4 6" fill="rgba(239,203,120,.18)" />
          {/* corpo */}
          <path d="M18 22h24v28a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill="rgba(216,169,78,.12)" />
          {/* alça */}
          <path d="M42 28h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-6" />
          {/* linhas do chope */}
          <path d="M24 30v18M32 30v18" strokeWidth="2" opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}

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
    <main className="mx-auto max-w-md px-4 pb-12 pt-10 text-center">
      <div className="reveal-pop">
        <SeloChope />
      </div>

      <h1 className="reveal mt-4 font-display text-3xl font-bold uppercase tracking-wide text-cream" style={{ ["--d" as string]: ".15s" }}>
        Reserva
        <br />
        confirmada!
      </h1>
      <p className="reveal-sm mt-2 text-sm text-cream-dim" style={{ ["--d" as string]: ".25s" }}>Sua quadra está reservada.</p>

      <div className="card reveal mt-6 p-5 text-left" style={{ ["--d" as string]: ".33s" }}>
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
            <p className="font-display mt-1 text-3xl font-bold text-amber nums">#{codigo}</p>
          </div>
        )}
      </div>

      <a
        href={`https://wa.me/${WHATS}?text=${msg}`}
        className="btn-whatsapp reveal-sm mt-6 flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-base font-bold uppercase tracking-widest"
        style={{ ["--d" as string]: ".45s" }}
      >
        <MessageCircle size={19} aria-hidden /> Enviar no WhatsApp
      </a>
      <a
        href={agendaHref}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-outline reveal-sm mt-3 flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-display text-base font-bold uppercase tracking-widest"
        style={{ ["--d" as string]: ".53s" }}
      >
        <CalendarPlus size={19} aria-hidden /> Adicionar ao calendário
      </a>
      <Link
        href="/"
        className="reveal-fade mt-5 inline-flex items-center gap-1.5 text-sm text-cream-dim underline-offset-4 hover:underline"
        style={{ ["--d" as string]: ".6s" }}
      >
        <Home size={15} aria-hidden /> Voltar para início
      </Link>
    </main>
  );
}
