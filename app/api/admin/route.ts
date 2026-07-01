import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { checkAdmin } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  if (!checkAdmin(req)) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const b = await req.json();
  const db = supabaseAdmin();

  if (b.acao === "listar") {
    const { data } = await db.from("reservas").select("*")
      .gte("data", b.data ?? "1900-01-01").order("data").order("hora_inicio");
    return NextResponse.json({ reservas: data ?? [] });
  }
  if (b.acao === "bloquear") {
    const { error } = await db.from("bloqueios")
      .insert({ data: b.data, hora_inicio: b.hora, motivo: b.motivo ?? null });
    return NextResponse.json({ ok: !error, error: error?.message });
  }
  if (b.acao === "cancelar") {
    const { error } = await db.from("reservas")
      .update({ status: "cancelada" }).eq("id", b.id);
    return NextResponse.json({ ok: !error, error: error?.message });
  }
  return NextResponse.json({ error: "ação desconhecida" }, { status: 400 });
}
