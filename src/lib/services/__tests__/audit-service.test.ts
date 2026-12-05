import { beforeEach, describe, expect, it } from "vitest";
import { AuditService } from "../audit-service";

describe("AuditService", () => {
  beforeEach(() => {
    // Use unique actors/entities so tests remain isolated from persistent test storage.
  });

  it("appends before/after state and maintains a tamper-evident chain", () => {
    const suffix = Date.now().toString();
    const first = AuditService.append({
      actorId: `audit-${suffix}`,
      action: "status.changed",
      entityType: "test",
      entityId: suffix,
      before: { status: "open" },
      after: { status: "closed" },
    });
    const second = AuditService.append({
      actorId: `audit-${suffix}`,
      action: "delivery.confirmed",
      entityType: "test",
      entityId: suffix,
      before: { status: "closed" },
      after: { status: "delivered" },
    });

    expect(second.previousHash).toBe(first.hash);
    expect(AuditService.verifyChain()).toBe(true);
    expect(AuditService.list({ actorId: `audit-${suffix}` })).toHaveLength(2);
  });
});
