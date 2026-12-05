import type { CargoBooking, LoadStatus, TransporterLoad } from "../domain/types";
import { PricingRuleStore } from "../pricing/rule-store";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";
import { MaskedMessagingService } from "./masked-messaging-service";
import { AuditService } from "./audit-service";

const indexKey = storageKey("transporter", "loads");
const ownerKey = (userId: string) => storageKey("transporter", userId, "loads");
const feeRate = () => PricingRuleStore.get().tiers[0]?.serviceFeeRate ?? 0.12;

function readAll(): TransporterLoad[] {
  return loadJson<TransporterLoad[]>(indexKey, []);
}

function syncCargoBookings(): TransporterLoad[] {
  const known = readAll();
  const bookingIndex = loadJson<CargoBooking[]>(storageKey("cargo", "bookings", "index"), []);
  const next = [...known];
  for (const booking of bookingIndex) {
    if (next.some((load) => load.cargoBookingId === booking.id)) continue;
    const legId = booking.offerId;
    const baseCharge = booking.basePrice;
    next.push({
      id: uid(),
      legId,
      cargoBookingId: booking.id,
      requestId: booking.requestId,
      transporterId: booking.transporterId,
      requesterId: booking.requesterId,
      cargoDescription: "Cargo consignment",
      origin: booking.collectionAddress,
      destination: booking.deliveryAddress,
      weightKg: booking.weightKg,
      loadingWindow: "As confirmed with requester",
      baseCharge,
      platformFee: booking.platformFee,
      gross: baseCharge,
      net: baseCharge - booking.platformFee,
      status: "offered",
      createdAt: booking.createdAt,
      updatedAt: Date.now(),
    });
  }
  saveJson(indexKey, next);
  return next;
}

export const LoadService = {
  async mine(transporterId: string): Promise<TransporterLoad[]> {
    await latency(180);
    return syncCargoBookings().filter((load) => load.transporterId === transporterId);
  },

  async accept(transporterId: string, loadId: string): Promise<TransporterLoad> {
    return this.updateStatus(transporterId, loadId, "accepted");
  },

  async decline(transporterId: string, loadId: string): Promise<TransporterLoad> {
    return this.updateStatus(transporterId, loadId, "declined");
  },

  async counter(transporterId: string, loadId: string, amount: number): Promise<TransporterLoad> {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Counter-offer must be a positive number.");
    const load = await this.find(transporterId, loadId);
    const updated = { ...load, counterAmount: amount, status: "countered" as const, updatedAt: Date.now() };
    if (load.cargoBookingId) {
      const thread =
        (await MaskedMessagingService.getThreadForBooking(load.cargoBookingId)) ??
        (await MaskedMessagingService.createThread(load.cargoBookingId, {
          [transporterId]: "Transporter",
          [load.requesterId]: "Client",
        }));
      await MaskedMessagingService.sendMessage(thread.id, transporterId, String(amount));
    }
    return this.persist(updated);
  },

  async updateStatus(transporterId: string, loadId: string, status: LoadStatus): Promise<TransporterLoad> {
    const load = await this.find(transporterId, loadId);
    if (status === "closed" && load.status !== "delivered") {
      throw new Error("A load can only be closed after delivery and proof of delivery.");
    }
    const updated = { ...load, status, updatedAt: Date.now() };
    AuditService.append({ actorId: transporterId, action: "status.changed", entityType: "transporter-load", entityId: loadId, before: load, after: updated });
    return this.persist(updated);
  },

  async recordPod(
    transporterId: string,
    loadId: string,
    condition: "good" | "damaged" | "partial",
    notes: string,
    podPhotoUrl?: string,
  ): Promise<TransporterLoad> {
    const load = await this.find(transporterId, loadId);
    if (load.status !== "delivered") throw new Error("Mark the load delivered before capturing POD.");
    const updated: TransporterLoad = {
      ...load,
      status: "closed",
      podCondition: condition,
      podNotes: notes.trim(),
      podPhotoUrl,
      settledAt: Date.now(),
      updatedAt: Date.now(),
    };
    AuditService.append({ actorId: transporterId, action: "delivery.confirmed", entityType: "transporter-load", entityId: loadId, before: load, after: updated });
    AuditService.append({ actorId: transporterId, action: "settlement.completed", entityType: "transporter-load", entityId: loadId, after: updated });
    return this.persist(updated);
  },

  async earnings(transporterId: string): Promise<{ gross: number; fees: number; net: number; settled: number }> {
    const loads = await this.mine(transporterId);
    return loads.reduce(
      (summary, load) => ({
        gross: summary.gross + load.gross,
        fees: summary.fees + load.platformFee,
        net: summary.net + load.net,
        settled: summary.settled + (load.settledAt ? load.net : 0),
      }),
      { gross: 0, fees: 0, net: 0, settled: 0 },
    );
  },

  async find(transporterId: string, loadId: string): Promise<TransporterLoad> {
    const load = (await this.mine(transporterId)).find((item) => item.id === loadId);
    if (!load) throw new Error("Transporter load not found.");
    return load;
  },

  async persist(load: TransporterLoad): Promise<TransporterLoad> {
    const all = readAll().map((item) => (item.id === load.id ? load : item));
    saveJson(indexKey, all);
    saveJson(ownerKey(load.transporterId), all.filter((item) => item.transporterId === load.transporterId));
    return load;
  },
};
