import { describe, expect, it } from "vitest";
import { CargoRequestService } from "../cargo-request-service";
import { LoadService } from "../load-service";

describe("LoadService", () => {
  it("surfaces a booked requester load and tracks status through POD closure", async () => {
    const requesterId = `requester-load-${Date.now()}`;
    const request = await CargoRequestService.create(requesterId, {
      collectionAddress: "Johannesburg",
      collectionContact: "Depot",
      deliveryAddress: "Pretoria",
      deliveryContact: "Receiver",
      cargoType: "documents",
      cargoDescription: "Signed documents",
      weightKg: 1,
      lengthM: 0.2,
      widthM: 0.2,
      heightM: 0.1,
      handling: "none",
      restrictions: [],
      loadDate: "2026-10-09",
      loadWindow: "08:00-09:00",
      timingNotes: "",
      modePreferences: ["van"],
      insuranceRequired: false,
      insuranceValue: 0,
      photoUrls: [],
    });
    const offer = (await CargoRequestService.search(request.id))[0]!;
    const booking = await CargoRequestService.book(requesterId, request.id, offer.id, false);
    const loads = await LoadService.mine(booking.transporterId);
    const load = loads.find((item) => item.cargoBookingId === booking.id)!;

    expect(load.status).toBe("offered");
    await LoadService.accept(booking.transporterId, load.id);
    await LoadService.updateStatus(booking.transporterId, load.id, "delivered");
    const closed = await LoadService.recordPod(booking.transporterId, load.id, "good", "Packaging intact.");
    expect(closed.status).toBe("closed");
    expect((await LoadService.earnings(booking.transporterId)).settled).toBe(closed.net);
  });
});
