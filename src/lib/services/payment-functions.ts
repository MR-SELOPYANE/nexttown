import { createServerFn } from "@tanstack/react-start";
import { PaymentWebhookService } from "./payment-webhook-service";
import type { ProviderWebhookEvent, ProviderStatementLine } from "./payment-service";

export const receivePaymentWebhookFn = createServerFn({ method: "POST" })
  .validator((data: ProviderWebhookEvent) => data)
  .handler(async ({ data }) => PaymentWebhookService.receive(data));

export const reconcilePaymentStatementFn = createServerFn({ method: "POST" })
  .validator((data: { statement: ProviderStatementLine[] }) => data)
  .handler(async ({ data }) => PaymentWebhookService.reconciliation(data.statement));
