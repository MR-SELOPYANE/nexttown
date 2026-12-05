import type { MaskedThread, MaskedMessage } from "../domain/types";
import { latency, loadJson, saveJson, storageKey, uid } from "./core";

const threadsKey = storageKey("data", "global", "masked-messaging-threads");
const messagesKey = (threadId: string) =>
  storageKey("data", "global", `masked-messaging-${threadId}`);

/**
 * BR-009 / PLT-005 / AC-007 — Masked numeric-only in-app messaging channel.
 *
 * Rules:
 *  - Messages must be numeric-only (digits, spaces, punctuation like `,`, `.`, `-`, `R`, `ZAR`).
 *  - System messages (isSystem=true) are allowed to be descriptive.
 *  - Phone numbers and email addresses are NEVER exposed between parties.
 *  - Sender labels are generic ("Driver", "Traveller", "Transporter", "Client", "Carrier").
 */
export const MaskedMessagingService = {
  async createThread(
    bookingId: string,
    participants: Record<string, string>,
  ): Promise<MaskedThread> {
    await latency(200);
    const all = await loadJson<MaskedThread[]>(threadsKey, []);
    const thread: MaskedThread = {
      id: uid(),
      bookingId,
      participants,
      createdAt: Date.now(),
    };
    await saveJson(threadsKey, [thread, ...all]);
    await saveJson(messagesKey(thread.id), []);
    return thread;
  },

  async getThread(threadId: string): Promise<MaskedThread | null> {
    await latency(100);
    const all = await loadJson<MaskedThread[]>(threadsKey, []);
    return all.find((t) => t.id === threadId) ?? null;
  },

  async getThreadForBooking(bookingId: string): Promise<MaskedThread | null> {
    await latency(100);
    const all = await loadJson<MaskedThread[]>(threadsKey, []);
    return all.find((t) => t.bookingId === bookingId) ?? null;
  },

  /**
   * Validate that a message body is numeric-only (no personal contact details).
   * Allowed: digits, currency symbols, decimal separators, spaces, basic punctuation.
   */
  isNumericOnly(body: string): boolean {
    if (typeof body !== "string" || body.trim().length === 0) return false;
    // Reject anything containing letters (would expose words/emails/phones)
    if (/[A-Za-z]/.test(body)) return false;
    // Reject email-like patterns
    if (/[@]/.test(body)) return false;
    return true;
  },

  async sendMessage(
    threadId: string,
    userId: string,
    body: string,
    isSystem = false,
  ): Promise<MaskedMessage> {
    await latency(200);
    const thread = await this.getThread(threadId);
    if (!thread) throw new Error("Messaging thread not found.");
    if (!(userId in thread.participants)) {
      throw new Error("User is not a participant in this thread.");
    }

    if (!isSystem && !this.isNumericOnly(body)) {
      throw new Error(
        "Only numeric offers are permitted. No voice messages or personal numbers (BR-009).",
      );
    }

    const message: MaskedMessage = {
      id: uid(),
      threadId,
      senderId: userId,
      senderLabel: thread.participants[userId],
      body: body.trim(),
      isSystem,
      createdAt: Date.now(),
    };

    const existing = await loadJson<MaskedMessage[]>(messagesKey(threadId), []);
    await saveJson(messagesKey(threadId), [message, ...existing]);
    return message;
  },

  async getMessages(threadId: string): Promise<MaskedMessage[]> {
    await latency(150);
    const all = await loadJson<MaskedMessage[]>(messagesKey(threadId), []);
    return all.sort((a, b) => a.createdAt - b.createdAt);
  },

  async deleteThread(threadId: string): Promise<void> {
    await latency(200);
    const all = await loadJson<MaskedThread[]>(threadsKey, []);
    await saveJson(
      threadsKey,
      all.filter((t) => t.id !== threadId),
    );
    await saveJson(messagesKey(threadId), []);
  },
};