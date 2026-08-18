"use client";
import { useEffect, useState } from "react";
import { useAdminAuth } from "@/lib/admin-context";

type ConfigResp = {
  horasMinimas: number;
  horasMaximas: number;
  intervaloMinutos: number;
  diasAntecedencia: number;
  precoHoraCentavos: number;
  quadraId: string;
};

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber";

export default function AdminConfiguracoes() {
  const { chamar } = useAdminAuth();

  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState("");

  const [quadraId, setQuadraId] = useState("");
  const [intervaloMinutos, setIntervaloMinutos] = useState<number | null>(null);
  const [diasAntecedencia, setDiasAntecedencia] = useState<number | null>(null);

  const [precoReais, setPrecoReais] = useState("");
  const [horasMinimas, setHorasMinimas] = useState("");
  const [horasMaximas, setHorasMaximas] = useState("");

  const [validacao, setValidacao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    chamar("configuracoes-get")
      .then((resp: ConfigResp) => {
        if (!vivo) return;
        setQuadraId(resp.quadraId);
        setIntervaloMinutos(resp.intervaloMinutos);
        setDiasAntecedencia(resp.diasAntecedencia);
        setPrecoReais((resp.precoHoraCentavos / 100).toFixed(2));
        setHorasMinimas(String(resp.horasMinimas));
        setHorasMaximas(String(resp.horasMaximas));
      })
      .catch(() => {
        if (vivo) setErroCarregar("Não foi possível carregar as configurações. Tente novamente.");
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(t);
  }, [feedback]);

  async function salvar() {
    setValidacao("");
    setFeedback(null);

    const min = parseInt(horasMinimas, 10);
    const max = parseInt(horasMaximas, 10);
    const precoCentavos = Math.round(parseFloat(precoReais.replace(",", ".")) * 100);

    if (!Number.isFinite(min) || min < 1) {
      setValidacao("Horas mínimas precisa ser pelo menos 1.");
      return;
    }
    if (!Number.isFinite(max) || max < min) {
      setValidacao("Horas máximas precisa ser maior ou igual às horas mínimas.");
      return;
    }
    if (!Number.isFinite(precoCentavos) || precoCentavos <= 0) {
      setValidacao("Preço por hora precisa ser maior que zero.");
      return;
    }

    setSalvando(true);
    try {
      const resp = await chamar("configuracoes-set", {
        horasMinimas: min,
        horasMaximas: max,
        precoHoraCentavos: precoCentavos,
        quadraId,
      });
      if (resp?.ok) {
        setFeedback({ tipo: "ok", texto: "Configurações salvas." });
      } else {
        setFeedback({ tipo: "erro", texto: resp?.erro ?? "Não foi possível salvar. Tente novamente." });
      }
    } catch {
      setFeedback({ tipo: "erro", texto: "Erro de conexão. Tente novamente." });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Configurações</h1>

      {carregando ? (
        <p className="mt-8 text-center text-cream-dim">Carregando…</p>
      ) : erroCarregar ? (
        <p className="mt-8 text-center text-croceta">{erroCarregar}</p>
      ) : (
        <div className="mt-6 enamel--free rounded-xl p-5">
          <label className="block text-sm text-cream-dim">
            Preço por hora (R$)
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={precoReais}
              onChange={(e) => setPrecoReais(e.target.value)}
              className={campoCls}
            />
          </label>

          <label className="mt-4 block text-sm text-cream-dim">
            Horas mínimas por reserva
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={horasMinimas}
              onChange={(e) => setHorasMinimas(e.target.value)}
              className={campoCls}
            />
          </label>

          <label className="mt-4 block text-sm text-cream-dim">
            Horas máximas por reserva
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={horasMaximas}
              onChange={(e) => setHorasMaximas(e.target.value)}
              className={campoCls}
            />
          </label>

          <p className="mt-4 text-xs text-cream-dim">
            Intervalo entre horários: {intervaloMinutos} min · Antecedência máxima: {diasAntecedencia} dias
          </p>

          {validacao && <p className="mt-4 text-sm text-croceta">{validacao}</p>}
          {feedback && (
            <p className={`mt-4 text-sm ${feedback.tipo === "ok" ? "text-musgo" : "text-croceta"}`}>
              {feedback.texto}
            </p>
          )}

          <button
            onClick={salvar}
            disabled={salvando}
            className="brass mt-6 w-full rounded-xl px-4 py-3 text-center font-display text-lg tracking-wide disabled:opacity-60"
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      )}
    </main>
  );
}
