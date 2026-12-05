import type { PaymentMethod, Txn, TxnKind, TxnStatus, Wallet } from "../domain/types";
import { latency, loadJson, makeRef, saveJson, storageKey, uid } from "./core";
import { PricingRuleStore } from "../pricing/rule-store";
import { AuditService } from "./audit-service";
import { PaymentService, type PaymentProvider } from "./payment-service";

const txnsKey = (userId: string) => storageKey("data", userId, "txns");
const walletKey = (userId: string) => storageKey("data", userId, "wallet");

function readWallet(userId: string): Wallet {
  return loadJson<Wallet>(walletKey(userId), { userId, balance: 250, currency: "ZAR" });
}

function readTxns(userId: string): Txn[] {
  return loadJson<Txn[]>(txnsKey(userId), []);
}

function writeTxns(userId: string, txns: Txn[]): void {
  saveJson(txnsKey(userId), txns);
}

function pushTxn(
  userId: string,
  kind: TxnKind,
  label: string,
  amount: number,
  method: PaymentMethod,
  status: TxnStatus,
  ref?: string,
): Txn {
  const txn: Txn = {
    id: uid(),
    userId,
    kind,
    label,
    amount,
    method,
    status,
    ref,
    createdAt: Date.now(),
  };
  writeTxns(userId, [txn, ...readTxns(userId)]);
  return txn;
}

