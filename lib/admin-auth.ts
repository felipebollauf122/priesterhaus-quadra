import { supabaseAdmin } from "@/lib/supabase/server";

export type AdminSession = { id: string; nome: string | null };

/** Valida o Bearer token (Supabase Auth) e confirma que existe um perfil admin. */
export async function getAdminFromRequest(req: Request): Promise<AdminSession | null> {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  if (!token) return null;

  const db = supabaseAdmin();
  const { data: userData, error } = await db.auth.getUser(token);
  if (error || !userData?.user) return null;

  const { data: perfil } = await db
    .from("perfis")
    .select("id, nome")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!perfil) return null;

  return { id: perfil.id, nome: perfil.nome };
}
