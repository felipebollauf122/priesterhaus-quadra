"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

type Charge = { qrCodeBase64: string; copiaECola: string; demo?: boolean };

const HOLD_SECONDS = 10 * 60;

export function PixPanel({
  grupoId,
  charge,
  onConfirmado,
}: {
  grupoId: string;
  charge: Charge;
  onConfirmado: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const [restante, setRestante] = useState(HOLD_SECONDS);
  const [expirado, setExpirado] = useState(false);

  // Poll reservation status.
  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/reservas/${grupoId}`).then((x) => x.json());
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
  }, [grupoId, onConfirmado]);

  // Demo mode: simulate a paid Pix after a few seconds so the preview reaches
  // the confirmation screen (real Mercado Pago not configured yet).
  useEffect(() => {
    if (!charge.demo) return;
    const t = setTimeout(() => {
      fetch("/api/pagamento/demo-confirmar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ grupoId }),
      });
    }, 6000);
    return () => clearTimeout(t);
  }, [charge.demo, grupoId]);

  // Countdown of the 10-minute hold.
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
    <div className="card pop-in p-5 text-center">
      <p className="font-display text-xl tracking-[0.1em] text-amber">
        Pague com Pix
      </p>

      {charge.demo && (
        <p className="pill pill--no mx-auto mt-2 uppercase tracking-widest">
          Modo demonstração
        </p>
      )}

      {/* hold countdown */}
      <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-madeira-3 px-3.5 py-1.5 text-sm">
        <Clock size={14} aria-hidden className={`text-amber ${expirado ? "" : "pulse-soft"}`} />
        <span className="text-xs uppercase tracking-widest text-cream-dim">
          {expirado ? "Expirou" : "Segura por"}
        </span>
        <span className="font-semibold text-amber nums">
          {mm}:{ss}
        </span>
      </div>

      {charge.qrCodeBase64 && !expirado && (
        <div className="relative mx-auto my-4 h-56 w-56">
          <div aria-hidden className="pulse-soft absolute -inset-1.5 rounded-2xl border border-amber/30" />
          <img
            src={`data:${mime};base64,${charge.qrCodeBase64}`}
            alt="QR Code Pix para pagamento"
            className="relative h-56 w-56 rounded-xl bg-white p-2"
          />
        </div>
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
            className="btn-outline w-full rounded-xl px-4 py-3"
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
