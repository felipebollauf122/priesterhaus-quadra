import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

/** `id` é o grupoId — cobre reserva de 1 hora (grupo de tamanho 1) e de várias. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const db = supabaseAdmin();
  const { data } = await db
    .from("reservas")
    .select("status, codigo, data, hora_inicio, valor_centavos")
    .eq("grupo_id", id)
    .order("hora_inicio");
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "não encontrada" }, { status: 404 });
  }
  // Todas as linhas do grupo compartilham status (transicionam juntas).
  const status = data[0].status;
  const horas = data.map((r) => r.hora_inicio);
  const valorTotal = data.reduce((s, r) => s + r.valor_centavos, 0);
  return NextResponse.json({
    status, codigo: data[0].codigo, data: data[0].data, horas, valorTotal,
  });
}
