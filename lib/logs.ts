import { supabaseAdmin } from "@/lib/supabase/server";

export async function registrarLog(
  adminId: string,
  acao: string,
  entidadeTipo?: string,
  entidadeId?: string,
  detalhes?: Record<string, unknown>,
  db = supabaseAdmin(),
): Promise<void> {
  await db.from("logs_admin").insert({
    admin_id: adminId,
    acao,
    entidade_tipo: entidadeTipo ?? null,
    entidade_id: entidadeId ?? null,
    detalhes: detalhes ?? null,
  });
}
