import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { notificarPixExpirado } from "@/lib/notifications";

export async function GET(req: NextRequest) {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const limite = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);

  // Expire stale pending holds — venda perdida, o admin quer saber.
  const { data: expiradas } = await db.from("reservas").update({ status: "expirada" })
    .eq("status", "pendente").lt("expira_em", new Date().toISOString())
    .select("grupo_id, nome, telefone, data, hora_inicio, valor_centavos");

  const grupos = new Map<string, { nome: string; telefone: string; data: string; horas: number[]; valorCentavos: number }>();
  for (const r of expiradas ?? []) {
    const g = grupos.get(r.grupo_id);
    if (g) { g.horas.push(r.hora_inicio); g.valorCentavos += r.valor_centavos; }
    else grupos.set(r.grupo_id, { nome: r.nome, telefone: r.telefone, data: r.data, horas: [r.hora_inicio], valorCentavos: r.valor_centavos });
  }
  for (const g of grupos.values()) await notificarPixExpirado(g, db);

  // Delete anything older than 30 days (profiles were already updated on confirm).
  const { count } = await db.from("reservas")
    .delete({ count: "exact" }).lt("data", limite);

  return NextResponse.json({ ok: true, apagadas: count ?? 0, pixExpirados: grupos.size });
}
