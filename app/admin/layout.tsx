import { AdminAuthProvider } from "@/lib/admin-context";

// O painel é sempre autenticado e depende de sessão em tempo real — não faz
// sentido (nem é seguro) pré-renderizar estaticamente no build. Isso também
// evita que o build quebre se as env vars do Supabase ainda não estiverem
// configuradas no ambiente de deploy.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminAuthProvider>{children}</AdminAuthProvider>;
}
