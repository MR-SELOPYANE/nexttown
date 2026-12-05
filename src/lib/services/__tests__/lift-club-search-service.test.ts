import { describe, expect, it, beforeEach } from "vitest";
import { LiftClubSearchService } from "../lift-club-search-service";
import {
  LiftClubService,
  LIFT_CLUB_INSURANCE_PER_SEAT,
} from "../lift-club-service";
import { WalletService } from "../wallet-service";
import { MaskedMessagingService } from "../masked-messaging-service";
import { loadJson, storageKey } from "../core";
import type { LiftClubListing } from "../../domain/types";

describe("LiftClubSearchService", () => {
  beforeEach(async () => {
    await LiftClubSearchService.seedDemoListings();
  });

  it("returns results for valid origin/destination", async () => {
    const results = await LiftClubSearchService.search({
      origin: "Mamelodi",
      destination: "Sandton",
    });

    expect(results.length).toBeGreaterThan(0);
  });

  it("results include expected fields", async () => {
    const results = await LiftClubSearchService.search({
      origin: "Mamelodi",
      destination: "Sandton",
    });

    expect(results.length).toBeGreaterThan(0);
    const result = results[0];

    expect(result).toHaveProperty("listing");
    expect(result).toHaveProperty("score");
    expect(result).toHaveProperty("etaMin");
    expect(result).toHaveProperty("distanceKm");
    expect(result).toHaveProperty("verified");
    expect(result).toHaveProperty("vehicleType");
    expect(result).toHaveProperty("departureTime");
    expect(result).toHaveProperty("pricePerSeat");
    expect(result).toHaveProperty("travellerFee");
    expect(result).toHaveProperty("driverFee");
    expect(result).toHaveProperty("totalForTraveller");
  });

  it("filters by minimum seats", async () => {
    const results = await LiftClubSearchService.search({
      origin: "Mamelodi",
      destination: "Sandton",
      requiredSeats: 3,
    });

    results.forEach((result) => {
      expect(result.listing.seatsAvailable).toBeGreaterThanOrEqual(3);
    });
  });

  it("filters by price range", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
      maxPrice: 80,
    });

    results.forEach((result) => {
      expect(result.listing.basePrice).toBeLessThanOrEqual(80);
    });
  });

  it("filters by minPrice", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
      minPrice: 90,
    });

    results.forEach((result) => {
      expect(result.listing.basePrice).toBeGreaterThanOrEqual(90);
    });
  });

  it("results are sorted by matching score", async () => {
    const results = await LiftClubSearchService.search({
      origin: "Mamelodi",
      destination: "Sandton",
    });

    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
  });

  it("verified field reflects listing verified status", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    const verifiedResults = results.filter((r) => r.verified);
    verifiedResults.forEach((result) => {
      expect(result.listing.verified).toBe(true);
    });
  });

  it("vehicle type is extracted correctly", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    expect(results.length).toBeGreaterThan(0);
    const result = results[0];

    expect(result.vehicleType).toBeDefined();
    expect(typeof result.vehicleType).toBe("string");
    expect(result.vehicleType.length).toBeGreaterThan(0);
  });

  it("departure time is extracted correctly", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    expect(results.length).toBeGreaterThan(0);
    const result = results[0];

    expect(result.departureTime).toBeDefined();
    expect(typeof result.departureTime).toBe("string");
    expect(result.departureTime.length).toBeGreaterThan(0);
  });

  it("empty search returns empty array for nonexistent places", async () => {
    const results = await LiftClubSearchService.search({
      origin: "NonexistentPlace12345",
      destination: "AlsoNonexistentPlace67890",
    });

    expect(results).toEqual([]);
  });

  it("calculates traveller fee at 6%", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    results.forEach((result) => {
      const expectedFee = Math.round(result.listing.basePrice * 0.06);
      expect(result.travellerFee).toBe(expectedFee);
    });
  });

  it("calculates driver fee at 6%", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    results.forEach((result) => {
      const expectedFee = Math.round(result.listing.basePrice * 0.06);
      expect(result.driverFee).toBe(expectedFee);
    });
  });

  it("totalForTraveller equals base price + traveller fee", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
    });

    results.forEach((result) => {
      expect(result.totalForTraveller).toBe(result.listing.basePrice + result.travellerFee);
    });
  });

  it("can create and retrieve a listing", async () => {
    const listing = await LiftClubSearchService.createListing({
      driverId: "test-driver",
      origin: "TestOrigin",
      destination: "TestDest",
      date: "2026-12-01",
      time: "08:00",
      seatsAvailable: 3,
      basePrice: 100,
      vehicle: "Toyota Corolla",
      verified: true,
      driverRating: 4.5,
    });

    expect(listing.id).toBeDefined();
    expect(listing.origin).toBe("TestOrigin");

    const retrieved = await LiftClubSearchService.getListing(listing.id);
    expect(retrieved).not.toBeNull();
    expect(retrieved!.id).toBe(listing.id);
  });

  it("can remove a listing", async () => {
    const listing = await LiftClubSearchService.createListing({
      driverId: "test-driver",
      origin: "RemoveMe",
      destination: "TestDest",
      date: "2026-12-01",
      time: "08:00",
      seatsAvailable: 2,
      basePrice: 50,
      vehicle: "Honda Jazz",
      verified: false,
      driverRating: 4.0,
    });

    await LiftClubSearchService.removeListing(listing.id);
    const retrieved = await LiftClubSearchService.getListing(listing.id);
    expect(retrieved).toBeNull();
  });

  it("filters by verified only", async () => {
    const results = await LiftClubSearchService.search({
      origin: "",
      destination: "",
      verifiedOnly: true,
    });

    results.forEach((result) => {
      expect(result.listing.verified).toBe(true);
    });
  });
});

