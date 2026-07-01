"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { PixPanel } from "@/components/PixPanel";
import { formatBRL } from "@/lib/money";

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(dt);
  return `${dow}, ${num}`;
}

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream placeholder:text-cream-dim/60 focus:border-amber";

export default function Reservar({
  params,
}: {
  params: Promise<{ data: string; hora: string }>;
}) {
  const { data, hora } = use(params);
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [reservaId, setReservaId] = useState<string | null>(null);
  const [charge, setCharge] = useState<any>(null);

  const fim = String(Number(hora) + 1).padStart(2, "0");

  async function reservar() {
    setErro("");
    setLoading(true);
    try {
      const res = await fetch("/api/reservas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, hora, nome, telefone, tipoJogo }),
      });
      const j = await res.json();
      if (!res.ok) {
        setErro(
          j.error === "slot_ocupado"
            ? "Esse horário acabou de ser reservado. Escolha outro."
            : "Confira os dados e tente de novo."
        );
        return;
      }
      setReservaId(j.id);
      const pg = await fetch("/api/pagamento", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reservaId: j.id }),
      }).then((x) => x.json());
      setCharge(pg);
      localStorage.setItem(`reserva:${j.id}`, JSON.stringify({ data, hora, telefone }));
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader subtitulo="Sua reserva" />

      {/* Enamel ticket-style summary */}
      <div className="enamel--free bolt relative rounded-xl p-4 pt-5">
        <span className="b3" aria-hidden />
        <span className="b4" aria-hidden />
        <p className="font-display nums text-4xl leading-none text-cream">
          {String(hora).padStart(2, "0")}:00 – {fim}:00
        </p>
        <p className="mt-1 capitalize text-cream-dim">{rotuloData(data)} · Quadra coberta</p>
        <p className="mt-2 font-display text-2xl text-amber nums">{formatBRL(5000)}</p>
      </div>

      {!charge ? (
        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-cream-dim">
            Nome
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="name"
              className={campoCls}
            />
          </label>
          <label className="block text-sm font-medium text-cream-dim">
            WhatsApp
            <input
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              inputMode="numeric"
              autoComplete="tel"
              placeholder="(47) 9xxxx-xxxx"
              className={`${campoCls} nums`}
            />
          </label>
          <label className="block text-sm font-medium text-cream-dim">
            Tipo de jogo (opcional)
            <select
              value={tipoJogo}
              onChange={(e) => setTipoJogo(e.target.value)}
              className={campoCls}
            >
              <option value="">—</option>
              <option value="futebol">Futebol</option>
              <option value="volei">Vôlei</option>
              <option value="outro">Outro</option>
            </select>
          </label>
          {erro && (
            <p className="rounded-lg border border-croceta bg-croceta/15 p-2 text-sm text-cream" role="alert">
              {erro}
            </p>
          )}
          <button
            onClick={reservar}
            disabled={loading}
            className="brass w-full rounded-xl px-4 py-3.5 font-display text-2xl tracking-wide disabled:opacity-60"
          >
            {loading ? "Gerando Pix…" : "Pagar com Pix"}
          </button>
        </div>
      ) : (
        <div className="mt-5">
          <PixPanel
            reservaId={reservaId!}
            charge={charge}
            onConfirmado={() => router.push(`/reservar/${data}/${hora}/ok`)}
          />
        </div>
      )}
    </main>
  );
}
