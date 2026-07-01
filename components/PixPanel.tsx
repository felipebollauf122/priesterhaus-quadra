"use client";
import { useEffect, useState } from "react";

type Charge = { qrCodeBase64: string; copiaECola: string };

export function PixPanel({
  reservaId, charge, onConfirmado,
}: { reservaId: string; charge: Charge; onConfirmado: () => void }) {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/reservas/${reservaId}`).then((x) => x.json());
      if (r.status === "confirmada") { clearInterval(t); onConfirmado(); }
      if (r.status === "expirada") { clearInterval(t); }
    }, 4000);
    return () => clearInterval(t);
  }, [reservaId, onConfirmado]);

  return (
    <div className="rounded-xl border border-[var(--surface-2)] bg-[var(--surface)] p-4 text-center">
      <p className="font-display text-xl text-[var(--amber)]">Pague com Pix</p>
      {charge.qrCodeBase64 && (
        <img
          src={`data:image/png;base64,${charge.qrCodeBase64}`}
          alt="QR Code Pix para pagamento"
          className="mx-auto my-4 h-56 w-56 rounded-lg bg-white p-2"
        />
      )}
      <button
        onClick={() => { navigator.clipboard.writeText(charge.copiaECola); setCopiado(true); }}
        className="w-full rounded-lg border border-[var(--amber)] px-4 py-3 text-[var(--amber)]"
      >
        {copiado ? "Código copiado ✓" : "Copiar código Pix (copia e cola)"}
      </button>
      <p className="mt-3 text-sm text-[var(--cream)]/70" aria-live="polite">
        Aguardando pagamento… a tela confirma sozinha.
      </p>
    </div>
  );
}
