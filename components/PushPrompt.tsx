"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Share, SquarePlus, X } from "lucide-react";
import { pushSuportado, isIOS, isStandalone, inscreverPush } from "@/lib/push-client";

const DISMISS_KEY = "push-prompt-dismissed-em";
const DIAS_SEM_INSISTIR = 4;

async function enviarInscricaoCliente(body: { endpoint: string; keys: { p256dh: string; auth: string }; plataforma: string }) {
  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function foiDispensadoRecentemente(): boolean {
  const em = localStorage.getItem(DISMISS_KEY);
  if (!em) return false;
  const dias = (Date.now() - Number(em)) / 86_400_000;
  return dias < DIAS_SEM_INSISTIR;
}

/**
 * Prompt de ativação de push do cliente — pede permissão na primeira vez que
 * abre o app; no iPhone (Safari só entrega push a app instalado na tela de
 * início) mostra um mini-tutorial de instalação em vez do prompt nativo.
 */
export function PushPrompt() {
  const pathname = usePathname();
  const [modo, setModo] = useState<"nada" | "instalar-ios" | "pedir-permissao">("nada");
  const [ativando, setAtivando] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) return;

    // Permissão já concedida antes — garante a inscrição sem mostrar nada
    // (cobre o caso de storage limpo / inscrição perdida).
    if (pushSuportado() && Notification.permission === "granted") {
      inscreverPush(enviarInscricaoCliente);
      return;
    }
    if (foiDispensadoRecentemente()) return;

    if (isIOS() && !isStandalone()) {
      setModo("instalar-ios");
      return;
    }
    if (pushSuportado() && Notification.permission === "default") {
      setModo("pedir-permissao");
    }
  }, [pathname]);

  function dispensar() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setModo("nada");
  }

  async function ativar() {
    setAtivando(true);
    const resultado = await inscreverPush(enviarInscricaoCliente);
    setAtivando(false);
    if (resultado !== "indisponivel") dispensar();
  }

  if (modo === "nada") return null;

  return (
    <div className="pop-in fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm sm:bottom-6">
      <div className="card relative p-4">
        <button
          onClick={dispensar}
          aria-label="Fechar"
          className="absolute right-3 top-3 text-cream-dim transition active:scale-90"
        >
          <X size={16} aria-hidden />
        </button>

        {modo === "instalar-ios" ? (
          <>
            <p className="font-display pr-6 text-sm tracking-wide text-amber-light">Instale o app</p>
            <p className="mt-1.5 text-sm text-cream">
              Adicione a Quadra Priesterhaus à tela de início pra receber lembrete da sua reserva.
            </p>
            <div className="mt-3 space-y-2 text-xs text-cream-dim">
              <p className="flex items-center gap-2">
                <Share size={15} className="shrink-0 text-amber" aria-hidden />
                Toque em <span className="text-cream">Compartilhar</span> na barra do Safari
              </p>
              <p className="flex items-center gap-2">
                <SquarePlus size={15} className="shrink-0 text-amber" aria-hidden />
                Escolha <span className="text-cream">&quot;Adicionar à Tela de Início&quot;</span>
              </p>
            </div>
          </>
        ) : (
          <>
            <p className="font-display flex items-center gap-2 pr-6 text-sm tracking-wide text-amber-light">
              <Bell size={16} aria-hidden /> Ativar lembretes
            </p>
            <p className="mt-1.5 text-sm text-cream">
              A gente te avisa um dia antes e algumas horas antes da sua reserva.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={ativar}
                disabled={ativando}
                className="btn-gold flex-1 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider disabled:opacity-60"
              >
                {ativando ? "Ativando…" : "Ativar"}
              </button>
              <button
                onClick={dispensar}
                className="btn-outline flex-1 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wider"
              >
                Agora não
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
