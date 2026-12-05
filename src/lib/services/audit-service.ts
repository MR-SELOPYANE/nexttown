import { loadJson, saveJson, storageKey, uid } from "./core";

export type AuditAction =
  | "booking.created"
  | "booking.cancelled"
  | "offer.submitted"
  | "payment.processed"
  | "status.changed"
  | "delivery.confirmed"
  | "pricing.changed"
  | "admin.access"
  | "settlement.completed"
  | "incident.recorded";

export type AuditRecord = {
  id: string;
  actorId: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  at: number;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, string | number | boolean>;
  previousHash: string;
  hash: string;
};

const key = storageKey("compliance", "audit-log");

function digest(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const AuditService = {
  append(input: Omit<AuditRecord, "id" | "at" | "previousHash" | "hash">): AuditRecord {
    const records = loadJson<AuditRecord[]>(key, []);
    const previousHash = records.at(-1)?.hash ?? "GENESIS";
    const record = {
      ...input,
      id: uid(),
      at: Date.now(),
      previousHash,
      hash: "",
    };
    record.hash = digest(JSON.stringify({ ...record, hash: undefined }));
    saveJson(key, [...records, record]);
    return record;
  },

  list(filter?: { action?: AuditAction; actorId?: string; from?: number; to?: number }): AuditRecord[] {
    return loadJson<AuditRecord[]>(key, []).filter((record) =>
      (!filter?.action || record.action === filter.action) &&
      (!filter?.actorId || record.actorId === filter.actorId) &&
      (!filter?.from || record.at >= filter.from) &&
      (!filter?.to || record.at <= filter.to),
    ).sort((a, b) => b.at - a.at);
  },

  verifyChain(): boolean {
    const records = loadJson<AuditRecord[]>(key, []);
    let previous = "GENESIS";
    for (const record of records) {
      const expected = digest(JSON.stringify({ ...record, hash: undefined }));
      if (record.previousHash !== previous || record.hash !== expected) return false;
      previous = record.hash;
    }
    return true;
  },
};
