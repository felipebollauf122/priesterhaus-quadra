"use client";
import { use, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Clock, Tag } from "lucide-react";
import { SignHeader } from "@/components/SignHeader";
import { PixPanel } from "@/components/PixPanel";
import { formatBRL } from "@/lib/money";
import { formatFaixaHoras } from "@/lib/horas";

function rotuloData(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  const dow = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(dt);
  const num = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dt);
  return `${num} (${dow.charAt(0).toUpperCase()}${dow.slice(1)})`;
}

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream placeholder:text-cream-dim/60 focus:border-amber";

export default function SeusDados({
  params,
}: {
  params: Promise<{ data: string }>;
}) {
  const { data } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const horas = (searchParams.get("horas") ?? "")
    .split(",").filter(Boolean).map(Number).sort((a, b) => a - b);

  const [preco, setPreco] = useState(5000);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [grupoId, setGrupoId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [charge, setCharge] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/disponibilidade?data=${data}`)
      .then((r) => r.json())
      .then((j) => j?.preco && setPreco(j.preco))
      .catch(() => {});
  }, [data]);

  const total = horas.length * preco;

  if (horas.length === 0) {
    return (
      <main className="page-enter mx-auto max-w-md px-4 pb-10">
        <SignHeader titulo="Seus dados" voltarHref={`/reservar/${data}`} />
        <p className="mt-6 text-center text-cream-dim">Nenhum horário selecionado.</p>
      </main>
    );
  }

  async function reservar() {
    setErro("");
    setLoading(true);
    try {
      const res = await fetch("/api/reservas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data, horas, nome, telefone, observacao }),
      });
      const j = await res.json();
      if (!res.ok) {
        const mensagens: Record<string, string> = {
          slot_ocupado: "Esse horário acabou de ser reservado. Escolha outro.",
          horarios_nao_contiguos: "Escolha apenas horários seguidos, sem intervalos.",
          telefone_invalido: "Confira o número de WhatsApp — precisa ter DDD (10 ou 11 dígitos).",
          nome_obrigatorio: "Informe seu nome.",
          duracao_invalida: "Quantidade de horários inválida.",
        };
        setErro(mensagens[j.error] ?? "Confira os dados e tente de novo.");
        return;
      }
      setGrupoId(j.grupoId);
      setCodigo(j.codigo);
      const pg = await fetch("/api/pagamento", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ grupoId: j.grupoId }),
      }).then((x) => x.json());
      setCharge(pg);
    } catch {
      setErro("Sem conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function aoConfirmar() {
    localStorage.setItem(
      `grupo:${grupoId}`,
      JSON.stringify({ data, horas, codigo, valorCentavos: total }),
    );
    router.push(
      `/reservar/${data}/ok?codigo=${codigo}&horas=${horas.join(",")}&valor=${total}&telefone=${encodeURIComponent(telefone)}`,
    );
  }

  return (
    <main className="page-enter mx-auto max-w-md px-4 pb-10">
      <SignHeader
        titulo="Seus dados"
        subtitulo="Preencha seus dados para confirmar a reserva"
        voltarHref={`/reservar/${data}`}
      />

      {!charge ? (
        <>
          <div className="space-y-4">
            <label className="block text-sm font-medium text-cream-dim">
              Nome completo
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoComplete="name"
                placeholder="Seu nome"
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
              Observações (opcional)
              <textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                rows={2}
                placeholder="Alguma observação?"
                className={campoCls}
              />
            </label>
          </div>

          {/* Resumo da reserva */}
          <div className="card mt-5 p-4">
            <h3 className="font-display text-xs tracking-[0.2em] text-amber">
              Resumo da reserva
            </h3>
            <div className="mt-3 space-y-3 text-sm">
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
                  <span className="text-cream nums">{formatFaixaHoras(horas)}</span>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Tag size={16} aria-hidden className="text-amber" />
                <span>
                  <span className="block text-xs text-cream-dim">Valor</span>
                  <span className="text-cream nums">{formatBRL(total)}</span>
                </span>
              </div>
            </div>
          </div>

          {erro && (
            <p className="mt-4 rounded-lg border border-croceta bg-croceta/15 p-2 text-sm text-cream" role="alert">
              {erro}
            </p>
          )}

          <button
            onClick={reservar}
            disabled={loading}
            className="btn-gold mt-5 w-full rounded-xl px-4 py-4 font-display text-lg tracking-widest transition-opacity disabled:opacity-60"
          >
            {loading ? "Gerando Pix…" : "Confirmar reserva"}
          </button>
        </>
      ) : (
        <div className="mt-2">
          <PixPanel grupoId={grupoId!} charge={charge} onConfirmado={aoConfirmar} />
        </div>
      )}
    </main>
  );
}
