import { createServerFn } from "@tanstack/react-start";
import { PaymentService, type PaymentProvider } from "../../../lib/services/payment-service";

export const POST = createServerFn({ method: "POST" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const userId = String(data.userId ?? "");
    const amount = Number(data.amount ?? 0);
    const provider = (data.provider as PaymentProvider) ?? "payfast";
    const reference = data.reference ? String(data.reference) : undefined;
    const purpose = ((data.purpose as string) as "topup" | "escrow" | "withdrawal") ?? "topup";
    const idempotencyKey = data.idempotencyKey ? String(data.idempotencyKey) : undefined;

    const intent = PaymentService.beginCheckout(userId, amount, provider, reference, purpose, idempotencyKey);
    return {
      intentId: intent.id,
      checkoutUrl: intent.checkoutUrl,
      reference: intent.reference,
      amount: intent.amount,
      provider: intent.provider,
      status: intent.status,
    };
  });
