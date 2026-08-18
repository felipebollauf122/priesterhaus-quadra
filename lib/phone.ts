export function normalizePhone(raw: string): string | null {
  let digits = (raw ?? "").replace(/\D/g, "");
  // Aceita e remove o "55" do Brasil (comum em números copiados do WhatsApp).
  if (digits.length === 12 || digits.length === 13) {
    if (digits.startsWith("55")) digits = digits.slice(2);
  }
  if (digits.length === 10 || digits.length === 11) return digits;
  return null;
}

export function formatPhone(normalized: string): string {
  const d = normalized;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return normalized;
}
