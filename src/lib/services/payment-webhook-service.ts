import { AuditService } from "./audit-service";
import { PaymentService, type ProviderWebhookEvent } from "./payment-service";
import { loadJson, saveJson, storageKey } from "./core";
import { WalletService } from "./wallet-service";

export const PaymentWebhookService = {
  async receive(event: ProviderWebhookEvent) {
    const intent = PaymentService.handleWebhook(event);
    if (intent.status === "paid" && intent.purpose === "topup") {
      await WalletService.completeProviderTopUp(intent.userId, intent.reference, intent.amount, intent.provider, event.transactionId);
    } else if (intent.status === "paid" && intent.purpose === "escrow") {
      await WalletService.completeProviderHold(intent.userId, intent.reference, event.transactionId);
    } else if (intent.status === "refunded" && intent.purpose === "topup") {
      await WalletService.refundProviderPayment(intent.userId, intent.reference, intent.amount, event.transactionId);
    } else {
      AuditService.append({ actorId: intent.userId, action: "payment.processed", entityType: "payment-intent", entityId: intent.id, after: { status: "failed" } });
    }
    return intent;
  },

  reconciliation(statement: Parameters<typeof PaymentService.reconcile>[0]) {
    return PaymentService.reconcile(statement);
  },
};
