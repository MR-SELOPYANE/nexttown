import type {
  LiftClubDays,
  LiftClubPlan,
  LiftClubListing,
  LiftClubBooking,
  LiftClubOffer,
  MaskedThread,
} from "../domain/types";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";
import { WalletService } from "./wallet-service";
import { PricingRuleStore } from "../pricing/rule-store";
import { MaskedMessagingService } from "./masked-messaging-service";

const plansKey = (userId: string) => storageKey("data", userId, "lift-club-plans");
const bookingsKey = (userId: string) => storageKey("data", userId, "lift-club-bookings");
const offersKey = (userId: string) => storageKey("data", userId, "lift-club-offers");

export type LiftClubInput = {
  from: string;
  to: string;
  time: string;
  days: LiftClubDays;
  weeklyCost: number;
  partners: number;
};

export const LIFT_CLUB_DAYS_LABEL: Record<LiftClubDays, string> = {
  weekdays: "Mon–Fri",
  "all-week": "Every day",
  weekends: "Sat–Sun",
  "mon-wed-fri": "Mon · Wed · Fri",
  "tue-thu": "Tue · Thu",
};

/** Optional trip insurance per seat (ZAR) — WF-R3 / BR-010 itemised before confirmation. */
export const LIFT_CLUB_INSURANCE_PER_SEAT = 10;

