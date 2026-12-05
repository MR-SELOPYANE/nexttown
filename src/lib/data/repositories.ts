/**
 * REPOSITORY INTERFACES
 * --------------------------------------------------------------------------
 * Each domain has a repository interface that abstracts data access.
 *
 * Existing localStorage services will migrate to implement these interfaces.
 * The domain services continue to call the same method signatures;
 * only the underlying implementation changes.
 *
 * Migration map:
 * auth-service          → UserRepository
 * booking-service       → BookingRepository
 * wallet-service        → WalletRepository
 * market-service        → ListingRepository
 * notification-service  → NotificationRepository
 * safety-service        → SafetyRepository
 * lift-club-service       → LiftClubRepository (Lift Club)
 */

import type { DataAdapter } from "./adapter";

// ── User Repository ────────────────────────────────────────────────

export interface UserRepository {
  getAll(): Promise<Record<string, unknown>[]>;
  getById(id: string): Promise<Record<string, unknown> | null>;
  create(user: Record<string, unknown>): Promise<void>;
  update(id: string, updates: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
}

// ── Booking Repository ─────────────────────────────────────────────

export interface BookingRepository {
  getByUser(userId: string): Promise<Record<string, unknown>[]>;
  getById(id: string): Promise<Record<string, unknown> | null>;
  create(booking: Record<string, unknown>): Promise<string>;
  update(id: string, updates: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
}

// ── Wallet Repository ──────────────────────────────────────────────

export interface WalletRepository {
  getWallet(userId: string): Promise<Record<string, unknown> | null>;
  getTransactions(userId: string): Promise<Record<string, unknown>[]>;
  hold(userId: string, amount: number, ref: string): Promise<void>;
  release(userId: string, ref: string): Promise<void>;
  refund(userId: string, ref: string, amount: number): Promise<void>;
  payout(userId: string, amount: number): Promise<void>;
}

// ── Listing Repository ─────────────────────────────────────────────

export interface ListingRepository {
  getAll(type?: string): Promise<Record<string, unknown>[]>;
  getById(id: string): Promise<Record<string, unknown> | null>;
  create(listing: Record<string, unknown>): Promise<string>;
  update(id: string, updates: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
}

// ── Notification Repository ────────────────────────────────────────

export interface NotificationRepository {
  getByUser(userId: string): Promise<Record<string, unknown>[]>;
  create(notification: Record<string, unknown>): Promise<string>;
  markRead(id: string): Promise<void>;
  clear(userId: string): Promise<void>;
}

// ── Safety Repository ──────────────────────────────────────────────

export interface SafetyRepository {
  recordEvent(userId: string, bookingId: string, event: Record<string, unknown>): Promise<void>;
  getEvents(userId: string, bookingId: string): Promise<Record<string, unknown>[]>;
  createIncident(incident: Record<string, unknown>): Promise<string>;
}

// ── Lift Club Repository ─────────────────────────────────

export interface LiftClubRepository {
  getByUser(userId: string): Promise<Record<string, unknown>[]>;
  create(plan: Record<string, unknown>): Promise<string>;
  subscribe(userId: string, id: string): Promise<void>;
  unsubscribe(userId: string, id: string): Promise<void>;
  remove(userId: string, id: string): Promise<void>;
}

// ── Supabase Repository Implementations ─────────────────────────────────────────

import { supabase } from "../supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";

export function createSupabaseRepositories(sb: SupabaseClient = supabase) {
  return {
    users: createSupabaseUserRepository(sb),
    bookings: createSupabaseBookingRepository(sb),
    wallets: createSupabaseWalletRepository(sb),
    listings: createSupabaseListingRepository(sb),
    notifications: createSupabaseNotificationRepository(sb),
    safety: createSupabaseSafetyRepository(sb),
    liftClubs: createSupabaseLiftClubRepository(sb),
  };
}

function createSupabaseUserRepository(sb: SupabaseClient): UserRepository {
  return {
    async getAll() {
      const { data, error } = await sb.from("users").select("*");
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async getById(id: string) {
      const { data, error } = await sb.from("users").select("*").eq("id", id).single();
      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data as Record<string, unknown>;
    },
    async create(user: Record<string, unknown>) {
      const { error } = await sb.from("users").insert(user);
      if (error) throw error;
    },
    async update(id: string, updates: Record<string, unknown>) {
      const { error } = await sb.from("users").update(updates).eq("id", id);
      if (error) throw error;
    },
    async remove(id: string) {
      const { error } = await sb.from("users").delete().eq("id", id);
      if (error) throw error;
    },
  };
}

function createSupabaseBookingRepository(sb: SupabaseClient): BookingRepository {
  return {
    async getByUser(userId: string) {
      const { data, error } = await sb.from("bookings").select("*").eq("user_id", userId);
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async getById(id: string) {
      const { data, error } = await sb.from("bookings").select("*").eq("id", id).single();
      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data as Record<string, unknown>;
    },
    async create(booking: Record<string, unknown>) {
      const { data, error } = await sb.from("bookings").insert(booking).select("id").single();
      if (error) throw error;
      return (data as Record<string, unknown>).id as string;
    },
    async update(id: string, updates: Record<string, unknown>) {
      const { error } = await sb.from("bookings").update(updates).eq("id", id);
      if (error) throw error;
    },
    async remove(id: string) {
      const { error } = await sb.from("bookings").delete().eq("id", id);
      if (error) throw error;
    },
  };
}

function createSupabaseWalletRepository(sb: SupabaseClient): WalletRepository {
  return {
    async getWallet(userId: string) {
      const { data, error } = await sb.from("wallets").select("*").eq("user_id", userId).single();
      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data as Record<string, unknown>;
    },
    async getTransactions(userId: string) {
      const { data, error } = await sb
        .from("transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async hold(userId: string, amount: number, ref: string) {
      const { error } = await sb.from("transactions").insert({
        user_id: userId,
        kind: "escrow_hold",
        amount,
        ref,
        status: "pending",
        label: "Escrow hold",
      });
      if (error) throw error;
    },
    async release(userId: string, ref: string) {
      const { error } = await sb
        .from("transactions")
        .update({ status: "completed" })
        .eq("ref", ref)
        .eq("user_id", userId)
        .eq("kind", "escrow_hold");
      if (error) throw error;
    },
    async refund(userId: string, ref: string, amount: number) {
      const { error } = await sb.from("transactions").insert({
        user_id: userId,
        kind: "refund",
        amount,
        ref,
        status: "completed",
        label: "Refund",
      });
      if (error) throw error;
    },
    async payout(userId: string, amount: number) {
      const { error } = await sb.from("transactions").insert({
        user_id: userId,
        kind: "payout",
        amount,
        status: "pending",
        label: "Payout",
      });
      if (error) throw error;
    },
  };
}

function createSupabaseListingRepository(sb: SupabaseClient): ListingRepository {
  return {
    async getAll(type?: string) {
      let query = sb.from("listings").select("*");
      if (type) query = query.eq("type", type);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async getById(id: string) {
      const { data, error } = await sb.from("listings").select("*").eq("id", id).single();
      if (error) {
        if (error.code === "PGRST116") return null;
        throw error;
      }
      return data as Record<string, unknown>;
    },
    async create(listing: Record<string, unknown>) {
      const { data, error } = await sb.from("listings").insert(listing).select("id").single();
      if (error) throw error;
      return (data as Record<string, unknown>).id as string;
    },
    async update(id: string, updates: Record<string, unknown>) {
      const { error } = await sb.from("listings").update(updates).eq("id", id);
      if (error) throw error;
    },
    async remove(id: string) {
      const { error } = await sb.from("listings").delete().eq("id", id);
      if (error) throw error;
    },
  };
}

function createSupabaseNotificationRepository(sb: SupabaseClient): NotificationRepository {
  return {
    async getByUser(userId: string) {
      const { data, error } = await sb
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async create(notification: Record<string, unknown>) {
      const { data, error } = await sb
        .from("notifications")
        .insert(notification)
        .select("id")
        .single();
      if (error) throw error;
      return (data as Record<string, unknown>).id as string;
    },
    async markRead(id: string) {
      const { error } = await sb.from("notifications").update({ read: true }).eq("id", id);
      if (error) throw error;
    },
    async clear(userId: string) {
      const { error } = await sb.from("notifications").delete().eq("user_id", userId);
      if (error) throw error;
    },
  };
}

function createSupabaseSafetyRepository(sb: SupabaseClient): SafetyRepository {
  return {
    async recordEvent(userId: string, bookingId: string, event: Record<string, unknown>) {
      const { error } = await sb.from("safety_events").insert({
        user_id: userId,
        booking_id: bookingId,
        event,
      });
      if (error) throw error;
    },
    async getEvents(userId: string, bookingId: string) {
      const { data, error } = await sb
        .from("safety_events")
        .select("*")
        .eq("user_id", userId)
        .eq("booking_id", bookingId);
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async createIncident(incident: Record<string, unknown>) {
      const { data, error } = await sb
        .from("safety_incidents")
        .insert(incident)
        .select("id")
        .single();
      if (error) throw error;
      return (data as Record<string, unknown>).id as string;
    },
  };
}

function createSupabaseLiftClubRepository(sb: SupabaseClient): LiftClubRepository {
  return {
    async getByUser(userId: string) {
      const { data, error } = await sb.from("lift_club_plans").select("*").eq("user_id", userId);
      if (error) throw error;
      return (data ?? []) as Record<string, unknown>[];
    },
    async create(plan: Record<string, unknown>) {
      const { data, error } = await sb.from("lift_club_plans").insert(plan).select("id").single();
      if (error) throw error;
      return (data as Record<string, unknown>).id as string;
    },
    async subscribe(userId: string, id: string) {
      const { error } = await sb
        .from("lift_club_plans")
        .update({ subscribed: true })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw error;
    },
    async unsubscribe(userId: string, id: string) {
      const { error } = await sb
        .from("lift_club_plans")
        .update({ subscribed: false })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw error;
    },
    async remove(userId: string, id: string) {
      const { error } = await sb
        .from("lift_club_plans")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
      if (error) throw error;
    },
  };
}
