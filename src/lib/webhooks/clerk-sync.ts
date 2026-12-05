import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { clerkRoleToDomainRole } from "../domain/role-mapping";

type ClerkUserWebhook = {
  type: "user.created" | "user.updated";
  data: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    image_url: string | null;
    email_addresses: Array<{ email_address: string }>;
    phone_numbers: Array<{ phone_number: string }>;
    public_metadata: Record<string, unknown>;
    unsafe_metadata?: Record<string, unknown>;
    created_at: number;
    updated_at: number;
  };
};

function getServerEnv(name: string): string {
  return process.env[name] ?? "";
}

function verifySignature(body: string, headers: Headers): boolean {
  const secret = getServerEnv("CLERK_WEBHOOK_SIGNING_SECRET");
  const webhookId = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatureHeader = headers.get("svix-signature");
  if (!secret || !webhookId || !timestamp || !signatureHeader) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) {
    return false;
  }

  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const signedContent = `${webhookId}.${timestamp}.${body}`;
  const expected = createHmac("sha256", secretBytes).update(signedContent).digest("base64");

  return signatureHeader.split(" ").some((signature) => {
    const [version, value] = signature.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value);
    const expectedBytes = Buffer.from(expected);
    return actual.length === expectedBytes.length && timingSafeEqual(actual, expectedBytes);
  });
}

function getAdminClient() {
  const url = getServerEnv("VITE_SUPABASE_URL");
  const serviceRoleKey = getServerEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server credentials are not configured.");
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function handleClerkWebhook(request: Request): Promise<Response> {
  const body = await request.text();
  if (!verifySignature(body, request.headers)) {
    return Response.json({ error: "Invalid webhook signature." }, { status:  svixStatus() });
  }

  let event: ClerkUserWebhook;
  try {
    event = JSON.parse(body) as ClerkUserWebhook;
  } catch {
    return Response.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  if (event.type !== "user.created" && event.type !== "user.updated") {
    return Response.json({ received: true, ignored: true });
  }

  const user = event.data;
  const metadata = { ...(user.unsafe_metadata ?? {}), ...(user.public_metadata ?? {}) };
  const email = user.email_addresses[0]?.email_address;
  if (!email) {
    return Response.json({ error: "Clerk user has no email address." }, { status: 422 });
  }

  const { error } = await getAdminClient().from("clerk_users").upsert(
    {
      clerk_user_id: user.id,
      email,
      phone: user.phone_numbers[0]?.phone_number ?? null,
      first_name: user.first_name,
      last_name: user.last_name,
      display_name: [user.first_name, user.last_name].filter(Boolean).join(" ") || email,
      avatar_url: user.image_url,
      role: clerkRoleToDomainRole(typeof metadata.role === "string" ? metadata.role : undefined),
      metadata,
      clerk_created_at: new Date(user.created_at).toISOString(),
      clerk_updated_at: new Date(user.updated_at).toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "clerk_user_id" },
  );

  if (error) {
    console.error("Clerk user sync failed:", error.message);
    return Response.json({ error: "Could not sync Clerk user." }, { status: 500 });
  }

  return Response.json({ received: true });
}

function svixStatus(): number {
  return 401;
}
