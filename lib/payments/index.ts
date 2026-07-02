import type { PaymentProvider } from "./types";
import { mercadoPagoProvider } from "./mercadopago";
import { demoProvider } from "./demo";

/** True when no real Mercado Pago credentials are configured. */
export function isDemoMode(): boolean {
  return !process.env.MERCADOPAGO_ACCESS_TOKEN;
}

export function getPaymentProvider(): PaymentProvider {
  return isDemoMode() ? demoProvider : mercadoPagoProvider;
}
