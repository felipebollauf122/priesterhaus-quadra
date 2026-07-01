export type PixCharge = {
  pagamentoId: string;
  qrCode: string;
  qrCodeBase64: string;
  copiaECola: string;
};

export type WebhookResult = { pagamentoId: string; referenciaExterna?: string; pago: boolean };

export type CriarCobrancaArgs = {
  valorCentavos: number;
  descricao: string;
  referenciaExterna: string; // our reservation id
  emailPagador?: string;
};

export interface PaymentProvider {
  criarCobrancaPix(args: CriarCobrancaArgs): Promise<PixCharge>;
  tratarWebhook(req: Request): Promise<WebhookResult | null>;
}
