import { describe, expect, it } from "vitest";
import { CargoRequestService } from "../cargo-request-service";

describe("CargoRequestService", () => {
  it("creates a request, finds multi-modal offers, and itemises NEXT TOWN fees", async () => {
    const userId = `cargo-test-${Date.now()}`;
    const request = await CargoRequestService.create(userId, {
      collectionAddress: "Johannesburg",
      collectionContact: "Loading depot",
      deliveryAddress: "Pretoria",
      deliveryContact: "Receiving depot",
      cargoType: "general",
      cargoDescription: "Palletised stock",
      weightKg: 100,
      lengthM: 1,
      widthM: 1,
      heightM: 1,
      handling: "none",
      restrictions: [],
      loadDate: "2026-10-08",
      loadWindow: "08:00-12:00",
      timingNotes: "",
      modePreferences: ["van", "truck", "rail", "flight", "ship"],
      insuranceRequired: false,
      insuranceValue: 0,
      photoUrls: [],
    });
    const offers = await CargoRequestService.search(request.id);

    expect(offers.length).toBeGreaterThan(0);
    expect(offers[0]).toEqual(expect.objectContaining({
      basePrice: expect.any(Number),
      platformFee: expect.any(Number),
      insurancePrice: 0,
      total: expect.any(Number),
    }));
    expect(offers[0]!.total).toBe(offers[0]!.basePrice + offers[0]!.platformFee);
  });

  it("sends numeric counters and books an offer with an itemised total", async () => {
    const userId = `cargo-test-counter-${Date.now()}`;
    const request = await CargoRequestService.create(userId, {
      collectionAddress: "Johannesburg",
      collectionContact: "A",
      deliveryAddress: "Pretoria",
      deliveryContact: "B",
      cargoType: "documents",
      cargoDescription: "Envelope",
      weightKg: 1,
      lengthM: 0.2,
      widthM: 0.2,
      heightM: 0.1,
      handling: "none",
      restrictions: [],
      loadDate: "2026-10-08",
      loadWindow: "09:00-10:00",
      timingNotes: "",
      modePreferences: ["van"],
      insuranceRequired: false,
      insuranceValue: 0,
      photoUrls: [],
    });
    const offers = await CargoRequestService.search(request.id);
    const countered = await CargoRequestService.counterOffer(userId, offers[0]!.id, 800);
    expect(countered.status).toBe("countered");

    const booking = await CargoRequestService.book(userId, request.id, offers[0]!.id, false);
    expect(booking.status).toBe("confirmed");
    expect(booking.total).toBe(booking.basePrice + booking.platformFee + booking.insurancePrice);
  });
});
