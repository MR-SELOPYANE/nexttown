import type { TransporterProfile, TransporterVehicle, TransportMode, TransporterComplianceDocument } from "../domain/types";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";

const key = (userId: string) => storageKey("transporter", userId, "profile");

export type TransporterOnboardingInput = Omit<
  TransporterProfile,
  "id" | "userId" | "status" | "createdAt" | "updatedAt"
>;

export const TransporterOnboardingService = {
  async get(userId: string): Promise<TransporterProfile | null> {
    await latency(100);
    return loadJson<TransporterProfile | null>(key(userId), null);
  },

  async register(userId: string, input: TransporterOnboardingInput): Promise<TransporterProfile> {
    await latency(300);
    if (!input.legalName.trim() || !input.contactName.trim()) {
      throw new Error("Legal name and authorised contact are required.");
    }
    if (input.modes.length === 0) throw new Error("Select at least one transport mode.");
    if (input.vehicles.length === 0) throw new Error("Add at least one vehicle or asset.");
    if (!input.insuranceProvider.trim() || !input.insurancePolicy.trim()) {
      throw new Error("Insurance provider and policy are required.");
    }
    if (input.complianceDocuments.length === 0) {
      throw new Error("Upload at least one compliance document.");
    }
    const existing = loadJson<TransporterProfile | null>(key(userId), null);
    const now = Date.now();
    const profile: TransporterProfile = {
      ...input,
      id: existing?.id ?? uid(),
      userId,
      status: "pending_review",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    saveJson(key(userId), profile);
    return profile;
  },

  async updateDocument(
    userId: string,
    document: TransporterComplianceDocument,
  ): Promise<TransporterProfile> {
    const profile = await this.get(userId);
    if (!profile) throw new Error("Complete transporter onboarding first.");
    return this.register(userId, {
      ...profile,
      complianceDocuments: [
        ...profile.complianceDocuments.filter((item) => item.id !== document.id),
        document,
      ],
    });
  },
};

export type { TransportMode, TransporterVehicle, TransporterComplianceDocument };
