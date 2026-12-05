import { AuditService } from "./audit-service";
import { loadJson, saveJson, storageKey, uid } from "./core";

export type PaymentProvider = "payfast" | "ozow";
export type PaymentIntentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentIntent = {
  id: string;
  userId: string;
  reference: string;
  amount: number;
  provider: PaymentProvider;
  status: PaymentIntentStatus;
  checkoutUrl: string;
  providerTransactionId?: string;
  createdAt: number;
  updatedAt: number;
  purpose: "topup" | "escrow" | "withdrawal";
  idempotencyKey?: string;
};
export type ProviderWebhookEvent = {
  provider: PaymentProvider;
  eventId: string;
  merchantReference: string;
  transactionId: string;
  status: "paid" | "failed" | "refunded";
  amount: number;
  signature: string;
  idempotencyKey?: string;
};
export type ReceiptLine = { label: string; amount: number };
export type PaymentReceipt = {
  id: string;
  userId: string;
  reference: string;
  currency: "ZAR";
  lines: ReceiptLine[];
  total: number;
  provider: PaymentProvider | "wallet";
  providerTransactionId?: string;
  issuedAt: number;
};
export type ProviderStatementLine = {
  provider: PaymentProvider;
  transactionId: string;
  merchantReference: string;
  amount: number;
  status: "paid" | "failed" | "refunded";
};
export type ReconciliationResult = {
  matched: number;
  mismatched: number;
  missingPlatformRecords: ProviderStatementLine[];
  amountMismatches: Array<{ statement: ProviderStatementLine; intent: PaymentIntent }>;
};

const intentsKey = storageKey("payments", "intents");
const receiptsKey = storageKey("payments", "receipts");
const eventsKey = storageKey("payments", "webhook-events");
const idempotencyKey = storageKey("payments", "idempotency");

function readIntents(): PaymentIntent[] {
  return loadJson<PaymentIntent[]>(intentsKey, []);
}
function providerUrl(provider: PaymentProvider, intent: PaymentIntent): string {
  const encoded = encodeURIComponent(intent.reference);
  return provider === "payfast"
    ? `https://sandbox.payfast.co.za/eng/process?m_payment_id=${encoded}&amount=${intent.amount.toFixed(2)}`
    : `https://sandbox.ozow.com/pay?transactionReference=${encoded}&amount=${intent.amount.toFixed(2)}`;
}
function signature(event: Omit<ProviderWebhookEvent, "signature">): string {
  return `${event.provider}:${event.eventId}:${event.merchantReference}:${event.amount.toFixed(2)}`;
}

export const PaymentService = {
  beginCheckout(
    userId: string,
    amount: number,
    provider: PaymentProvider,
    reference = `NT-PAY-${uid()}`,
    purpose: PaymentIntent["purpose"] = "topup",
    idemKey?: string,
  ): PaymentIntent {
    if (!Number.isFinite(amount) || amount <= 0)
      throw new Error("Payment amount must be positive.");
    if (idemKey) {
      const seen = loadJson<Record<string, string>>(idempotencyKey, {});
      if (seen[idemKey]) {
        const existing = readIntents().find((item) => item.id === seen[idemKey]);
        if (existing) return existing;
      }
    }
    const intent: PaymentIntent = {
      id: uid(),
      userId,
      reference,
      amount: Math.round(amount * 100) / 100,
      provider,
      status: "pending",
      checkoutUrl: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      purpose,
      idempotencyKey: idemKey,
    };
    intent.checkoutUrl = providerUrl(provider, intent);
    if (idemKey) {
      const seen = loadJson<Record<string, string>>(idempotencyKey, {});
      seen[idemKey] = intent.id;
      saveJson(idempotencyKey, seen);
    }
    saveJson(intentsKey, [intent, ...readIntents()]);
    return intent;
  },

  testWebhook(
    intentId: string,
    status: ProviderWebhookEvent["status"],
    transactionId = `TEST-${uid()}`,
  ): ProviderWebhookEvent {
    const intent = readIntents().find((item) => item.id === intentId);
    if (!intent) throw new Error("Payment intent not found.");
    const unsigned = {
      provider: intent.provider,
      eventId: uid(),
      merchantReference: intent.reference,
      transactionId,
      status,
      amount: intent.amount,
    } satisfies Omit<ProviderWebhookEvent, "signature">;
    return { ...unsigned, signature: signature(unsigned) };
  },

  handleWebhook(event: ProviderWebhookEvent): PaymentIntent {
    const processed = loadJson<string[]>(eventsKey, []);
    if (processed.includes(event.eventId)) {
      const existing = readIntents().find((intent) => intent.reference === event.merchantReference);
      if (!existing) throw new Error("Payment intent not found.");
      return existing;
    }
    const { signature: receivedSignature, ...unsignedEvent } = event;
    const expected = signature(unsignedEvent);
    if (receivedSignature !== expected) throw new Error("Invalid payment webhook signature.");
    const all = readIntents();
    const intent = all.find((item) => item.reference === event.merchantReference);
    if (!intent) throw new Error("Payment intent not found.");
    if (Math.abs(intent.amount - event.amount) > 0.01)
      throw new Error("Payment amount does not match the intent.");
    const updated = {
      ...intent,
      status: event.status,
      providerTransactionId: event.transactionId,
      updatedAt: Date.now(),
    };
    saveJson(
      intentsKey,
      all.map((item) => (item.id === intent.id ? updated : item)),
    );
    saveJson(eventsKey, [...processed, event.eventId]);
    AuditService.append({
      actorId: intent.userId,
      action: "payment.processed",
      entityType: "payment-intent",
      entityId: intent.id,
      before: intent,
      after: updated,
    });
    return updated;
  },

  issueReceipt(
    userId: string,
    reference: string,
    lines: ReceiptLine[],
    provider: PaymentProvider | "wallet",
    providerTransactionId?: string,
  ): PaymentReceipt {
    if (lines.some((line) => !Number.isFinite(line.amount) || line.amount < 0)) {
      throw new Error("Receipt lines must contain valid non-negative amounts.");
    }
    const receipt: PaymentReceipt = {
      id: `NT-REC-${uid()}`,
      userId,
      reference,
      currency: "ZAR",
      lines,
      total: lines.reduce((sum, line) => sum + line.amount, 0),
      provider,
      providerTransactionId,
      issuedAt: Date.now(),
    };
    saveJson(receiptsKey, [receipt, ...loadJson<PaymentReceipt[]>(receiptsKey, [])]);
    return receipt;
  },

  receipts(userId: string): PaymentReceipt[] {
    return loadJson<PaymentReceipt[]>(receiptsKey, []).filter(
      (receipt) => receipt.userId === userId,
    );
  },

  intent(id: string): PaymentIntent | null {
    return readIntents().find((intent) => intent.id === id) ?? null;
  },

  reconcile(statement: ProviderStatementLine[]): ReconciliationResult {
    const intents = readIntents();
    const missingPlatformRecords = statement.filter(
      (line) => !intents.some((intent) => intent.reference === line.merchantReference),
    );
    const amountMismatches = statement.flatMap((line) => {
      const intent = intents.find((item) => item.reference === line.merchantReference);
      return intent && Math.abs(intent.amount - line.amount) > 0.01
        ? [{ statement: line, intent }]
        : [];
    });
    return {
      matched: statement.length - missingPlatformRecords.length - amountMismatches.length,
      mismatched: missingPlatformRecords.length + amountMismatches.length,
      missingPlatformRecords,
      amountMismatches,
    };
  },
};
