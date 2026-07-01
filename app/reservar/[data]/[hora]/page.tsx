"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { SignHeader } from "@/components/SignHeader";
import { PixPanel } from "@/components/PixPanel";
import { formatBRL } from "@/lib/money";

export default function Reservar({
  params,
}: { params: Promise<{ data: string; hora: string }> }) {
  const { data, hora } = use(params);
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoJogo, setTipoJogo] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [reservaId, setReservaId] = useState<string | null>(null);
  const [charge, setCharge] = useState<any>(null);

  async function reservar() {
    setErro(""); setLoading(true);
    try {
      const res = await fetch("/api/reservas", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, hora, nome, telefone, tipoJogo }),
      });
      const j = await res.json();
      if (!res.ok) {
        setErro(j.error === "slot_ocupado"
          ? "Esse horário acabou de ser reservado. Escolha outro."
          : "Confira os dados e tente de novo.");
        return;
      }
      setReservaId(j.id);
      const pg = await fetch("/api/pagamento", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ reservaId: j.id }),
      }).then((x) => x.json());
      setCharge(pg);
      localStorage.setItem(`reserva:${j.id}`, JSON.stringify({ data, hora, telefone }));
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally { setLoading(false); }
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-24">
      <SignHeader />
      <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4">
        <p className="font-display text-2xl text-[var(--cream)]">
          {String(hora).padStart(2, "0")}:00 – {String(Number(hora) + 1).padStart(2, "0")}:00
        </p>
        <p className="text-[var(--amber)] nums">{data} · Quadra coberta · {formatBRL(5000)}</p>
      </div>

      {!charge ? (
        <div className="mt-4 space-y-3">
          <label className="block text-sm">Nome
            <input value={nome} onChange={(e) => setNome(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]" />
          </label>
          <label className="block text-sm">WhatsApp
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)}
              inputMode="numeric" autoComplete="tel" placeholder="(47) 9xxxx-xxxx"
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)] nums" />
          </label>
          <label className="block text-sm">Tipo de jogo (opcional)
            <select value={tipoJogo} onChange={(e) => setTipoJogo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]">
              <option value="">—</option>
              <option value="futebol">Futebol</option>
              <option value="volei">Vôlei</option>
              <option value="outro">Outro</option>
            </select>
          </label>
          {erro && <p className="text-[var(--croceta)]" role="alert">{erro}</p>}
          <button onClick={reservar} disabled={loading}
            className="w-full rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)] disabled:opacity-60">
            {loading ? "Gerando Pix…" : "Pagar com Pix"}
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <PixPanel reservaId={reservaId!} charge={charge}
            onConfirmado={() => router.push(`/reservar/${data}/${hora}/ok`)} />
        </div>
      )}
    </main>
  );
}
