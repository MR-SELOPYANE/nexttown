import { createServerFn } from "@tanstack/react-start";

export const GET = createServerFn({ method: "GET" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const reference = String((data.m_payment_id as string) ?? (data.reference as string) ?? "");
    return { ok: true, reference, message: "Payment callback received" };
  });

export const POST = createServerFn({ method: "POST" })
  .validator((body: unknown) => body as Record<string, unknown>)
  .handler(async ({ data }: { data: Record<string, unknown> }) => {
    const reference = String((data.m_payment_id as string) ?? (data.reference as string) ?? "");
    return { ok: true, reference, message: "Payment callback received" };
  });
