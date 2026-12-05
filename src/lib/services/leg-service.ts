import type { AvailableLeg, CargoMode } from "../domain/types";
import { PricingRuleStore } from "../pricing/rule-store";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";
import { AuditService } from "./audit-service";
import { LegalGateService } from "./legal-gate-service";

const indexKey = storageKey("transporter", "legs");
const ownerKey = (userId: string) => storageKey("transporter", userId, "legs");
const feeRate = () => PricingRuleStore.get().tiers[0]?.serviceFeeRate ?? 0.12;

export type LegInput = Omit<
  AvailableLeg,
  "id" | "transporterId" | "platformFee" | "status" | "createdAt" | "updatedAt"
>;

function readAll(): AvailableLeg[] {
  return loadJson<AvailableLeg[]>(indexKey, []);
}

export const LegService = {
  feePreview(baseCharge: number): { baseCharge: number; platformFee: number; net: number } {
    if (!Number.isFinite(baseCharge) || baseCharge < 0) {
      throw new Error("Base charge must be a non-negative number.");
    }
    const platformFee = Math.round(baseCharge * feeRate());
    return { baseCharge, platformFee, net: baseCharge - platformFee };
  },

  async create(transporterId: string, input: LegInput): Promise<AvailableLeg> {
    await latency(300);
    const product = input.mode === "flight" ? "flights" : input.mode === "van" ? "rides" : input.mode === "truck" ? "freight" : input.mode;
    LegalGateService.assertEnabled(product);
    if (!input.origin.trim() || !input.destination.trim()) {
      throw new Error("Origin and destination are required.");
    }
    if (input.capacityKg <= 0 || input.capacityM3 <= 0 || input.baseCharge < 0) {
      throw new Error("Capacity and base charge must be valid positive values.");
    }
    if (input.availableFrom > input.availableTo) throw new Error("Availability window is invalid.");
    const now = Date.now();
    const leg: AvailableLeg = {
      ...input,
      id: uid(),
      transporterId,
      platformFee: LegService.feePreview(input.baseCharge).platformFee,
      status: "published",
      createdAt: now,
      updatedAt: now,
    };
    const all = readAll();
    saveJson(indexKey, [leg, ...all]);
    saveJson(ownerKey(transporterId), [leg, ...loadJson<AvailableLeg[]>(ownerKey(transporterId), [])]);
    AuditService.append({ actorId: transporterId, action: "status.changed", entityType: "available-leg", entityId: leg.id, after: leg });
    return leg;
  },

  async mine(transporterId: string): Promise<AvailableLeg[]> {
    await latency(120);
    return loadJson<AvailableLeg[]>(ownerKey(transporterId), []);
  },

  async list(mode?: CargoMode): Promise<AvailableLeg[]> {
    await latency(120);
    return readAll().filter((leg) => leg.status === "published" && (!mode || leg.mode === mode));
  },

  async updateStatus(transporterId: string, legId: string, status: AvailableLeg["status"]): Promise<AvailableLeg> {
    const all = await this.mine(transporterId);
    const leg = all.find((item) => item.id === legId);
    if (!leg) throw new Error("Available leg not found.");
    const updated = { ...leg, status, updatedAt: Date.now() };
    saveJson(ownerKey(transporterId), all.map((item) => (item.id === legId ? updated : item)));
    saveJson(indexKey, readAll().map((item) => (item.id === legId ? updated : item)));
    return updated;
  },
};
