"use client";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Bell, CalendarDays, CalendarPlus, Check, Clock, Home, MessageCircle, Share, SquarePlus, Tag } from "lucide-react";
import { formatFaixaHoras } from "@/lib/horas";
import { formatBRL } from "@/lib/money";
import { pushSuportado, isIOS, isStandalone, inscreverPush } from "@/lib/push-client";

const WHATS = process.env.NEXT_PUBLIC_WHATSAPP ?? "5547884453086"; // Priesterhaus

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${num} (${dow.charAt(0).toUpperCase()}${dow.slice(1)})`;
}

/** Liga (ou reaproveita) a inscrição de push do navegador ao telefone desta reserva. */
function LembreteCard({ telefone }: { telefone: string }) {
  const [estado, setEstado] = useState<"oculto" | "pedir" | "instalar-ios" | "ativado">("oculto");
  const [ativando, setAtivando] = useState(false);

  useEffect(() => {
    if (!telefone) return;
    if (isIOS() && !isStandalone()) {
      setEstado("instalar-ios");
      return;
    }
    if (!pushSuportado()) return;
    if (Notification.permission === "granted") {
      // Já tinha permissão de outra visita — só religa a inscrição a este telefone, sem pedir de novo.
      inscreverPush((body) =>
        fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...body, telefone }),
        }).then(() => {}),
      );
      return;
    }
    if (Notification.permission === "default") setEstado("pedir");
  }, [telefone]);

  async function ativar() {
    setAtivando(true);
    const resultado = await inscreverPush((body) =>
      fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, telefone }),
      }).then(() => {}),
    );
    setAtivando(false);
    setEstado(resultado === "ativado" ? "ativado" : "oculto");
  }

  if (estado === "oculto") return null;

  return (
    <div className="card mt-4 p-4 text-left">
      {estado === "instalar-ios" && (
        <>
          <p className="font-display flex items-center gap-2 text-sm tracking-wide text-amber-light">
            <Bell size={16} aria-hidden /> Não perca o horário
          </p>
          <p className="mt-1.5 text-sm text-cream">
            Adicione o app à tela de início pra receber o lembrete um dia antes e algumas horas antes.
          </p>
          <div className="mt-3 space-y-2 text-xs text-cream-dim">
            <p className="flex items-center gap-2">
              <Share size={15} className="shrink-0 text-amber" aria-hidden /> Toque em{" "}
              <span className="text-cream">Compartilhar</span> na barra do Safari
            </p>
            <p className="flex items-center gap-2">
              <SquarePlus size={15} className="shrink-0 text-amber" aria-hidden /> Escolha{" "}
              <span className="text-cream">&quot;Adicionar à Tela de Início&quot;</span>
            </p>
          </div>
        </>
      )}
      {estado === "pedir" && (
        <>
          <p className="font-display flex items-center gap-2 text-sm tracking-wide text-amber-light">
            <Bell size={16} aria-hidden /> Não perca o horário
          </p>
          <p className="mt-1.5 text-sm text-cream">
            Ative o lembrete: avisamos um dia antes e algumas horas antes da sua reserva.
          </p>
          <button
            onClick={ativar}
            disabled={ativando}
            className="btn-gold mt-3 w-full rounded-lg px-4 py-2.5 text-sm font-bold uppercase tracking-wider disabled:opacity-60"
          >
            {ativando ? "Ativando…" : "Ativar lembrete"}
          </button>
        </>
      )}
      {estado === "ativado" && (
        <p className="flex items-center gap-2 text-sm text-musgo">
          <Check size={16} aria-hidden /> Lembrete ativado — te avisamos antes da hora.
        </p>
      )}
    </div>
  );
}

export default function Ok({ params }: { params: Promise<{ data: string }> }) {
  const { data } = use(params);
  const searchParams = useSearchParams();
  const codigo = searchParams.get("codigo") ?? "";
  const valor = Number(searchParams.get("valor") ?? 0);
  const telefone = searchParams.get("telefone") ?? "";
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

      {telefone && <LembreteCard telefone={telefone} />}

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
