import type { LiftClubListing } from "../domain/types";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";
import { lookupPlace } from "../sa-places";
import { matchDrivers } from "../matching/match";
import { resolveConfig } from "../matching/config";
import { PricingRuleStore } from "../pricing/rule-store";
import type { DriverCandidate, MatchingRequest } from "../matching/types";

const key = () => storageKey("data", "global", "lift-club-listings");

export type LiftClubSearchQuery = {
  origin: string;
  destination: string;
  date?: string;
  time?: string;
  requiredSeats?: number;
  minPrice?: number;
  maxPrice?: number;
  verifiedOnly?: boolean;
};

export type LiftClubSearchResult = {
  listing: LiftClubListing;
  score: number;
  etaMin: number;
  distanceKm: number;
  verified: boolean;
  vehicleType: string;
  departureTime: string;
  pricePerSeat: number;
  travellerFee: number;
  driverFee: number;
  totalForTraveller: number;
};

function extractVehicleType(capacity: string): string {
  const parts = capacity.split("·").map((s) => s.trim());
  return parts[0] || "Unknown";
}

function extractDepartureTime(when: string): string {
  const match = when.match(/(\d{1,2}:\d{2})/);
  return match ? match[1] : when;
}

function isVerified(listing: LiftClubListing): boolean {
  return listing.verified;
}

function listingToCandidate(
  listing: LiftClubListing,
  originCoords: { lat: number; lng: number },
): DriverCandidate {
  const fromCoords = lookupPlace(listing.origin) ?? originCoords;
  const vehicleType = extractVehicleType(listing.vehicle).toLowerCase();

  const vehicleClassMap: Record<string, "hatch" | "sedan" | "suv" | "minivan" | "minibus"> = {
    hatch: "hatch",
    sedan: "sedan",
    suv: "suv",
    minivan: "minivan",
    minibus: "minibus",
  };

  return {
    driverId: listing.driverId,
    lat: fromCoords.lat,
    lng: fromCoords.lng,
    heading: 0,
    speedKmh: 0,
    status: "available",
    updatedAt: Date.now(),
    activeDispatches: 0,
    recentOffers: 0,
    profile: {
      rating: listing.driverRating,
      acceptanceRate: 0.9,
      cancellationRate: 0.05,
      vehicleClass: vehicleClassMap[vehicleType] ?? "sedan",
      seats: listing.seatsAvailable,
      preferredZone: null,
      rideTypes: ["lift-club"],
      capabilities: [],
    },
  };
}

