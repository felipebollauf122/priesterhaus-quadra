"use client";
import { useState } from "react";
import { todayInSP } from "@/lib/datetime";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Monthly calendar card — pick any future date. ‹ Month › header, 3-letter
 * weekday row, selected day = filled gold disc. Past days are disabled.
 */

const DIAS_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/** yyyy-mm-dd for a given year/month(0-11)/day, zero-padded. */
function ymd(ano: number, mes: number, dia: number): string {
  const mm = String(mes + 1).padStart(2, "0");
  const dd = String(dia).padStart(2, "0");
  return `${ano}-${mm}-${dd}`;
}

export function DayPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (d: string) => void;
}) {
  const hoje = todayInSP(new Date());
  const [hojeAno, hojeMes] = hoje.split("-").map(Number);

  // Which month is shown — start on the selected value's month.
  const [selAno, selMes] = value.split("-").map(Number);
  const [ano, setAno] = useState(selAno);
  const [mes, setMes] = useState(selMes - 1); // 0-11

  // Don't allow navigating to months before the current one.
  const noMesAtual = ano === hojeAno && mes === hojeMes - 1;

  const primeiroDiaSemana = new Date(Date.UTC(ano, mes, 1)).getUTCDay(); // 0=Sun
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const diasMesAnterior = new Date(Date.UTC(ano, mes, 0)).getUTCDate();

  type Celula = { dia: number; fora: boolean };
  const celulas: Celula[] = [
    ...Array.from({ length: primeiroDiaSemana }, (_, i) => ({
      dia: diasMesAnterior - primeiroDiaSemana + i + 1,
      fora: true,
    })),
    ...Array.from({ length: diasNoMes }, (_, i) => ({ dia: i + 1, fora: false })),
  ];
  const restante = (7 - (celulas.length % 7)) % 7;
  for (let i = 0; i < restante; i++) celulas.push({ dia: i + 1, fora: true });

  function passo(delta: number) {
    let m = mes + delta;
    let a = ano;
    if (m < 0) { m = 11; a -= 1; }
    if (m > 11) { m = 0; a += 1; }
    setMes(m);
    setAno(a);
  }

  return (
    <section className="card p-4">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => passo(-1)}
          disabled={noMesAtual}
          aria-label="Mês anterior"
          className="grid h-9 w-9 place-items-center rounded-md text-amber-light transition active:scale-90 disabled:opacity-25"
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
        <h2 className="text-[1.05rem] text-cream" style={{ fontFamily: "Georgia, serif" }}>
          {MESES[mes]} <span className="text-cream-dim nums">{ano}</span>
        </h2>
        <button
          onClick={() => passo(1)}
          aria-label="Próximo mês"
          className="grid h-9 w-9 place-items-center rounded-md text-amber-light transition active:scale-90"
        >
          <ChevronRight size={22} aria-hidden />
        </button>
      </div>

      {/* weekday header */}
      <div className="mb-2.5 grid grid-cols-7 gap-1 text-center text-[0.68rem] text-cream/70">
        {DIAS_SEMANA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* day grid */}
      <div className="grid grid-cols-7 gap-y-1.5">
        {celulas.map(({ dia, fora }, i) => {
          if (fora) {
            return (
              <span key={`o${i}`} className="nums mx-auto grid h-9.5 w-9.5 place-items-center text-sm text-cream-dim/40">
                {dia}
              </span>
            );
          }
          const iso = ymd(ano, mes, dia);
          const passado = iso < hoje;
          const active = iso === value;
          const ehHoje = iso === hoje;
          return (
            <button
              key={iso}
              disabled={passado}
              onClick={() => onChange(iso)}
              aria-pressed={active}
              className={`nums mx-auto grid h-9.5 w-9.5 place-items-center rounded-full text-sm transition disabled:opacity-25 ${
                active
                  ? "pop-in bg-linear-to-b from-amber-light to-amber-deep font-bold text-[#171006] shadow-[0_2px_12px_rgba(212,166,70,.35)]"
                  : ehHoje
                  ? "border border-amber/50 text-amber active:scale-90"
                  : "text-cream active:scale-90 hover:bg-madeira-3/40"
              }`}
            >
              {dia}
            </button>
          );
        })}
      </div>
    </section>
  );
}
