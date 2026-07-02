"use client";
import { useState } from "react";
import { todayInSP } from "@/lib/datetime";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Monthly calendar — pick any future date (next month, next year…). Fixed grid,
 * no horizontal scroll. ‹ › step by month. Past days are disabled.
 */

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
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
    <section className="px-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-xl tracking-wide text-cream">
          {MESES[mes]} <span className="text-cream-dim nums">{ano}</span>
        </h2>
        <div className="flex gap-1">
          <button
            onClick={() => passo(-1)}
            disabled={noMesAtual}
            aria-label="Mês anterior"
            className="grid h-9 w-9 place-items-center rounded-md border border-madeira-3 text-cream disabled:opacity-30"
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            onClick={() => passo(1)}
            aria-label="Próximo mês"
            className="grid h-9 w-9 place-items-center rounded-md border border-madeira-3 text-cream"
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>

      {/* weekday header */}
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[0.6rem] font-semibold uppercase tracking-wider text-cream-dim">
        {DIAS_SEMANA.map((d, i) => (
          <span key={i} className={i === 0 || i === 6 ? "text-croceta" : ""}>
            {d}
          </span>
        ))}
      </div>

      {/* day grid */}
      <div className="grid grid-cols-7 gap-1">
        {celulas.map((dia, i) => {
          if (dia === null) return <span key={`e${i}`} />;
          const iso = ymd(ano, mes, dia);
          const dow = new Date(Date.UTC(ano, mes, dia)).getUTCDay();
          const fds = dow === 0 || dow === 6;
          const passado = iso < hoje;
          const active = iso === value;
          const ehHoje = iso === hoje;
          return (
            <button
              key={iso}
              disabled={passado}
              onClick={() => onChange(iso)}
              aria-pressed={active}
              className={`nums grid aspect-square place-items-center rounded-md border text-sm transition disabled:opacity-25 ${
                active
                  ? "border-amber bg-[rgba(232,165,75,0.16)] font-bold text-amber"
                  : ehHoje
                  ? "border-amber/40 text-cream"
                  : "border-transparent hover:border-madeira-3"
              } ${fds && !active ? "text-croceta" : !active ? "text-cream" : ""}`}
            >
              {dia}
            </button>
          );
        })}
      </div>
    </section>
  );
}
