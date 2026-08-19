import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";

/**
 * Inscrição de push do CLIENTE (sem login — mesma identidade por telefone
 * usada no resto do app). Chamada ao abrir o site (telefone ainda desconhecido)
 * e de novo ao confirmar uma reserva (agora com telefone, pra virar alvo dos
 * lembretes).
 */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const { endpoint, keys, plataforma } = b;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return NextResponse.json({ error: "inscrição inválida" }, { status: 400 });
  }
  const telefone = b.telefone ? normalizePhone(b.telefone) : null;

  const db = supabaseAdmin();
  const { error } = await db.from("push_subscriptions").upsert(
    {
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      telefone,
      plataforma: plataforma ?? null,
      atualizada_em: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  if (!b.endpoint) return NextResponse.json({ error: "endpoint obrigatório" }, { status: 400 });
  const db = supabaseAdmin();
  await db.from("push_subscriptions").delete().eq("endpoint", b.endpoint);
  return NextResponse.json({ ok: true });
}