export const WalletService = {
  async get(userId: string): Promise<Wallet> {
    await latency(200);
    return readWallet(userId);
  },

  async topUp(userId: string, amount: number, method: "payfast" | "ozow" | "card"): Promise<Txn> {
    await latency(600);
    const provider: PaymentProvider = method === "ozow" ? "ozow" : "payfast";
    const intent = PaymentService.beginCheckout(userId, amount, provider);
    const txn = pushTxn(userId, "topup", `Wallet top-up via ${provider}`, amount, provider, "pending", intent.reference);
    const updated = { ...txn, provider, providerTransactionId: intent.id };
    writeTxns(userId, [updated, ...readTxns(userId).filter((item) => item.id !== txn.id)]);
    AuditService.append({ actorId: userId, action: "payment.processed", entityType: "payment-intent", entityId: intent.id, after: { amount, provider, reference: intent.reference, checkoutUrl: intent.checkoutUrl } });
    return txn;
  },

  /** Holds funds in escrow when a booking is created. */
  async hold(
    userId: string,
    amount: number,
    ref: string,
    fromWallet: boolean,
    provider: PaymentProvider = "payfast",
  ): Promise<Txn & { checkoutUrl?: string; provider?: PaymentProvider | "wallet" }> {
    await latency(400);
    if (fromWallet) {
      const wallet = readWallet(userId);
      if (wallet.balance < amount) {
        throw new Error("Wallet balance is too low for this booking. Top up first.");
      }
      saveJson(walletKey(userId), { ...wallet, balance: wallet.balance - amount });
      const txn = pushTxn(
        userId,
        "escrow_hold",
        `Escrow hold · ${ref}`,
        -amount,
        "wallet",
        "completed",
        ref,
      );
      AuditService.append({ actorId: userId, action: "payment.processed", entityType: "transaction", entityId: txn.id, after: txn });
      return txn;
    }
    const intent = PaymentService.beginCheckout(userId, amount, provider, ref, "escrow");
    const txn = pushTxn(userId, "escrow_hold", `Authorised ${provider} payment pending`, -amount, provider, "pending", ref);
    const redacted = { ...txn, provider, providerTransactionId: intent.id, checkoutUrl: intent.checkoutUrl };
    writeTxns(userId, [redacted, ...readTxns(userId).filter((item) => item.id !== txn.id)]);
    AuditService.append({ actorId: userId, action: "payment.processed", entityType: "transaction", entityId: txn.id, after: txn });
    return redacted;
  },

  async completeProviderTopUp(
    userId: string,
    reference: string,
    amount: number,
    provider: PaymentProvider,
    providerTransactionId: string,
  ): Promise<Txn> {
    const all = readTxns(userId);
    const existing = all.find((item) => item.ref === reference);
    if (existing?.status === "completed") return existing;
    const updated = existing
      ? { ...existing, status: "completed" as const, provider, providerTransactionId }
      : pushTxn(userId, "topup", `Wallet top-up via ${provider}`, amount, provider, "completed", reference);
    writeTxns(userId, [updated, ...all.filter((item) => item.id !== updated.id)]);
    const wallet = readWallet(userId);
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance + amount });
    const receipt = PaymentService.issueReceipt(userId, reference, [{ label: "Wallet top-up", amount }], provider, providerTransactionId);
    const withReceipt = { ...updated, receiptId: receipt.id };
    writeTxns(userId, [withReceipt, ...readTxns(userId).filter((item) => item.id !== withReceipt.id)]);
    return withReceipt;
  },

  async completeProviderHold(
    userId: string,
    reference: string,
    providerTransactionId: string,
  ): Promise<Txn> {
    const all = readTxns(userId);
    const existing = all.find((item) => item.ref === reference);
    if (!existing) throw new Error("Escrow transaction not found.");
    const updated = { ...existing, status: "completed" as const, providerTransactionId };
    writeTxns(userId, [updated, ...all.filter((item) => item.id !== updated.id)]);
    return updated;
  },

  async refundProviderPayment(
    userId: string,
    reference: string,
    amount: number,
    providerTransactionId: string,
  ): Promise<Txn> {
    const existing = readTxns(userId).find((item) => item.ref === reference);
    const wallet = readWallet(userId);
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance + amount });
    const txn = pushTxn(userId, "refund", "Provider refund", amount, existing?.provider ?? "payfast", "completed", reference);
    const receipt = PaymentService.issueReceipt(userId, reference, [{ label: "Refund", amount }], existing?.provider ?? "payfast", providerTransactionId);
    const withReceipt = { ...txn, receiptId: receipt.id };
    writeTxns(userId, [withReceipt, ...readTxns(userId).filter((item) => item.id !== withReceipt.id)]);
    return withReceipt;
  },

  /** Releases escrow to the operator once a trip completes. */
  async release(userId: string, ref: string, amount: number): Promise<void> {
    await latency(250);
    const all = readTxns(userId);
    writeTxns(
      userId,
      all.map((t) => (t.ref === ref ? { ...t, status: "completed" as TxnStatus } : t)),
    );
    pushTxn(userId, "escrow_release", `Settled · ${ref}`, -amount, "wallet", "completed", ref);
  },

  async refund(userId: string, ref: string, amount: number): Promise<void> {
    await latency(400);
    const wallet = readWallet(userId);
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance + amount });
    const all = readTxns(userId);
    writeTxns(
      userId,
      all.map((t) => (t.ref === ref ? { ...t, status: "completed" as TxnStatus } : t)),
    );
    pushTxn(userId, "refund", `Refund · ${ref}`, amount, "wallet", "completed", ref);
  },

  /** Cancel a card escrow hold without crediting the wallet. */
  async cancelHold(userId: string, ref: string): Promise<void> {
    await latency(200);
    const all = readTxns(userId);
    writeTxns(
      userId,
      all.map((t) => (t.ref === ref ? { ...t, status: "completed" as TxnStatus } : t)),
    );
  },

  async creditPayout(
    userId: string,
    label: string,
    gross: number,
    serviceFeeRate?: number,
  ): Promise<void> {
    await latency(250);
    // Platform commission comes from the configurable pricing rules (defaults
    // to the first tier's service fee) rather than a hard-coded take rate.
    const feeRate = serviceFeeRate ?? PricingRuleStore.get().tiers[0]?.serviceFeeRate ?? 0.12;
    const net = Math.max(0, Math.round(gross * (1 - feeRate)));
    const wallet = readWallet(userId);
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance + net });
    pushTxn(userId, "payout", `${label} · payout`, net, "wallet", "completed");
  },

  /** Direct wallet payment (e.g. lift club passes / subscriptions). */
  async pay(userId: string, amount: number, label: string): Promise<Txn> {
    await latency(400);
    const wallet = readWallet(userId);
    if (wallet.balance < amount) {
      throw new Error("Insufficient wallet balance. Top up first.");
    }
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance - amount });
    const txn = pushTxn(userId, "payment", label, -amount, "wallet", "completed");
    AuditService.append({ actorId: userId, action: "payment.processed", entityType: "transaction", entityId: txn.id, after: txn });
    return txn;
  },

  async withdraw(userId: string, amount: number): Promise<Txn> {
    await latency(500);
    const wallet = readWallet(userId);
    if (amount <= 0) throw new Error("Enter an amount to withdraw.");
    if (wallet.balance < amount) {
      throw new Error("Insufficient balance for that payout.");
    }
    saveJson(walletKey(userId), { ...wallet, balance: wallet.balance - amount });
    const txn = pushTxn(
      userId,
      "payout",
      `Payout to bank · ${makeRef("PAY")}`,
      -amount,
      "wallet",
      "pending",
    );
    AuditService.append({ actorId: userId, action: "payment.processed", entityType: "transaction", entityId: txn.id, after: txn });
    return txn;
  },

  async txns(userId: string): Promise<Txn[]> {
    await latency(250);
    return readTxns(userId);
  },
};
