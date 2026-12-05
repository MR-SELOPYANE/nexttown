import { describe, expect, it } from "vitest";
import { LegService } from "../leg-service";

describe("LegService", () => {
  it("previews the NEXT TOWN fee before publishing", () => {
    const preview = LegService.feePreview(1000);
    expect(preview.baseCharge).toBe(1000);
    expect(preview.platformFee).toBeGreaterThan(0);
    expect(preview.baseCharge - preview.platformFee).toBe(preview.net);
  });

  it("publishes a leg with fee and back-load details", async () => {
    const transporterId = `leg-test-${Date.now()}`;
    const leg = await LegService.create(transporterId, {
      mode: "truck",
      origin: "Johannesburg",
      destination: "Durban",
      departureWindow: "08:00-09:00",
      arrivalWindow: "18:00-20:00",
      availableFrom: "2026-10-09",
      availableTo: "2026-10-10",
      capacityKg: 22000,
      capacityM3: 60,
      dimensions: { lengthM: 13, widthM: 2.5, heightM: 2.7 },
      loadingConstraints: ["forklift"],
      backLoad: true,
      loadTimeMinutes: 90,
      baseCharge: 12000,
      insuranceMode: "platform",
      insuranceProvider: "NEXT TOWN Protect",
      insurancePolicy: "placeholder",
      insurancePremium: 150,
    });

    expect(leg.status).toBe("published");
    expect(leg.platformFee).toBeGreaterThan(0);
    expect((await LegService.mine(transporterId))[0]?.id).toBe(leg.id);
  });
});
