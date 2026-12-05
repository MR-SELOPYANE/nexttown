import type {
  CargoBooking,
  CargoException,
  CargoInsuranceOption,
  CargoOffer,
  CargoRequest,
  CargoTrackingEvent,
} from "../domain/types";
import { matchCargoCapacity, type CargoCapacityCandidate } from "../matching";
import { PricingRuleStore } from "../pricing/rule-store";
import { MaskedMessagingService } from "./masked-messaging-service";
import { WalletService } from "./wallet-service";
import { latency, loadJson, makeRef, saveJson, storageKey, uid } from "./core";
import { AuditService } from "./audit-service";
import { LegalGateService } from "./legal-gate-service";
import { PaymentService } from "./payment-service";

const requestsKey = (userId: string) => storageKey("cargo", userId, "requests");
const offersKey = (requestId: string) => storageKey("cargo", requestId, "offers");
const bookingsKey = (userId: string) => storageKey("cargo", userId, "bookings");
const bookingsIndexKey = storageKey("cargo", "bookings", "index");
const trackingKey = (bookingId: string) => storageKey("cargo", bookingId, "tracking");
const exceptionsKey = (bookingId: string) => storageKey("cargo", bookingId, "exceptions");

const capacity: CargoCapacityCandidate[] = [
  {
    id: "cargo-van-jhb-pta",
    transporterId: "transporter-van-1",
    transporterLabel: "Next Town Van Network",
    mode: "van",
    from: "Johannesburg",
    to: "Pretoria",
    legKind: "back_load",
    availableFrom: "2026-01-01",
    capacityKg: 800,
    capacityM3: 6,
    acceptedCargoTypes: ["general", "fragile", "documents"],
    handling: ["none", "tailgate"],
    basePrice: 950,
    etaHours: 2,
    notes: "Same-day return-load space with photo handover.",
  },
  {
    id: "cargo-truck-dbn-jhb",
    transporterId: "transporter-truck-1",
    transporterLabel: "Mokoena Haulage",
    mode: "truck",
    from: "Durban",
    to: "Johannesburg",
    legKind: "empty_leg",
    availableFrom: "2026-01-01",
    capacityKg: 34000,
    capacityM3: 82,
    acceptedCargoTypes: ["general", "fragile", "container", "overweight"],
    handling: ["none", "pallet_jack", "forklift", "tailgate"],
    basePrice: 12400,
    etaHours: 10,
    notes: "Tautliner return leg; depot loading and pallet handling available.",
  },
  {
    id: "cargo-rail-jhb-cpt",
    transporterId: "transporter-rail-1",
    transporterLabel: "Southern Rail Cargo",
    mode: "rail",
    from: "Johannesburg",
    to: "Cape Town",
    legKind: "scheduled",
    availableFrom: "2026-01-01",
    capacityKg: 50000,
    capacityM3: 120,
    acceptedCargoTypes: ["general", "container", "overweight"],
    handling: ["none", "forklift", "crane"],
    basePrice: 8900,
    etaHours: 30,
    notes: "Scheduled rail wagon with terminal-to-terminal handling.",
  },
  {
    id: "cargo-flight-jhb-dbn",
    transporterId: "transporter-air-1",
    transporterLabel: "NT Air Cargo Partners",
    mode: "flight",
    from: "Johannesburg",
    to: "Durban",
    legKind: "scheduled",
    availableFrom: "2026-01-01",
    capacityKg: 500,
    capacityM3: 3,
    acceptedCargoTypes: ["general", "perishable", "fragile", "documents"],
    handling: ["none", "climate_controlled"],
    basePrice: 3200,
    etaHours: 3,
    notes: "Air-cargo space and permitted airline-seat baggage options.",
  },
  {
    id: "cargo-ship-dbn-cpt",
    transporterId: "transporter-ship-1",
    transporterLabel: "Coastal Container Line",
    mode: "ship",
    from: "Durban",
    to: "Cape Town",
    legKind: "scheduled",
    availableFrom: "2026-01-01",
    capacityKg: 100000,
    capacityM3: 200,
    acceptedCargoTypes: ["general", "container", "overweight"],
    handling: ["none", "crane", "forklift"],
    basePrice: 15800,
    etaHours: 48,
    notes: "Port-to-port container capacity; customs documentation required.",
  },
];

