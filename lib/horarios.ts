import { supabaseAdmin } from "@/lib/supabase/server";

export type Horario = {
  dia_semana: number; // 0=domingo ... 6=sábado
  hora_abertura: number;
  hora_fechamento: number;
  ativo: boolean;
};

/** Regras vigentes hoje — usado como fallback e nos testes. */
export const HORARIOS_PADRAO: Horario[] = [
  { dia_semana: 0, hora_abertura: 11, hora_fechamento: 22, ativo: true }, // domingo
  { dia_semana: 1, hora_abertura: 17, hora_fechamento: 22, ativo: true },
  { dia_semana: 2, hora_abertura: 17, hora_fechamento: 22, ativo: true },
  { dia_semana: 3, hora_abertura: 17, hora_fechamento: 22, ativo: true },
  { dia_semana: 4, hora_abertura: 17, hora_fechamento: 22, ativo: true },
  { dia_semana: 5, hora_abertura: 17, hora_fechamento: 22, ativo: true },
  { dia_semana: 6, hora_abertura: 11, hora_fechamento: 22, ativo: true }, // sábado
];

export async function getHorariosFuncionamento(db = supabaseAdmin()): Promise<Horario[]> {
  const { data, error } = await db
    .from("horarios_funcionamento")
    .select("dia_semana, hora_abertura, hora_fechamento, ativo");
  if (error || !data || data.length === 0) return HORARIOS_PADRAO;
  return data;
}
