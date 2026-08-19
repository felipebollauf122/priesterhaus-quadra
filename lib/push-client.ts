"use client";

/** Utilitários de push do lado do navegador — usados pelo cliente e pelo admin. */

export function pushSuportado(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const w = window as unknown as { MSStream?: unknown };
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !w.MSStream;
}

/** App instalado na tela de início (PWA), não uma aba normal do navegador. */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

export function plataforma(): "ios" | "android" | "desktop" {
  if (isIOS()) return "ios";
  if (/Android/.test(navigator.userAgent)) return "android";
  return "desktop";
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSuportado()) return null;
  return navigator.serviceWorker.register("/sw.js");
}

/**
 * Pede permissão (se ainda não decidida) e inscreve no push. `enviar` recebe
 * o payload já pronto pra mandar pro endpoint certo (cliente ou admin).
 */
export async function inscreverPush(
  enviar: (body: { endpoint: string; keys: { p256dh: string; auth: string }; plataforma: string }) => Promise<void>,
): Promise<"ativado" | "negado" | "indisponivel"> {
  if (!pushSuportado()) return "indisponivel";
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return "indisponivel"; // VAPID não configurado neste ambiente
  if (isIOS() && !isStandalone()) return "indisponivel"; // Safari só permite push em app instalado

  if (Notification.permission === "denied") return "negado";
  if (Notification.permission === "default") {
    const resp = await Notification.requestPermission();
    if (resp !== "granted") return "negado";
  }

  const reg = await registrarServiceWorker();
  if (!reg) return "indisponivel";

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) as BufferSource,
    });
  }
  const json = sub.toJSON();
  await enviar({
    endpoint: json.endpoint!,
    keys: { p256dh: json.keys!.p256dh!, auth: json.keys!.auth! },
    plataforma: plataforma(),
  });
  return "ativado";
}
