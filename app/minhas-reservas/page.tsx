"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Clock, Share2 } from "lucide-react";
import { SignHeader } from "@/components/SignHeader";
import { BottomNav } from "@/components/BottomNav";
import { formatFaixaHoras } from "@/lib/horas";
import { formatBRL } from "@/lib/money";
import { todayInSP } from "@/lib/datetime";

type Item = { grupoId: string; data: string; horas: number[]; codigo?: string; valorCentavos?: number };

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${num} (${dow.charAt(0).toUpperCase()}${dow.slice(1)})`;
}

function Cartao({ item, destaque }: { item: Item; destaque?: boolean }) {
  return (
    <div className="card p-4 text-left">
      {destaque && (
        <p className="mb-3 text-[0.68rem] font-bold uppercase tracking-[0.25em] text-amber">
          Próxima reserva
        </p>
      )}
      <div className="space-y-2.5 text-sm">
        <p className="flex items-center gap-2 text-cream">
          <CalendarDays size={15} aria-hidden className="text-amber" /> {rotuloData(item.data)}
        </p>
        <p className="flex items-center gap-2 text-cream nums">
          <Clock size={15} aria-hidden className="text-amber" /> {formatFaixaHoras(item.horas)}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-cream-dim">Quadra</span>
          <span className="pill pill--ok">Confirmada</span>
        </div>
        {item.valorCentavos ? (
          <div className="flex items-center justify-between">
            <span className="text-cream-dim">Valor</span>
            <span className="text-cream nums">{formatBRL(item.valorCentavos)}</span>
          </div>
        ) : null}
        {item.codigo && (
          <div className="flex items-center justify-between">
            <span className="text-cream-dim">Código</span>
            <span className="font-semibold text-amber nums">#{item.codigo}</span>
          </div>
        )}
      </div>
      {destaque && (
        <Link
          href={`/reservar/${item.data}/ok?codigo=${item.codigo ?? ""}&horas=${item.horas.join(",")}&valor=${item.valorCentavos ?? 0}`}
          className="btn-outline divider-gold mt-4 flex items-center justify-center rounded-lg px-4 py-2.5 pt-2.5 font-display text-sm font-bold uppercase tracking-widest"
        >
          Ver detalhes
        </Link>
      )}
    </div>
  );
}

export default function Minhas() {
  const [itens, setItens] = useState<Item[]>([]);
  const [aba, setAba] = useState<"proximas" | "historico">("proximas");
  const hoje = todayInSP(new Date());

  useEffect(() => {
    const out: Item[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("grupo:")) {
        const v = JSON.parse(localStorage.getItem(k)!);
        out.push({
          grupoId: k.slice(6), data: v.data, horas: v.horas ?? [],
          codigo: v.codigo, valorCentavos: v.valorCentavos,
        });
      }
    }
    out.sort((a, b) => (a.data + a.horas[0]).localeCompare(b.data + b.horas[0]));
    setItens(out);
  }, []);

  const proximas = itens.filter((i) => i.data >= hoje);
  const historico = itens.filter((i) => i.data < hoje).reverse();
  const lista = aba === "proximas" ? proximas : historico;

  async function compartilhar() {
    const texto = "Bora jogar na Quadra Priesterhaus! Reserva rápida e paga por Pix.";
    const url = window.location.origin;
    if (navigator.share) {
      try { await navigator.share({ title: "Quadra Priesterhaus", text: texto, url }); } catch {}
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-28">
      <SignHeader titulo="Minhas reservas" voltarHref="/" />

      {/* Tabs */}
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-madeira-3 p-1">
        <button
          onClick={() => setAba("proximas")}
          aria-pressed={aba === "proximas"}
          className={`rounded-lg py-2 text-sm font-semibold ${
            aba === "proximas" ? "btn-gold" : "text-cream-dim"
          }`}
        >
          Próximas
        </button>
        <button
          onClick={() => setAba("historico")}
          aria-pressed={aba === "historico"}
          className={`rounded-lg py-2 text-sm font-semibold ${
            aba === "historico" ? "btn-gold" : "text-cream-dim"
          }`}
        >
          Histórico
        </button>
      </div>

      {lista.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-cream">
            {aba === "proximas"
              ? "Você ainda não tem reservas futuras."
              : "Nenhuma reserva no histórico."}
          </p>
          {aba === "proximas" && (
            <Link
              href="/reservar"
              className="btn-gold mt-4 inline-block rounded-lg px-5 py-2.5 font-display text-base font-bold uppercase tracking-widest"
            >
              Reservar agora
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {lista.map((r, idx) => (
            <li key={r.grupoId} className="reveal-sm" style={{ ["--d" as string]: `${idx * 0.07}s` }}>
              <Cartao item={r} destaque={aba === "proximas" && idx === 0} />
            </li>
          ))}
        </ul>
      )}

      {/* Share card */}
      <div className="card reveal relative mt-6 flex items-center justify-between gap-3 overflow-hidden p-5" style={{ ["--d" as string]: ".1s" }}>
        <div className="relative z-10 max-w-[62%] text-left">
          <p className="font-display text-lg font-bold uppercase tracking-wide text-cream">
            Bora jogar!
          </p>
          <p className="mt-1 text-sm text-cream-dim text-pretty">
            Chame os amigos e venha fazer a resenha na quadra!
          </p>
          <button
            onClick={compartilhar}
            className="btn-gold mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider"
          >
            <Share2 size={15} aria-hidden /> Compartilhar
          </button>
        </div>
        <Image
          src="/bola-futebol.png"
          alt="Bola de futebol"
          width={150}
          height={150}
          className="float-soft pointer-events-none absolute -right-3 top-1/2 h-32 w-32 -translate-y-1/2 object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,.6)]"
        />
      </div>

      <BottomNav />
    </main>
  );
}
