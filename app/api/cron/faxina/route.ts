import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET>
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const limite = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);

  // Expire stale pending holds.
  await db.from("reservas").update({ status: "expirada" })
    .eq("status", "pendente").lt("expira_em", new Date().toISOString());

  // Delete anything older than 30 days (profiles were already updated on confirm).
  const { count } = await db.from("reservas")
    .delete({ count: "exact" }).lt("data", limite);

  return NextResponse.json({ ok: true, apagadas: count ?? 0 });
}
