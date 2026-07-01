"use client";
import { useState } from "react";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

const statusCls: Record<string, string> = {
  confirmada: "text-musgo",
  pendente: "text-amber",
  cancelada: "text-cream-dim line-through",
  expirada: "text-cream-dim",
};

export default function Admin() {
  const [senha, setSenha] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [reservas, setReservas] = useState<any[]>([]);
  const [erro, setErro] = useState("");

  async function carregar() {
    setErro("");
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": senha },
      body: JSON.stringify({ acao: "listar" }),
    });
    if (r.status === 401) {
      setErro("Senha incorreta.");
      return;
    }
    const j = await r.json();
    setReservas(j.reservas);
    setAutenticado(true);
  }
  async function cancelar(id: string) {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": senha },
      body: JSON.stringify({ acao: "cancelar", id }),
    });
    carregar();
  }

  if (!autenticado) {
    return (
      <main className="mx-auto max-w-sm px-4 py-20">
        <h1 className="font-display text-4xl tracking-wide text-cream text-center">
          Painel
        </h1>
        <p className="mb-6 text-center text-xs uppercase tracking-[0.3em] text-amber">
          Priester House
        </p>
        <div className="enamel--free rounded-xl p-5">
          <label className="block text-sm text-cream-dim">
            Senha
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && carregar()}
              className="mt-1 w-full rounded-lg border border-madeira-3 bg-brasa p-3 text-cream focus:border-amber"
            />
          </label>
          {erro && (
            <p className="mt-2 text-sm text-croceta" role="alert">
              {erro}
            </p>
          )}
          <button
            onClick={carregar}
            className="brass mt-4 w-full rounded-xl px-4 py-3 font-display text-xl tracking-wide"
          >
            Entrar
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl tracking-wide text-cream">Agenda</h1>
      <p className="mb-4 text-xs uppercase tracking-widest text-cream-dim">
        {reservas.length} reservas
      </p>
      <div className="overflow-hidden rounded-xl border border-madeira-3">
        <table className="w-full text-sm nums">
          <thead className="bg-madeira text-[0.65rem] uppercase tracking-wider text-cream-dim">
            <tr>
              <th className="p-2 text-left">Data</th>
              <th className="p-2">Hora</th>
              <th className="p-2 text-left">Cliente</th>
              <th className="p-2">Status</th>
              <th className="p-2">Valor</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {reservas.map((r) => (
              <tr key={r.id} className="border-t border-madeira-3">
                <td className="p-2">{r.data}</td>
                <td className="p-2 text-center font-semibold text-cream">{r.hora_inicio}:00</td>
                <td className="p-2 text-cream-dim">
                  {r.nome}
                  <br />
                  <span className="text-xs">{formatPhone(r.telefone)}</span>
                </td>
                <td className={`p-2 text-center text-xs font-bold uppercase ${statusCls[r.status] ?? "text-cream"}`}>
                  {r.status}
                </td>
                <td className="p-2 text-center text-amber">{formatBRL(r.valor_centavos)}</td>
                <td className="p-2 text-right">
                  {r.status !== "cancelada" && (
                    <button onClick={() => cancelar(r.id)} className="text-xs font-semibold text-croceta">
                      Cancelar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
