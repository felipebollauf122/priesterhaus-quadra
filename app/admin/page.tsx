"use client";
import { useState } from "react";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

export default function Admin() {
  const [senha, setSenha] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [reservas, setReservas] = useState<any[]>([]);

  async function carregar() {
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": senha },
      body: JSON.stringify({ acao: "listar" }),
    });
    if (r.status === 401) { alert("Senha incorreta."); return; }
    const j = await r.json();
    setReservas(j.reservas); setAutenticado(true);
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
      <main className="mx-auto max-w-sm px-4 py-16">
        <h1 className="font-display text-2xl text-[var(--amber)]">Painel Priester House</h1>
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)}
          placeholder="Senha" className="mt-4 w-full rounded-lg border border-[var(--surface-2)] bg-[var(--bg)] p-3 text-[var(--cream)]" />
        <button onClick={carregar} className="mt-3 w-full rounded-lg bg-[var(--amber)] px-4 py-3 font-semibold text-[var(--bg)]">Entrar</button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-2xl text-[var(--amber)]">Agenda</h1>
      <table className="mt-4 w-full text-sm nums">
        <thead className="text-[var(--cream)]/60"><tr>
          <th className="text-left">Data</th><th>Hora</th><th className="text-left">Cliente</th>
          <th>Status</th><th>Valor</th><th></th>
        </tr></thead>
        <tbody>
          {reservas.map((r) => (
            <tr key={r.id} className="border-t border-[var(--surface-2)]">
              <td>{r.data}</td>
              <td className="text-center">{r.hora_inicio}:00</td>
              <td>{r.nome} · {formatPhone(r.telefone)}</td>
              <td className="text-center">{r.status}</td>
              <td className="text-center">{formatBRL(r.valor_centavos)}</td>
              <td className="text-right">
                {r.status !== "cancelada" && (
                  <button onClick={() => cancelar(r.id)} className="text-[var(--croceta)]">Cancelar</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
