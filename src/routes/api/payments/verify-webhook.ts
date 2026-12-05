import { createServerFn } from "@tanstack/react-start";
import { PaymentService, type ProviderWebhookEvent } from "../../../lib/services/payment-service";

export const POST = createServerFn({ method: "POST" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const event = data as ProviderWebhookEvent;
    const intent = PaymentService.handleWebhook(event);
    return { ok: true, intentId: intent.id };
  });
