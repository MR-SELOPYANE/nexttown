import type { MarketType, Role } from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  traveler: "Traveler",
  driver: "Driver",
  trucker: "Truck operator",
  airline: "Airline / charter",
  business: "Business / logistics",
  school: "School transport",
  transporter: "Transporter",
  admin: "Administrator",
};

export const ROLE_SHORT: Record<Role, string> = {
  traveler: "Traveler",
  driver: "Driver",
  trucker: "Trucker",
  airline: "Airline",
  business: "Business",
  school: "School",
  transporter: "Transporter",
  admin: "Admin",
};

export const OPERATOR_ROLES: Role[] = ["driver", "trucker", "airline", "business", "transporter"];

export function isOperator(role: Role): boolean {
  return OPERATOR_ROLES.includes(role);
}

/** Which marketplace a role primarily operates in. */
export const ROLE_MARKET: Partial<Record<Role, MarketType>> = {
  driver: "ride",
  trucker: "freight",
  airline: "flight",
};

/** Where a signed-in role lands first — operators get their working console. */
export const ROLE_HOME: Record<Role, string> = {
  traveler: "/dashboard",
  driver: "/drive",
  trucker: "/truck",
  airline: "/airline",
  business: "/business",
  transporter: "/business",
  school: "/school",
  admin: "/admin",
};

/** Registration roles the public can self-select. */
export const REGISTRATION_ROLES = [
  "traveler",
  "driver",
  "trucker",
  "airline",
  "business",
  "transporter",
] as const;

export const ROLE_TAGLINE: Record<Role, string> = {
  traveler: "Book rides, send parcels and travel affordably.",
  driver: "Fill empty seats and earn from every trip.",
  trucker: "Sell return-load capacity, never drive empty.",
  airline: "Sell seats that would otherwise fly empty.",
  business: "Move staff, cargo and parcels at volume pricing.",
  school: "Coordinate safe school transport.",
  transporter: "Publish capacity, accept cargo and manage delivery settlement.",
  admin: "Operate and govern the platform.",
};
