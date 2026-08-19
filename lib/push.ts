import "server-only";
import webpush, { WebPushError } from "web-push";
import { supabaseAdmin } from "@/lib/supabase/server";

// Configurado sob demanda (não no carregamento do módulo) — sem as chaves
// VAPID configuradas no ambiente, push fica desligado em vez de derrubar o
// build/deploy inteiro (mesmo espírito do modo demo do Pix).
let vapidPronto = false;
function garantirVapid(): boolean {
  if (vapidPronto) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    console.warn("[push] VAPID não configurado — notificações push desativadas.");
    return false;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:contato@priesterhaus.com.br", pub, priv);
  vapidPronto = true;
  return true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

type Subscription = { id: string; endpoint: string; p256dh: string; auth: string };

/**
 * Envia para uma lista de inscrições, removendo do banco qualquer endpoint
 * que o navegador já descartou (410/404 — desinstalou o app, limpou dados...).
 */
async function sendToSubscriptions(subs: Subscription[], payload: PushPayload) {
  if (subs.length === 0 || !garantirVapid()) return;
  const db = supabaseAdmin();
  const mortas: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          },
          JSON.stringify(payload),
        );
      } catch (err) {
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
          mortas.push(s.id);
        } else {
          console.error("[push] falha ao enviar:", err);
        }
      }
    }),
  );

  if (mortas.length > 0) {
    await db.from("push_subscriptions").delete().in("id", mortas);
  }
}

/** Notifica todos os dispositivos inscritos do painel administrativo. */
export async function enviarPushAdmin(payload: PushPayload, db = supabaseAdmin()) {
  const { data } = await db
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .not("admin_id", "is", null);
  await sendToSubscriptions(data ?? [], payload);
}

/** Notifica os dispositivos inscritos de um cliente pelo telefone (identidade do app). */
export async function enviarPushCliente(telefone: string, payload: PushPayload, db = supabaseAdmin()) {
  const { data } = await db
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("telefone", telefone);
  await sendToSubscriptions(data ?? [], payload);
}