export const LiftClubSearchService = {
  async search(query: LiftClubSearchQuery): Promise<LiftClubSearchResult[]> {
    await latency(300);

    let listings = await loadJson<LiftClubListing[]>(key(), []);

    const filtered = listings.filter((l) => {
      const originMatch =
        query.origin === "" || l.origin.toLowerCase().includes(query.origin.toLowerCase());
      const destMatch =
        query.destination === "" ||
        l.destination.toLowerCase().includes(query.destination.toLowerCase());
      const dateMatch = !query.date || l.date === query.date;
      const seatMatch = !query.requiredSeats || l.seatsAvailable >= query.requiredSeats;
      const minPriceMatch = query.minPrice === undefined || l.basePrice >= query.minPrice;
      const maxPriceMatch = query.maxPrice === undefined || l.basePrice <= query.maxPrice;
      const verifiedMatch = !query.verifiedOnly || l.verified;

      return (
        originMatch &&
        destMatch &&
        dateMatch &&
        seatMatch &&
        minPriceMatch &&
        maxPriceMatch &&
        verifiedMatch
      );
    });

    const originCoords = lookupPlace(query.origin) ?? {
      lat: -26.2041,
      lng: 28.0473,
    };
    const destCoords = lookupPlace(query.destination) ?? {
      lat: -26.2041,
      lng: 28.0473,
    };

    const candidates = filtered.map((l) => listingToCandidate(l, originCoords));

    const request: MatchingRequest = {
      bookingId: "lift-club-search",
      pickup: originCoords,
      dropoff: destCoords,
      pickupLabel: query.origin,
      dropoffLabel: query.destination,
      rideType: "lift-club",
      vehicleClass: "hatch",
      requiredSeats: query.requiredSeats ?? 1,
      demandIndex: 0.5,
      now: Date.now(),
    };

    const config = resolveConfig({
      maxServiceRadiusKm: 60,
      maxEtaMinutes: 120,
      candidateLimit: 50,
      staleLocationMs: 30 * 60_000,
    });

    const result = matchDrivers(candidates, request, config);

    const scoredMap = new Map<string, { score: number; etaMin: number; distanceKm: number }>();
    for (const scored of result.all) {
      scoredMap.set(scored.candidate.driverId, {
        score: scored.score,
        etaMin: scored.etaMin,
        distanceKm: scored.distanceKm,
      });
    }

    const results: LiftClubSearchResult[] = filtered.map((listing) => {
      const match = scoredMap.get(listing.driverId);
      // BR-007 — 6% traveller / 6% driver split from the configurable
      // pricing rules (lift-club tier feeSplit), never hard-coded.
      const tier = PricingRuleStore.get().tiers.find((t) => t.id === "lift-club");
      const travellerRate = tier?.feeSplit?.travellerRate ?? 0.06;
      const driverRate = tier?.feeSplit?.driverRate ?? 0.06;
      const travellerFee = Math.round(listing.basePrice * travellerRate);
      const driverFee = Math.round(listing.basePrice * driverRate);
      const totalForTraveller = listing.basePrice + travellerFee;

      return {
        listing,
        score: match?.score ?? 0,
        etaMin: match?.etaMin ?? 0,
        distanceKm: match?.distanceKm ?? 0,
        verified: isVerified(listing),
        vehicleType: listing.vehicle,
        departureTime: listing.time,
        pricePerSeat: listing.basePrice,
        travellerFee,
        driverFee,
        totalForTraveller,
      };
    });

    results.sort((a, b) => b.score - a.score);

    return results;
  },

  async createListing(
    listing: Omit<LiftClubListing, "id" | "createdAt">,
  ): Promise<LiftClubListing> {
    await latency(300);
    const all = await loadJson<LiftClubListing[]>(key(), []);
    const newListing: LiftClubListing = {
      ...listing,
      id: uid(),
      createdAt: Date.now(),
    };
    await saveJson(key(), [newListing, ...all]);
    return newListing;
  },

  async getListing(id: string): Promise<LiftClubListing | null> {
    await latency(150);
    const all = await loadJson<LiftClubListing[]>(key(), []);
    return all.find((l) => l.id === id) ?? null;
  },

  async removeListing(id: string): Promise<void> {
    await latency(150);
    const all = await loadJson<LiftClubListing[]>(key(), []);
    await saveJson(
      key(),
      all.filter((l) => l.id !== id),
    );
  },

  async getDriverListings(driverId: string): Promise<LiftClubListing[]> {
    await latency(150);
    const all = await loadJson<LiftClubListing[]>(key(), []);
    return all.filter((l) => l.driverId === driverId).sort((a, b) => b.createdAt - a.createdAt);
  },

  async seedDemoListings(): Promise<void> {
    await latency(100);
    const existing = await loadJson<LiftClubListing[]>(key(), []);
    if (existing.length > 0) return;

    const demoListings: Omit<LiftClubListing, "id" | "createdAt">[] = [
      {
        driverId: "driver-1",
        origin: "Mamelodi",
        destination: "Sandton CBD",
        date: "2026-10-10",
        time: "06:30",
        seatsAvailable: 3,
        basePrice: 85,
        vehicle: "Toyota Corolla · Sedan",
        verified: true,
        driverRating: 4.8,
        driverIdNumber: "90****5678",
      },
      {
        driverId: "driver-2",
        origin: "Soweto",
        destination: "Rosebank",
        date: "2026-10-10",
        time: "07:00",
        seatsAvailable: 2,
        basePrice: 95,
        vehicle: "Volkswagen Golf · Hatchback",
        verified: true,
        driverRating: 4.6,
        driverIdNumber: "88****1234",
      },
      {
        driverId: "driver-3",
        origin: "Pretoria CBD",
        destination: "Midrand",
        date: "2026-10-10",
        time: "06:45",
        seatsAvailable: 4,
        basePrice: 70,
        vehicle: "Hyundai i20 · Hatchback",
        verified: false,
        driverRating: 4.2,
        driverIdNumber: "92****9876",
      },
      {
        driverId: "driver-4",
        origin: "Centurion",
        destination: "Sandton CBD",
        date: "2026-10-10",
        time: "07:15",
        seatsAvailable: 1,
        basePrice: 120,
        vehicle: "BMW X3 · SUV",
        verified: true,
        driverRating: 4.9,
        driverIdNumber: "85****5555",
      },
      {
        driverId: "driver-5",
        origin: "Atteridgeville",
        destination: "Pretoria CBD",
        date: "2026-10-10",
        time: "06:15",
        seatsAvailable: 2,
        basePrice: 55,
        vehicle: "Suzuki Swift · Hatchback",
        verified: false,
        driverRating: 4.0,
        driverIdNumber: "95****1111",
      },
    ];

    for (const listing of demoListings) {
      await this.createListing(listing);
    }
  },
};
