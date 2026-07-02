"use client";
import { useEffect, useState } from "react";

type Charge = { qrCodeBase64: string; copiaECola: string; demo?: boolean };

const HOLD_SECONDS = 10 * 60;

export function PixPanel({
  reservaId,
  charge,
  onConfirmado,
}: {
  reservaId: string;
  charge: Charge;
  onConfirmado: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const [restante, setRestante] = useState(HOLD_SECONDS);
  const [expirado, setExpirado] = useState(false);

  // Poll reservation status.
  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/reservas/${reservaId}`).then((x) => x.json());
      if (r.status === "confirmada") {
        clearInterval(t);
        onConfirmado();
      }
      if (r.status === "expirada") {
        clearInterval(t);
        setExpirado(true);
      }
    }, 4000);
    return () => clearInterval(t);
  }, [reservaId, onConfirmado]);

  // Demo mode: simulate a paid Pix after a few seconds so the preview reaches
  // the confirmation screen (real Mercado Pago not configured yet).
  useEffect(() => {
    if (!charge.demo) return;
    const t = setTimeout(() => {
      fetch("/api/pagamento/demo-confirmar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reservaId }),
      });
    }, 6000);
    return () => clearTimeout(t);
  }, [charge.demo, reservaId]);

  // LED countdown of the 10-minute hold.
  useEffect(() => {
    const t = setInterval(() => {
      setRestante((s) => {
        if (s <= 1) {
          setExpirado(true);
          clearInterval(t);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const mm = String(Math.floor(restante / 60)).padStart(2, "0");
  const ss = String(restante % 60).padStart(2, "0");

  const mime = charge.demo ? "image/svg+xml" : "image/png";

  return (
    <div className="enamel--free rounded-xl p-4 text-center">
      <p className="font-display text-2xl tracking-wide text-amber">Pague com Pix</p>

      {charge.demo && (
        <p className="mx-auto mt-2 inline-block rounded-full border border-croceta bg-croceta/15 px-3 py-0.5 text-[0.6rem] font-bold uppercase tracking-widest text-cream">
          Modo demonstração
        </p>
      )}

      {/* LED hold countdown — the signature detail */}
      <div className="led-panel mx-auto mt-3 inline-flex items-center gap-2 px-3 py-1.5">
        <span className="text-[0.55rem] uppercase tracking-widest text-cream-dim">
          {expirado ? "Expirou" : "Segura por"}
        </span>
        <span className="led text-lg nums">
          {mm}:{ss}
        </span>
      </div>

      {charge.qrCodeBase64 && !expirado && (
        <img
          src={`data:${mime};base64,${charge.qrCodeBase64}`}
          alt="QR Code Pix para pagamento"
          className="mx-auto my-4 h-56 w-56 rounded-lg bg-white p-2"
        />
      )}

      {expirado ? (
        <p className="mt-4 text-sm text-cream" role="alert">
          O tempo para pagar acabou e o horário foi liberado. Volte e escolha o horário de novo.
        </p>
      ) : (
        <>
          <button
            onClick={() => {
              navigator.clipboard.writeText(charge.copiaECola);
              setCopiado(true);
            }}
            className="w-full rounded-lg border border-amber px-4 py-3 font-semibold text-amber"
          >
            {copiado ? "Código copiado ✓" : "Copiar código Pix (copia e cola)"}
          </button>
          <p className="mt-3 text-sm text-cream-dim" aria-live="polite">
            {charge.demo
              ? "Demonstração: simulando o pagamento… a tela confirma sozinha."
              : "Aguardando o Pix… a tela confirma sozinha."}
          </p>
        </>
      )}
    </div>
  );
}
