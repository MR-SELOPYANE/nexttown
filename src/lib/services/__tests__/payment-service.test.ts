import { describe, expect, it } from "vitest";
import { PaymentService } from "../payment-service";

describe("PaymentService", () => {
  it("creates sandbox checkout intents without card credentials", () => {
    const intent = PaymentService.beginCheckout(`payment-${Date.now()}`, 1250, "payfast");
    expect(intent.checkoutUrl).toContain("sandbox.payfast.co.za");
    expect(intent).not.toHaveProperty("cardNumber");
    expect(intent).not.toHaveProperty("cvv");
  });

  it("processes an idempotent webhook and issues an itemised receipt", () => {
    const userId = `payment-webhook-${Date.now()}`;
    const intent = PaymentService.beginCheckout(userId, 1250, "ozow");
    const event = PaymentService.testWebhook(intent.id, "paid", "OZ-TEST-1");
    const updated = PaymentService.handleWebhook(event);
    expect(updated.status).toBe("paid");
    expect(PaymentService.handleWebhook(event).status).toBe("paid");
    const receipt = PaymentService.issueReceipt(userId, intent.reference, [
      { label: "Base fare", amount: 1000 },
      { label: "NEXT TOWN fee", amount: 120 },
      { label: "Cargo insurance", amount: 130 },
    ], "ozow", "OZ-TEST-1");
    expect(receipt.total).toBe(1250);
  });

  it("reports provider statement mismatches", () => {
    const intent = PaymentService.beginCheckout(`reconcile-${Date.now()}`, 100, "payfast");
    const result = PaymentService.reconcile([{
      provider: "payfast",
      transactionId: "PF-1",
      merchantReference: intent.reference,
      amount: 101,
      status: "paid",
    }]);
    expect(result.mismatched).toBe(1);
  });
});
