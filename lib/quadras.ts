import { supabaseAdmin } from "@/lib/supabase/server";

export type Quadra = {
  id: string | null;
  nome: string;
  preco_hora_centavos: number;
  ativa: boolean;
};

/** Regras vigentes — usado enquanto a migration 0002 não foi aplicada. */
const QUADRA_PADRAO: Quadra = {
  id: null,
  nome: "Quadra",
  preco_hora_centavos: 5000,
  ativa: true,
};

/** A única quadra ativa hoje. A arquitetura já suporta várias no futuro. */
export async function getQuadraAtiva(db = supabaseAdmin()): Promise<Quadra> {
  const { data, error } = await db
    .from("quadras")
    .select("id, nome, preco_hora_centavos, ativa")
    .eq("ativa", true)
    .order("criada_em")
    .limit(1)
    .single();
  if (error || !data) return QUADRA_PADRAO;
  return data;
}
