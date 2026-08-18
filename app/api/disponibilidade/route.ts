import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { computeSlots } from "@/lib/availability";
import { getHorariosFuncionamento } from "@/lib/horarios";
import { getHorasBloqueadas } from "@/lib/bloqueios";
import { getQuadraAtiva } from "@/lib/quadras";
import { slotsForDate } from "@/lib/slots";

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

  const [horarios, quadra, { data: res }] = await Promise.all([
    getHorariosFuncionamento(db),
    getQuadraAtiva(db),
    db.from("reservas").select("hora_inicio").eq("data", data)
      .in("status", ["pendente", "confirmada"]),
  ]);
  const bloqueados = await getHorasBloqueadas(data, slotsForDate(data, horarios), db);

  const ocupados = (res ?? []).map((r) => r.hora_inicio);
  return NextResponse.json({
    data,
    preco: quadra.preco_hora_centavos,
    slots: computeSlots(data, ocupados, bloqueados, horarios),
  });
}