const feeRate = (): number => PricingRuleStore.get().tiers[0]?.serviceFeeRate ?? 0.12;
const insuranceOptions: CargoInsuranceOption[] = [
  {
    id: "basic-transit",
    provider: "NEXT TOWN Protect (placeholder)",
    policyType: "Basic transit cover",
    coverageValue: 10000,
    premium: 150,
    terms: ["Accidental loss or damage in transit", "Subject to declared value"],
    placeholder: true,
  },
  {
    id: "extended-transit",
    provider: "NEXT TOWN Protect (placeholder)",
    policyType: "Extended transit cover",
    coverageValue: 50000,
    premium: 450,
    terms: ["Loss, damage and handling incidents", "Subject to declared value"],
    placeholder: true,
  },
];

function readRequests(userId: string): CargoRequest[] {
  return loadJson<CargoRequest[]>(requestsKey(userId), []);
}

function writeRequests(userId: string, value: CargoRequest[]): void {
  saveJson(requestsKey(userId), value);
}

function requestById(requestId: string): CargoRequest | null {
  const owner = loadJson<string | null>(storageKey("cargo", requestId, "owner"), null);
  return owner ? readRequests(owner).find((request) => request.id === requestId) ?? null : null;
}

function addTracking(bookingId: string, stage: CargoTrackingEvent["stage"], label: string, note?: string) {
  const events = loadJson<CargoTrackingEvent[]>(trackingKey(bookingId), []);
  saveJson(trackingKey(bookingId), [...events, { id: uid(), bookingId, stage, label, at: Date.now(), note }]);
}

export type CargoRequestInput = Omit<
  CargoRequest,
  "id" | "ref" | "requesterId" | "volumeM3" | "status" | "createdAt" | "updatedAt"
>;

