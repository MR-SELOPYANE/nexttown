import type { Booking, CargoBooking, CargoException, TransporterLoad } from "../domain/types";
import { loadJson, storageKey } from "./core";

const bookings = (): Booking[] => {
  const keys = typeof window === "undefined" ? [] : Object.keys(window.localStorage);
  return keys.filter((key) => key.includes(":data:") && key.endsWith(":bookings"))
    .flatMap((key) => loadJson<Booking[]>(key, []));
};
const cargoBookings = (): CargoBooking[] => {
  const index = loadJson<CargoBooking[]>(storageKey("cargo", "bookings", "index"), []);
  return index;
};
const loads = (): TransporterLoad[] => {
  const index = loadJson<TransporterLoad[]>(storageKey("transporter", "loads"), []);
  return index;
};

export const ReportingService = {
  async summary() {
    const rideBookings = bookings();
    const cargo = cargoBookings();
    const allLoads = loads();
    const allBookings = [...rideBookings, ...cargo.map((item) => ({
      id: item.id,
      status: item.status === "completed" ? "completed" : item.status === "cancelled" ? "cancelled" : "confirmed",
      price: item.total,
      payment: item.payment,
    } as Booking))];
    const completed = allBookings.filter((item) => item.status === "completed").length;
    const cancelled = allBookings.filter((item) => item.status === "cancelled").length;
    const gross = allLoads.reduce((sum, item) => sum + item.gross, 0) +
      rideBookings.reduce((sum, item) => sum + item.price, 0);
    const fees = allLoads.reduce((sum, item) => sum + item.platformFee, 0);
    return {
      bookings: allBookings.length,
      loads: allLoads.length,
      completed,
      cancelled,
      completionRate: allBookings.length ? completed / allBookings.length : 0,
      cancellationRate: allBookings.length ? cancelled / allBookings.length : 0,
      gross,
      fees,
      settlements: allLoads.filter((item) => item.settledAt).reduce((sum, item) => sum + item.net, 0),
      incidents: loadJson<CargoException[]>(storageKey("compliance", "incidents"), []).length,
      utilisation: allLoads.length ? allLoads.filter((item) => item.status !== "declined" && item.status !== "cancelled").length / allLoads.length : 0,
    };
  },
};
