import { MercadoPagoConfig, Payment } from "mercadopago";
import type {
  PaymentProvider, PixCharge, WebhookResult, CriarCobrancaArgs,
} from "./types";

function client() {
  return new MercadoPagoConfig({
    accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN!,
  });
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

    const payment = new Payment(client());
    const res = await payment.get({ id: String(paymentId) });
    return { pagamentoId: String(res.id), pago: res.status === "approved" };
  },
};