export const CargoRequestService = {
  async create(requesterId: string, input: CargoRequestInput): Promise<CargoRequest> {
    await latency(350);
    if (!input.collectionAddress.trim() || !input.deliveryAddress.trim()) {
      throw new Error("Collection and delivery addresses are required.");
    }
    if (input.weightKg <= 0 || input.lengthM <= 0 || input.widthM <= 0 || input.heightM <= 0) {
      throw new Error("Weight and all dimensions must be greater than zero.");
    }
    const now = Date.now();
    const request: CargoRequest = {
      ...input,
      id: uid(),
      ref: makeRef("NT-CAR"),
      requesterId,
      volumeM3: input.lengthM * input.widthM * input.heightM,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
    writeRequests(requesterId, [request, ...readRequests(requesterId)]);
    saveJson(storageKey("cargo", request.id, "owner"), requesterId);
    return request;
  },

  async mine(requesterId: string): Promise<CargoRequest[]> {
    await latency(150);
    return readRequests(requesterId).sort((a, b) => b.createdAt - a.createdAt);
  },

  async get(requesterId: string, requestId: string): Promise<CargoRequest | null> {
    await latency(100);
    return readRequests(requesterId).find((request) => request.id === requestId) ?? null;
  },

  async search(requestId: string): Promise<CargoOffer[]> {
    await latency(450);
    LegalGateService.assertEnabled("cargo");
    const request = requestById(requestId);
    if (!request) throw new Error("Cargo request not found.");
    const matches = matchCargoCapacity(capacity, request);
    const existing = loadJson<CargoOffer[]>(offersKey(requestId), []);
    if (existing.length > 0) return existing;
    const offers = matches.map(({ candidate }) => {
      const platformFee = Math.round(candidate.basePrice * feeRate());
      const insurancePrice = request.insuranceRequired ? insuranceOptions[0].premium : 0;
      return {
        id: uid(),
        requestId,
        transporterId: candidate.transporterId,
        transporterLabel: candidate.transporterLabel,
        mode: candidate.mode,
        legKind: candidate.legKind,
        basePrice: candidate.basePrice,
        platformFee,
        insurancePrice,
        insuranceProvider: insurancePrice ? insuranceOptions[0].provider : undefined,
        insurancePolicy: insurancePrice ? insuranceOptions[0].id : undefined,
        total: candidate.basePrice + platformFee + insurancePrice,
        etaHours: candidate.etaHours,
        capacityKg: candidate.capacityKg,
        capacityM3: candidate.capacityM3,
        notes: candidate.notes,
        status: "pending",
        createdAt: Date.now(),
      } satisfies CargoOffer;
    });
    saveJson(offersKey(requestId), offers);
    for (const offer of offers) {
      AuditService.append({ actorId: offer.transporterId, action: "offer.submitted", entityType: "cargo-offer", entityId: offer.id, after: offer });
    }
    return offers;
  },

  async getOffers(requestId: string): Promise<CargoOffer[]> {
    await latency(100);
    return loadJson<CargoOffer[]>(offersKey(requestId), []);
  },

  async counterOffer(requesterId: string, offerId: string, amount: number): Promise<CargoOffer> {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Counter-offer must be a positive number.");
    const requests = await this.mine(requesterId);
    const request = requests.find((item) => loadJson<CargoOffer[]>(offersKey(item.id), []).some((offer) => offer.id === offerId));
    if (!request) throw new Error("Offer not found.");
    const offers = loadJson<CargoOffer[]>(offersKey(request.id), []);
    const offer = offers.find((item) => item.id === offerId);
    if (!offer) throw new Error("Offer not found.");
    const updated = { ...offer, counterAmount: amount, status: "countered" as const, respondedAt: Date.now() };
    saveJson(offersKey(request.id), offers.map((item) => (item.id === offerId ? updated : item)));
    const thread = await MaskedMessagingService.getThreadForBooking(request.id) ??
      await MaskedMessagingService.createThread(request.id, { [requesterId]: "Client", [offer.transporterId]: "Transporter" });
    await MaskedMessagingService.sendMessage(thread.id, requesterId, String(amount));
    return updated;
  },

  async book(
    requesterId: string,
    requestId: string,
    offerId: string,
    paidFromWallet: boolean,
    insuranceId?: string,
  ): Promise<CargoBooking> {
    LegalGateService.assertEnabled("cargo");
    const request = await this.get(requesterId, requestId);
    if (!request) throw new Error("Cargo request not found.");
    const offers = await this.getOffers(requestId);
    const offer = offers.find((item) => item.id === offerId);
    if (!offer) throw new Error("Offer not found.");
    const insurance = insuranceId ? insuranceOptions.find((item) => item.id === insuranceId) : undefined;
    const insurancePrice = request.insuranceRequired ? (insurance?.premium ?? offer.insurancePrice) : 0;
    const total = offer.basePrice + offer.platformFee + insurancePrice;
    const ref = makeRef("NT-CAB");
    await WalletService.hold(requesterId, total, ref, paidFromWallet);
    const booking: CargoBooking = {
      id: uid(), ref, requestId, requesterId, transporterId: offer.transporterId,
      transporterLabel: offer.transporterLabel, mode: offer.mode, offerId,
      basePrice: offer.basePrice, platformFee: offer.platformFee, insurancePrice,
      insuranceProvider: insurance?.provider ?? offer.insuranceProvider,
      insurancePolicy: insurance?.id ?? offer.insurancePolicy, total,
      collectionAddress: request.collectionAddress, collectionContact: request.collectionContact,
      deliveryAddress: request.deliveryAddress, deliveryContact: request.deliveryContact,
      weightKg: request.weightKg, status: "confirmed", payment: "held", paidFromWallet,
      podCode: String(Math.floor(100000 + Math.random() * 900000)), createdAt: Date.now(), updatedAt: Date.now(),
    };
    PaymentService.issueReceipt(
      requesterId,
      booking.ref,
      [
        { label: "Transporter base charge", amount: booking.basePrice },
        { label: "NEXT TOWN fee", amount: booking.platformFee },
        { label: "Cargo insurance", amount: booking.insurancePrice },
      ],
      paidFromWallet ? "wallet" : "payfast",
    );
    saveJson(bookingsKey(requesterId), [booking, ...loadJson<CargoBooking[]>(bookingsKey(requesterId), [])]);
    saveJson(bookingsIndexKey, [booking, ...loadJson<CargoBooking[]>(bookingsIndexKey, [])]);
    writeRequests(requesterId, readRequests(requesterId).map((item) => item.id === requestId ? { ...item, status: "booked" as const, updatedAt: Date.now() } : item));
    addTracking(booking.id, "confirmed", "Transporter confirmed the movement");
    AuditService.append({ actorId: requesterId, action: "booking.created", entityType: "cargo-booking", entityId: booking.id, after: booking });
    return booking;
  },

  async bookings(requesterId: string): Promise<CargoBooking[]> {
    await latency(120);
    return loadJson<CargoBooking[]>(bookingsKey(requesterId), []);
  },

  async advance(requesterId: string, bookingId: string): Promise<CargoBooking> {
    const all = await this.bookings(requesterId);
    const booking = all.find((item) => item.id === bookingId);
    if (!booking) throw new Error("Cargo booking not found.");
    const next: Record<CargoBooking["status"], CargoBooking["status"] | null> = {
      requested: "confirmed", confirmed: "at_depot", at_depot: "loaded", loaded: "in_transit",
      in_transit: "arrived", arrived: "delivered", delivered: "completed", completed: null, cancelled: null,
    };
    const status = next[booking.status];
    if (!status) throw new Error("Cargo booking cannot be advanced.");
    const updated = { ...booking, status, updatedAt: Date.now(), completedAt: status === "completed" ? Date.now() : undefined };
    saveJson(bookingsKey(requesterId), all.map((item) => item.id === bookingId ? updated : item));
    AuditService.append({ actorId: requesterId, action: "status.changed", entityType: "cargo-booking", entityId: bookingId, before: booking, after: updated });
    if (status !== "cancelled") addTracking(bookingId, status, status.replace("_", " "));
    return updated;
  },

  async tracking(bookingId: string): Promise<CargoTrackingEvent[]> {
    return loadJson<CargoTrackingEvent[]>(trackingKey(bookingId), []);
  },

  async addException(bookingId: string, kind: CargoException["kind"], message: string): Promise<CargoException> {
    if (!message.trim()) throw new Error("Exception details are required.");
    const exception = { id: uid(), bookingId, kind, message: message.trim(), status: "open" as const, createdAt: Date.now() };
    saveJson(exceptionsKey(bookingId), [exception, ...loadJson<CargoException[]>(exceptionsKey(bookingId), [])]);
    return exception;
  },

  async exceptions(bookingId: string): Promise<CargoException[]> {
    return loadJson<CargoException[]>(exceptionsKey(bookingId), []);
  },

  async confirmReceipt(requesterId: string, bookingId: string, condition: "good" | "damaged" | "partial", notes: string, photoUrl?: string): Promise<CargoBooking> {
    const all = await this.bookings(requesterId);
    const booking = all.find((item) => item.id === bookingId);
    if (!booking || booking.status !== "delivered") throw new Error("Cargo must be delivered before receipt confirmation.");
    const updated = { ...booking, status: "completed" as const, podCondition: condition, podNotes: notes, podPhotoUrl: photoUrl, completedAt: Date.now(), updatedAt: Date.now() };
    saveJson(bookingsKey(requesterId), all.map((item) => item.id === bookingId ? updated : item));
    addTracking(bookingId, "completed", "Receipt confirmed", condition === "good" ? "Condition accepted" : "Issue reported");
    AuditService.append({ actorId: requesterId, action: "delivery.confirmed", entityType: "cargo-booking", entityId: bookingId, before: booking, after: updated });
    await WalletService.release(requesterId, booking.ref, booking.total);
    return updated;
  },

  async cancel(requesterId: string, bookingId: string): Promise<CargoBooking> {
    const all = await this.bookings(requesterId);
    const booking = all.find((item) => item.id === bookingId);
    if (!booking || ["loaded", "in_transit", "arrived", "delivered", "completed", "cancelled"].includes(booking.status)) {
      throw new Error("This cargo movement can no longer be cancelled.");
    }
    const updated = { ...booking, status: "cancelled" as const, updatedAt: Date.now() };
    saveJson(bookingsKey(requesterId), all.map((item) => item.id === bookingId ? updated : item));
    if (booking.paidFromWallet) await WalletService.refund(requesterId, booking.ref, booking.total);
    AuditService.append({ actorId: requesterId, action: "booking.cancelled", entityType: "cargo-booking", entityId: bookingId, before: booking, after: updated });
    return updated;
  },

  insuranceOptions(): CargoInsuranceOption[] {
    return insuranceOptions;
  },
};
