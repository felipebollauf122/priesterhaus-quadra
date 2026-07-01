import type { PaymentProvider } from "./types";
import { mercadoPagoProvider } from "./mercadopago";

export function getPaymentProvider(): PaymentProvider {
  return mercadoPagoProvider;
}
