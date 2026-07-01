import crypto from "node:crypto";
import { MercadoPagoConfig, Payment } from "mercadopago";
import type {
  PaymentProvider, PixCharge, WebhookResult, CriarCobrancaArgs,
} from "./types";

function client() {
  return new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN!,
  });
}

function validaAssinatura(req: Request, dataId: string): boolean {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true; // not configured → skip (dev/sandbox); log-worthy in prod
  const sig = req.headers.get("x-signature") ?? "";
  const requestId = req.headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(
    sig.split(",").map((kv) => kv.split("=").map((s) => s.trim())),
  ) as { ts?: string; v1?: string };
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
  const hmac = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  // constant-time compare
  const a = Buffer.from(hmac);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const mercadoPagoProvider: PaymentProvider = {
  async criarCobrancaPix(args: CriarCobrancaArgs): Promise<PixCharge> {
    const payment = new Payment(client());
    const body = {
      transaction_amount: args.valorCentavos / 100,
      description: args.descricao,
      payment_method_id: "pix",
      external_reference: args.referenciaExterna,
      payer: { email: args.emailPagador ?? "sem-email@priesterhaus.com.br" },
    };
    const res = await payment.create({ body });
    const tx = res.point_of_interaction?.transaction_data;
    return {
      pagamentoId: String(res.id),
      qrCode: tx?.qr_code ?? "",
      qrCodeBase64: tx?.qr_code_base64 ?? "",
      copiaECola: tx?.qr_code ?? "",
    };
  },

  async tratarWebhook(req: Request): Promise<WebhookResult | null> {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({} as any));
    const paymentId =
      body?.data?.id ?? url.searchParams.get("data.id") ?? body?.id;
    if (!paymentId) return null;
    if (!validaAssinatura(req, String(paymentId))) return null;

    const payment = new Payment(client());
    const res = await payment.get({ id: String(paymentId) });
    return {
      pagamentoId: String(res.id),
      referenciaExterna: (res as any).external_reference ?? undefined,
      pago: res.status === "approved",
    };
  },
};
