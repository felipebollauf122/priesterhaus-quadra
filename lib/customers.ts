import { supabaseAdmin } from "@/lib/supabase/server";

export async function registrarReservaConfirmada(
  telefone: string,
  nome: string,
  valorCentavos: number,
  data: string,
  db = supabaseAdmin(),
) {
  const { data: existing } = await db
    .from("clientes").select("*").eq("telefone", telefone).maybeSingle();

  if (!existing) {
    await db.from("clientes").insert({
      telefone, nome,
      total_reservas: 1,
      total_gasto_centavos: valorCentavos,
      ultimo_jogo: data,
    });
    return;
  }
  await db.from("clientes").update({
    nome,
    total_reservas: existing.total_reservas + 1,
    total_gasto_centavos: existing.total_gasto_centavos + valorCentavos,
    ultimo_jogo: data > (existing.ultimo_jogo ?? "") ? data : existing.ultimo_jogo,
  }).eq("telefone", telefone);
}
