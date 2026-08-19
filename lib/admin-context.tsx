"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AdminNav } from "@/components/admin/AdminNav";
import { NotificationBell } from "@/components/admin/NotificationBell";

type AdminAuth = {
  token: string;
  nome: string | null;
  chamar: (acao: string, body?: Record<string, unknown>) => Promise<any>;
  sair: () => void;
};

const Ctx = createContext<AdminAuth | null>(null);

/** Hook usado por qualquer página dentro de /admin para pegar o token e chamar a API. */
export function useAdminAuth(): AdminAuth {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAdminAuth precisa estar dentro do layout /admin");
  return ctx;
}

type Sessao = { token: string; nome: string | null };

const campoCls =
  "mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber";

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [sb] = useState(() => supabaseBrowser());
  const [sessao, setSessao] = useState<Sessao | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => {
      const s = data.session;
      setSessao(s ? { token: s.access_token, nome: (s.user.user_metadata as any)?.nome ?? s.user.email ?? null } : null);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_evt, s) => {
      setSessao(s ? { token: s.access_token, nome: (s.user.user_metadata as any)?.nome ?? s.user.email ?? null } : null);
    });
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  async function entrar() {
    setErro("");
    setEntrando(true);
    const { error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) setErro("E-mail ou senha incorretos.");
    setEntrando(false);
  }

  if (sessao === undefined) return null;

  if (sessao === null) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/priesterhaus-logo.png" alt="" width={96} className="mx-auto" />
        <h1 className="font-display mt-3 text-center text-2xl font-bold uppercase tracking-[0.12em] text-cream">
          Priesterhaus
        </h1>
        <p className="mb-6 text-center text-[0.65rem] uppercase tracking-[0.3em] text-amber">
          Painel administrativo
        </p>
        <div className="card p-5">
          <label className="block text-sm text-cream-dim">
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && entrar()}
              className={campoCls}
            />
          </label>
          <label className="mt-3 block text-sm text-cream-dim">
            Senha
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && entrar()}
              className={campoCls}
            />
          </label>
          {erro && (
            <p className="mt-2 text-sm text-croceta" role="alert">{erro}</p>
          )}
          <button
            onClick={entrar}
            disabled={entrando}
            className="btn-gold mt-4 w-full rounded-xl px-4 py-3 font-display text-base font-bold uppercase tracking-widest disabled:opacity-60"
          >
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </main>
    );
  }

  async function chamar(acao: string, body: Record<string, unknown> = {}) {
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${sessao!.token}`,
      },
      body: JSON.stringify({ acao, ...body }),
    });
    return r.json();
  }

  return (
    <Ctx.Provider value={{ token: sessao.token, nome: sessao.nome, chamar, sair: () => sb.auth.signOut() }}>
      <NotificationBell />
      <div className="pb-16 pt-16 md:pb-0 md:pl-56">{children}</div>
      <AdminNav />
    </Ctx.Provider>
  );
}
