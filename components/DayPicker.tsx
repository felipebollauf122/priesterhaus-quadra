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

  const celulas: (number | null)[] = [
    ...Array.from({ length: primeiroDiaSemana }, () => null),
    ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
  ];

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
          className="grid h-9 w-9 place-items-center rounded-md text-amber disabled:opacity-30"
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
        <h2 className="font-display text-lg font-bold uppercase tracking-[0.15em] text-cream">
          {MESES[mes]} <span className="text-cream-dim nums">{ano}</span>
        </h2>
        <button
          onClick={() => passo(1)}
          aria-label="Próximo mês"
          className="grid h-9 w-9 place-items-center rounded-md text-amber"
        >
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>

      {/* weekday header */}
      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[0.58rem] font-bold tracking-wider text-cream-dim">
        {DIAS_SEMANA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* day grid */}
      <div className="grid grid-cols-7 gap-1">
        {celulas.map((dia, i) => {
          if (dia === null) return <span key={`e${i}`} />;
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
              className={`nums grid aspect-square place-items-center rounded-full text-sm transition duration-150 hover:scale-105 disabled:opacity-25 ${
                active
                  ? "btn-gold reveal-pop font-bold"
                  : ehHoje
                  ? "border border-amber/50 text-amber"
                  : "text-cream hover:bg-madeira-3/40"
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
