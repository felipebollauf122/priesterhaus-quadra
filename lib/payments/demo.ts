import type {
  PaymentProvider,
  PixCharge,
  WebhookResult,
  CriarCobrancaArgs,
} from "./types";

/**
 * Demo payment provider — used when MERCADOPAGO_ACCESS_TOKEN is not set.
 * Produces a realistic-looking (but fake) Pix QR code and copia-e-cola so the
 * client can preview the payment screen before real credentials are wired up.
 * It never charges anyone. The reservation is auto-confirmed shortly after so
 * the full flow (QR → confirmation) can be demonstrated end to end.
 */

/** Deterministic pseudo-random 0..1 from a string seed (mulberry32-ish). */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build a QR-looking SVG (position squares + pseudo-random modules), base64. */
function fakeQrBase64(seed: string): string {
  const N = 25; // modules per side
  const cell = 8;
  const size = N * cell;
  const rnd = seeded(seed);
  const isFinder = (x: number, y: number) => {
    const inBox = (bx: number, by: number) =>
      x >= bx && x < bx + 7 && y >= by && y < by + 7;
    return inBox(0, 0) || inBox(N - 7, 0) || inBox(0, N - 7);
  };
  const finderFilled = (x: number, y: number) => {
    const rel = (bx: number, by: number) => ({ rx: x - bx, ry: y - by });
    const boxes = [
      [0, 0],
      [N - 7, 0],
      [0, N - 7],
    ];
    for (const [bx, by] of boxes) {
      if (x >= bx && x < bx + 7 && y >= by && y < by + 7) {
        const rx = x - bx;
        const ry = y - by;
        const edge = rx === 0 || rx === 6 || ry === 0 || ry === 6;
        const core = rx >= 2 && rx <= 4 && ry >= 2 && ry <= 4;
        return edge || core;
      }
    }
    void rel;
    return false;
  };

  let rects = "";
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let on: boolean;
      if (isFinder(x, y)) on = finderFilled(x, y);
      else on = rnd() > 0.5;
      if (on) rects += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`;
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" fill="#ffffff"/>` +
    `<g fill="#111111">${rects}</g></svg>`;
  return Buffer.from(svg, "utf8").toString("base64");
}

/** A plausible-looking Pix copia-e-cola (BR Code / EMV-ish), clearly a demo. */
function fakeCopiaECola(ref: string): string {
  const short = ref.replace(/-/g, "").slice(0, 12).toUpperCase();
  return (
    "00020126360014BR.GOV.BCB.PIX0114DEMO-PRIESTER" +
    "5204000053039865802BR5913PRIESTER HOUSE6009JARAGUA" +
    `62190515${short}6304DEMO`
  );
}

export const demoProvider: PaymentProvider = {
  async criarCobrancaPix(args: CriarCobrancaArgs): Promise<PixCharge> {
    const id = `demo-${args.referenciaExterna}`;
    return {
      pagamentoId: id,
      qrCode: fakeCopiaECola(args.referenciaExterna),
      qrCodeBase64: fakeQrBase64(args.referenciaExterna),
      copiaECola: fakeCopiaECola(args.referenciaExterna),
    };
  },

  // Demo mode never receives real webhooks; confirmation is driven client-side.
  async tratarWebhook(): Promise<WebhookResult | null> {
    return null;
  },
};
