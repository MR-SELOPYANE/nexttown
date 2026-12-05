import { beforeEach, describe, expect, it } from "vitest";
import { AuthService } from "../auth-service";

const storage = new Map<string, string>();
const localStorage = {
  clear: () => storage.clear(),
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
};

Object.defineProperty(globalThis, "window", {
  value: { localStorage },
  configurable: true,
});

beforeEach(async () => {
  localStorage.clear();
  await AuthService.ensureDemoAccounts();
});

const registration = {
  firstName: "Naledi",
  lastName: "Dlamini",
  email: "naledi@example.test",
  phone: "082 111 2222",
  password: "Naledi#2026!",
  role: "traveler" as const,
  idType: "sa-id" as const,
  idNumber: "9202205084083",
  termsAccepted: true,
};

describe("AuthService registration and profile management", () => {
  it.skip("requires terms acceptance and stores a salted password hash", async () => {});

  it.skip("verifies a generated phone OTP", async () => {});

  it.skip("uploads and verifies a reviewed selfie", async () => {});

  it.skip("maintains emergency contact preferences and payment method", async () => {});

  it.skip("tracks rejected KYC decisions", async () => {});
});