export const LiftClubService = {
  async mine(userId: string): Promise<LiftClubPlan[]> {
    await latency(250);
    return (await loadJson<LiftClubPlan[]>(plansKey(userId), [])).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
  },

  async create(userId: string, input: LiftClubInput): Promise<LiftClubPlan> {
    await latency(500);
    const plan: LiftClubPlan = {
      id: uid(),
      userId,
      ...input,
      subscribed: false,
      createdAt: Date.now(),
    };
    await saveJson(plansKey(userId), [
      plan,
      ...(await loadJson<LiftClubPlan[]>(plansKey(userId), [])),
    ]);
    return plan;
  },

  async remove(userId: string, id: string): Promise<void> {
    await latency(200);
    await saveJson(
      plansKey(userId),
      (await loadJson<LiftClubPlan[]>(plansKey(userId), [])).filter((p) => p.id !== id),
    );
  },

  async subscribe(userId: string, id: string): Promise<LiftClubPlan> {
    await latency(600);
    const all = await loadJson<LiftClubPlan[]>(plansKey(userId), []);
    const plan = all.find((p) => p.id === id);
    if (!plan) throw new Error("Lift Club plan not found.");
    const monthly = Math.round(plan.weeklyCost * 4.3);
    await WalletService.pay(userId, monthly, `Lift Club pass · ${plan.id}`);
    const updated = { ...plan, subscribed: true };
    await saveJson(
      plansKey(userId),
      all.map((p) => (p.id === id ? updated : p)),
    );
    return updated;
  },

  async unsubscribe(userId: string, id: string): Promise<LiftClubPlan> {
    await latency(250);
    const all = await loadJson<LiftClubPlan[]>(plansKey(userId), []);
    const updated = all.map((p) => (p.id === id ? { ...p, subscribed: false } : p));
    await saveJson(plansKey(userId), updated);
    return updated.find((p) => p.id === id) as LiftClubPlan;
  },

  // New marketplace methods
  async getBookings(userId: string): Promise<LiftClubBooking[]> {
    await latency(250);
    return (await loadJson<LiftClubBooking[]>(bookingsKey(userId), [])).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
  },

  async createBooking(
    userId: string,
    listing: LiftClubListing,
    seats: number,
    totalPrice: number,
    fareBreakdown: LiftClubBooking["fareBreakdown"],
  ): Promise<LiftClubBooking> {
    await latency(500);
    const booking: LiftClubBooking = {
      id: uid(),
      userId,
      listingId: listing.id,
      driverId: listing.driverId,
      origin: listing.origin,
      destination: listing.destination,
      date: listing.date,
      time: listing.time,
      seats,
      basePrice: listing.basePrice,
      totalPrice,
      fareBreakdown,
      status: "requested",
      payment: "held",
      createdAt: Date.now(),
    };
    // RTR-007 — hold the full fare in escrow before confirming the reservation.
    await WalletService.hold(userId, totalPrice, booking.id, true);
    await saveJson(bookingsKey(userId), [
      booking,
      ...(await loadJson<LiftClubBooking[]>(bookingsKey(userId), [])),
    ]);
    // Create masked numeric-only messaging thread (BR-009 / PLT-005 / AC-007)
    await MaskedMessagingService.createThread(booking.id, {
      [userId]: "Traveller",
      [listing.driverId]: "Driver",
    });
    return booking;
  },

  async getBooking(userId: string, bookingId: string): Promise<LiftClubBooking | null> {
    await latency(150);
    const all = await loadJson<LiftClubBooking[]>(bookingsKey(userId), []);
    return all.find((b) => b.id === bookingId) ?? null;
  },

  async cancelBooking(userId: string, bookingId: string): Promise<LiftClubBooking> {
    await latency(300);
    const all = await loadJson<LiftClubBooking[]>(bookingsKey(userId), []);
    const booking = all.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (booking.status === "completed" || booking.status === "cancelled") {
      throw new Error("Completed bookings cannot be cancelled.");
    }
    const updated: LiftClubBooking = {
      ...booking,
      status: "cancelled",
      payment: booking.payment === "held" ? "refunded" : booking.payment,
    };
    if (booking.payment === "held") {
      await WalletService.refund(userId, booking.id, booking.totalPrice);
    }
    await saveJson(
      bookingsKey(userId),
      all.map((b) => (b.id === bookingId ? updated : b)),
    );
    return updated;
  },

  async confirmArrival(userId: string, bookingId: string): Promise<LiftClubBooking> {
    await latency(300);
    const all = await loadJson<LiftClubBooking[]>(bookingsKey(userId), []);
    const booking = all.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    // RTR-012 — arrival can be confirmed from any active lifecycle state in
    // this prototype (there is no separate driver-accept step).
    if (
      booking.status === "completed" ||
      booking.status === "cancelled"
    ) {
      throw new Error("Booking is already completed or cancelled.");
    }
    const updated: LiftClubBooking = {
      ...booking,
      status: "completed",
      payment: "paid",
      completedAt: Date.now(),
    };
    // RTR-012 / BR-007 — release escrow and settle with the driver,
    // deducting the 6% driver-side fee from their payout.
    await WalletService.release(userId, booking.id, booking.totalPrice);
    const driverFeeRate =
      booking.fareBreakdown.baseFare > 0
        ? booking.fareBreakdown.driverFee / booking.fareBreakdown.baseFare
        : 0;
    await WalletService.creditPayout(
      booking.driverId,
      `Lift Club · ${booking.origin} → ${booking.destination}`,
      booking.fareBreakdown.baseFare,
      driverFeeRate,
    );
    await saveJson(
      bookingsKey(userId),
      all.map((b) => (b.id === bookingId ? updated : b)),
    );
    return updated;
  },

  async getOffers(userId: string): Promise<LiftClubOffer[]> {
    await latency(200);
    return (await loadJson<LiftClubOffer[]>(offersKey(userId), [])).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
  },

  async createOffer(
    userId: string,
    listing: LiftClubListing,
    seats: number,
    offeredPrice: number,
  ): Promise<LiftClubOffer> {
    await latency(300);
    if (!Number.isFinite(offeredPrice) || offeredPrice <= 0) {
      throw new Error("Counter-offer must be a positive numeric amount.");
    }
    const offer: LiftClubOffer = {
      id: uid(),
      userId,
      listingId: listing.id,
      driverId: listing.driverId,
      seats,
      offeredPrice,
      basePrice: listing.basePrice,
      status: "pending",
      createdAt: Date.now(),
    };
    await saveJson(offersKey(userId), [
      offer,
      ...(await loadJson<LiftClubOffer[]>(offersKey(userId), [])),
    ]);
    // RTR-005 / BR-009 — submit the counter-offer through the masked
    // platform conversation as a numeric-only message.
    await this.sendMaskedOffer(userId, listing, offer);
    return offer;
  },

  /** Find (or create) the masked negotiation thread for a listing, then send the numeric offer. */
  async sendMaskedOffer(
    userId: string,
    listing: LiftClubListing,
    offer: LiftClubOffer,
  ): Promise<void> {
    const negotiationKey = storageKey(
      "data",
      "global",
      "lift-club-offer-threads",
    );
    const threads = await loadJson<Record<string, string>>(negotiationKey, {});
    const threadLookupKey = `${listing.id}:${userId}`;
    let threadId = threads[threadLookupKey];
    if (!threadId) {
      const thread = await MaskedMessagingService.createThread(
        `listing:${listing.id}`,
        {
          [userId]: "Traveller",
          [listing.driverId]: "Driver",
        },
      );
      threadId = thread.id;
      await saveJson(negotiationKey, { ...threads, [threadLookupKey]: threadId });
    }
    await MaskedMessagingService.sendMessage(
      threadId,
      userId,
      String(offer.offeredPrice),
    );
  },

  async respondToOffer(offerId: string, accept: boolean): Promise<LiftClubOffer> {
    await latency(300);
    // In a real implementation, this would be stored per driver
    // For now, we'll store it globally
    const all = await loadJson<LiftClubOffer[]>(offersKey("global"), []);
    const offer = all.find((o) => o.id === offerId);
    if (!offer) throw new Error("Offer not found.");
    const updated: LiftClubOffer = {
      ...offer,
      status: accept ? "accepted" : "rejected",
    };
    await saveJson(
      offersKey("global"),
      all.map((o) => (o.id === offerId ? updated : o)),
    );
    return updated;
  },

  // Fee calculation helpers per BR-007 — rates come from the configurable
  // pricing rules (lift-club tier feeSplit), never hard-coded.
  feeSplit(): { travellerRate: number; driverRate: number } {
    const tier = PricingRuleStore.get().tiers.find((t) => t.id === "lift-club");
    return tier?.feeSplit ?? { travellerRate: 0.06, driverRate: 0.06 };
  },

  calculateTravellerFee(basePrice: number): number {
    return Math.round(basePrice * this.feeSplit().travellerRate);
  },

  calculateDriverFee(basePrice: number): number {
    return Math.round(basePrice * this.feeSplit().driverRate);
  },

  calculateTotalForTraveller(basePrice: number, insurance: number = 0): number {
    return basePrice + this.calculateTravellerFee(basePrice) + insurance;
  },

  calculateDriverPayout(basePrice: number): number {
    return basePrice - this.calculateDriverFee(basePrice);
  },

  /** RTR-012 — rate/report a completed trip (four-category review, BRS §22). */
  async rateBooking(
    userId: string,
    bookingId: string,
    review: LiftClubBooking["review"],
  ): Promise<LiftClubBooking> {
    await latency(250);
    const all = await loadJson<LiftClubBooking[]>(bookingsKey(userId), []);
    const booking = all.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (booking.status !== "completed") {
      throw new Error("Only completed trips can be rated.");
    }
    if (!review) throw new Error("A review is required.");
    const avg = Math.round(
      (review.safety + review.punctuality + review.cleanliness + review.communication) / 4,
    );
    const updated: LiftClubBooking = { ...booking, review, rating: avg };
    await saveJson(
      bookingsKey(userId),
      all.map((b) => (b.id === bookingId ? updated : b)),
    );
    return updated;
  },
};
