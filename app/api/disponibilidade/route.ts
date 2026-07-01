import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { computeSlots } from "@/lib/availability";
import { PRECO_HORA_CENTAVOS } from "@/lib/money";

export async function GET(req: NextRequest) {
  const data = req.nextUrl.searchParams.get("data");
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return NextResponse.json({ error: "data inválida" }, { status: 400 });
  }
  const db = supabaseAdmin();

  // Free up expired pending holds so their slots reappear.
  await db
    .from("reservas")
    .update({ status: "expirada" })
    .eq("status", "pendente")
    .lt("expira_em", new Date().toISOString());

  const [{ data: res }, { data: blk }] = await Promise.all([
    db.from("reservas").select("hora_inicio").eq("data", data)
      .in("status", ["pendente", "confirmada"]),
    db.from("bloqueios").select("hora_inicio").eq("data", data),
  ]);

  const ocupados = (res ?? []).map((r) => r.hora_inicio);
  const bloqueados = (blk ?? []).map((b) => b.hora_inicio);
  return NextResponse.json({
    data,
    preco: PRECO_HORA_CENTAVOS,
    slots: computeSlots(data, ocupados, bloqueados),
  });
}
