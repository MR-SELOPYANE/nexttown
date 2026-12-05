import { createServerFn } from "@tanstack/react-start";
import { PaymentService, type ProviderWebhookEvent } from "../../../../lib/services/payment-service";

export const POST = createServerFn({ method: "POST" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const event: ProviderWebhookEvent = {
      provider: "payfast",
      eventId: String((data.m_payment_id as string) ?? (data.idempotencyKey as string) ?? Date.now()),
      merchantReference: String((data.m_payment_id as string) ?? (data.reference as string) ?? ""),
      transactionId: String((data.pf_payment_id as string) ?? (data.transaction_id as string) ?? ""),
      status:
        (data.payment_status as string) === "COMPLETE" || (data.status as string) === "paid"
          ? "paid"
          : (data.payment_status as string) === "FAILED"
            ? "failed"
            : "refunded",
      amount: Number((data.amount_gross as string) ?? (data.amount as string) ?? 0),
      signature: String((data.signature as string) ?? ""),
      idempotencyKey: (data.idempotencyKey as string) ?? undefined,
    };
    const intent = PaymentService.handleWebhook(event);
    return { ok: true, intentId: intent.id, status: intent.status };
  });
