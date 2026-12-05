import { createServerFn } from "@tanstack/react-start";
import { PaymentService, type ProviderWebhookEvent } from "../../../../lib/services/payment-service";

export const POST = createServerFn({ method: "POST" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const event: ProviderWebhookEvent = {
      provider: "ozow",
      eventId: String((data.transactionReference as string) ?? (data.idempotencyKey as string) ?? Date.now()),
      merchantReference: String((data.transactionReference as string) ?? (data.reference as string) ?? ""),
      transactionId: String((data.ozowTransactionId as string) ?? (data.transactionId as string) ?? ""),
      status:
        (data.status as string)?.toLowerCase() === "success" || (data.status as string) === "paid"
          ? "paid"
          : (data.status as string)?.toLowerCase() === "failed"
            ? "failed"
            : "refunded",
      amount: Number((data.amount as string) ?? 0),
      signature: String((data.signature as string) ?? ""),
      idempotencyKey: (data.idempotencyKey as string) ?? undefined,
    };
    const intent = PaymentService.handleWebhook(event);
    return { ok: true, intentId: intent.id, status: intent.status };
  });
