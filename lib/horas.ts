function hh(h: number): string {
  return `${String(h).padStart(2, "0")}:00`;
}

export function somaCentavos(horas: number[], precoHora: number): number {
  return horas.length * precoHora;
}

export function saoContiguas(horas: number[]): boolean {
  const s = [...horas].sort((a, b) => a - b);
  for (let i = 1; i < s.length; i++) {
    if (s[i] !== s[i - 1] + 1) return false;
  }
  return true;
}

export function formatFaixaHoras(horas: number[]): string {
  const s = [...horas].sort((a, b) => a - b);
  if (saoContiguas(s)) {
    return `${hh(s[0])}–${hh(s[s.length - 1] + 1)}`;
  }
  return s.map(hh).join(", ");
}

const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O, 1/I

export function gerarCodigoReserva(): string {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)];
  }
  return out;
}