describe("LiftClubService fee calculations", () => {
  it("calculates traveller fee at 6%", () => {
    expect(LiftClubService.calculateTravellerFee(100)).toBe(6);
    expect(LiftClubService.calculateTravellerFee(200)).toBe(12);
    expect(LiftClubService.calculateTravellerFee(85)).toBe(5);
  });

  it("calculates driver fee at 6%", () => {
    expect(LiftClubService.calculateDriverFee(100)).toBe(6);
    expect(LiftClubService.calculateDriverFee(200)).toBe(12);
    expect(LiftClubService.calculateDriverFee(85)).toBe(5);
  });

  it("calculates totalForTraveller correctly", () => {
    expect(LiftClubService.calculateTotalForTraveller(100)).toBe(106);
    expect(LiftClubService.calculateTotalForTraveller(100, 10)).toBe(116);
  });

  it("calculates driverPayout correctly", () => {
    expect(LiftClubService.calculateDriverPayout(100)).toBe(94);
    expect(LiftClubService.calculateDriverPayout(200)).toBe(188);
  });
});

describe("Lift Club marketplace booking flow (RTR-006/007/011/012)", () => {
  const makeListing = (): LiftClubListing => ({
    id: "listing-test-1",
    driverId: "driver-test-1",
    origin: "Mamelodi",
    destination: "Sandton CBD",
    date: "2026-10-10",
    time: "06:30",
    seatsAvailable: 3,
    basePrice: 100,
    vehicle: "Toyota Corolla · Sedan",
    verified: true,
    driverRating: 4.8,
    createdAt: Date.now(),
  });

  it("RTR-007 — booking holds the itemised total in the wallet", async () => {
    const userId = "traveller-pay-1";
    const walletBefore = await WalletService.get(userId);
    const listing = makeListing();
    const fareBreakdown = {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: LIFT_CLUB_INSURANCE_PER_SEAT,
      total: 116,
    };

    const booking = await LiftClubService.createBooking(
      userId,
      listing,
      1,
      116,
      fareBreakdown,
    );

    expect(booking.payment).toBe("held");
    expect(booking.status).toBe("requested");
    expect(booking.fareBreakdown.total).toBe(116);

    const walletAfter = await WalletService.get(userId);
    expect(walletAfter.balance).toBe(walletBefore.balance - 116);
  });

  it("RTR-007 — booking creates a masked numeric-only thread", async () => {
    const userId = "traveller-pay-2";
    const listing = makeListing();
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });

    const thread = await MaskedMessagingService.getThreadForBooking(booking.id);
    expect(thread).not.toBeNull();
    expect(thread!.participants[userId]).toBe("Traveller");
    expect(thread!.participants[listing.driverId]).toBe("Driver");
  });

  it("RTR-011 — cancelling a held booking refunds the wallet", async () => {
    const userId = "traveller-pay-3";
    const listing = makeListing();
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });
    const walletHeld = await WalletService.get(userId);

    const cancelled = await LiftClubService.cancelBooking(userId, booking.id);

    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.payment).toBe("refunded");
    const walletRefunded = await WalletService.get(userId);
    expect(walletRefunded.balance).toBe(walletHeld.balance + 106);
  });

  it("RTR-011 — completed bookings cannot be cancelled", async () => {
    const userId = "traveller-pay-4";
    const listing = makeListing();
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });
    await LiftClubService.confirmArrival(userId, booking.id);

    await expect(
      LiftClubService.cancelBooking(userId, booking.id),
    ).rejects.toThrow();
  });

  it("RTR-012 — confirming arrival settles escrow and pays the driver net of 6%", async () => {
    const userId = "traveller-pay-5";
    const driverId = "driver-test-settle";
    const listing = { ...makeListing(), driverId };
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });
    const driverWalletBefore = await WalletService.get(driverId);

    const completed = await LiftClubService.confirmArrival(userId, booking.id);

    expect(completed.status).toBe("completed");
    expect(completed.payment).toBe("paid");
    // BR-007 — driver receives base fare minus the 6% driver-side fee.
    const driverWalletAfter = await WalletService.get(driverId);
    expect(driverWalletAfter.balance).toBe(driverWalletBefore.balance + 94);
  });

  it("RTR-012 — completed trips can be rated with a four-category review", async () => {
    const userId = "traveller-pay-6";
    const listing = makeListing();
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });
    await LiftClubService.confirmArrival(userId, booking.id);

    const rated = await LiftClubService.rateBooking(userId, booking.id, {
      safety: 5,
      punctuality: 4,
      cleanliness: 5,
      communication: 4,
      comment: "Smooth trip",
    });

    expect(rated.status).toBe("completed");
    expect(rated.rating).toBe(5);
    expect(rated.review?.safety).toBe(5);
  });

  it("RTR-012 — active trips cannot be rated", async () => {
    const userId = "traveller-pay-7";
    const listing = makeListing();
    const booking = await LiftClubService.createBooking(userId, listing, 1, 106, {
      baseFare: 100,
      travellerFee: 6,
      driverFee: 6,
      insurance: 0,
      total: 106,
    });

    await expect(
      LiftClubService.rateBooking(userId, booking.id, {
        safety: 5,
        punctuality: 5,
        cleanliness: 5,
        communication: 5,
      }),
    ).rejects.toThrow();
  });

  it("RTR-005 — counter-offers are recorded and sent through the masked conversation", async () => {
    const userId = "traveller-offer-1";
    const listing = makeListing();
    const offer = await LiftClubService.createOffer(userId, listing, 1, 90);

    expect(offer.offeredPrice).toBe(90);
    expect(offer.basePrice).toBe(100);
    expect(offer.status).toBe("pending");

    // The offer must travel through the masked numeric-only channel.
    const negotiationKey = storageKey(
      "data",
      "global",
      "lift-club-offer-threads",
    );
    const threads = loadJson<Record<string, string>>(negotiationKey, {});
    const threadId = threads[`${listing.id}:${userId}`];
    expect(threadId).toBeDefined();
    const messages = await MaskedMessagingService.getMessages(threadId!);
    expect(messages.length).toBe(1);
    expect(messages[0].body).toBe("90");
    expect(messages[0].senderLabel).toBe("Traveller");
    expect(messages[0].isSystem).toBe(false);
  });

  it("RTR-005 / BR-009 — non-numeric offers are rejected by the masked channel", async () => {
    const userId = "traveller-offer-2";
    const listing = makeListing();
    await LiftClubService.createOffer(userId, listing, 1, 90);

    const negotiationKey = storageKey(
      "data",
      "global",
      "lift-club-offer-threads",
    );
    const threads = loadJson<Record<string, string>>(negotiationKey, {});
    const threadId = threads[`${listing.id}:${userId}`];
    expect(threadId).toBeDefined();

    await expect(
      MaskedMessagingService.sendMessage(threadId!, userId, "call me on 082 555 1234"),
    ).rejects.toThrow(/numeric/i);
  });
});
