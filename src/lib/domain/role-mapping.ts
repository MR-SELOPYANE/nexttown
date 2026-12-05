/**
 * CLERK → DOMAIN ROLE MAPPING
 * --------------------------------------------------------------------------
 * Translates Clerk user metadata into the canonical NEXT TOWN `Role` type.
 *
 * The mapping is authoritative in one direction only:
 *   Clerk publicMetadata.role (string) → domain Role
 *
 * Clerk stores the role on `publicMetadata` so it is readable by the client
 * (needed for UI branching) but NOT writable by the user via the client SDK.
 * The webhook sync layer (src/lib/webhooks/clerk-sync.ts) is the only place
 * that mutates these fields server-side, after a user.created / user.updated
 * event is verified.
 *
 * Unknown or missing roles fall back to `traveler` — the safest default for
 * a new sign-up that has not been explicitly assigned an operator role.
 */

import type { Role } from "./types";

/** The set of roles a self-serve user may pick at registration. */
export type DomainRole = Role;

/** Roles that require operator-level verification before they can transact. */
const OPERATOR_ROLES: ReadonlySet<Role> = new Set([
  "driver",
  "trucker",
  "airline",
  "business",
  "transporter",
]);

/**
 * Normalise a raw Clerk metadata value into a canonical domain Role.
 * Falls back to `traveler` for anything unrecognised so a misconfigured
 * webhook or a stale metadata value can never crash the UI.
 */
export function clerkRoleToDomainRole(raw: DomainRole | string | undefined | null): Role {
  if (typeof raw !== "string") return "traveler";
  const normalized = raw.trim().toLowerCase();
  if (normalized === "traveler" || normalized === "passenger" || normalized === "passenger") {
    return "traveler";
  }
  if (normalized === "driver") return "driver";
  if (normalized === "trucker" || normalized === "trucker") return "trucker";
  if (normalized === "airline" || normalized === "airline") return "airline";
  if (normalized === "business") return "business";
  if (normalized === "school") return "school";
  if (normalized === "transporter") return "transporter";
  if (normalized === "admin") return "admin";
  return "traveler";
}

/** True when the role represents a verified operator (must pass KYC). */
export function isOperatorRole(role: Role | undefined): boolean {
  return role != null && OPERATOR_ROLES.has(role);
}

/**
 * The Clerk metadata shape written by the sync webhook and read by the
 * auth-context → SessionUser mapper.
 */
export type ClerkUserMetadata = {
  role?: DomainRole;
  phone?: string;
  status?: "active" | "suspended";
  idType?: "sa-id" | "passport";
  idNumber?: string;
  emergencyContact?: string;
  emergencyNumber?: string;
};

/** Pull typed metadata out of a Clerk `User.publicMetadata` bag. */
export function parseClerkMetadata(
  publicMetadata: Record<string, unknown> | undefined | null,
): ClerkUserMetadata {
  const meta = (publicMetadata ?? {}) as Record<string, unknown>;
  return {
    role: typeof meta.role === "string" ? (meta.role as DomainRole) : undefined,
    phone: typeof meta.phone === "string" ? meta.phone : undefined,
    status: meta.status === "active" || meta.status === "suspended" ? meta.status : undefined,
    idType: meta.idType === "sa-id" || meta.idType === "passport" ? meta.idType : undefined,
    idNumber: typeof meta.idNumber === "string" ? meta.idNumber : undefined,
    emergencyContact:
      typeof meta.emergencyContact === "string" ? meta.emergencyContact : undefined,
    emergencyNumber:
      typeof meta.emergencyNumber === "string" ? meta.emergencyNumber : undefined,
  };
}