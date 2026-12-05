import { describe, expect, it } from "vitest";
import { matchCargoCapacity, type CargoCapacityCandidate } from "..";

const candidate = (mode: CargoCapacityCandidate["mode"]): CargoCapacityCandidate => ({
  id: mode,
  transporterId: `${mode}-operator`,
  transporterLabel: `${mode} operator`,
  mode,
  from: "Johannesburg",
  to: "Pretoria",
  legKind: mode === "truck" ? "empty_leg" : "back_load",
  availableFrom: "2026-01-01",
  capacityKg: 1000,
  capacityM3: 10,
  acceptedCargoTypes: ["general"],
  handling: ["none"],
  basePrice: 1000,
  etaHours: 4,
  notes: "",
});

describe("cargo capacity matching", () => {
  it("matches requested modes and rejects insufficient capacity", () => {
    const results = matchCargoCapacity(
      [candidate("van"), candidate("truck"), { ...candidate("rail"), capacityKg: 10 }],
      {
        collectionAddress: "Johannesburg",
        deliveryAddress: "Pretoria",
        cargoType: "general",
        weightKg: 100,
        volumeM3: 1,
        handling: "none",
        loadDate: "2026-10-08",
        modePreferences: ["van", "truck", "rail"],
      },
    );

    expect(results.map((result) => result.candidate.mode).sort()).toEqual(["truck", "van"]);
    expect(results.find((result) => result.candidate.mode === "truck")?.candidate.legKind).toBe("empty_leg");
  });
});
