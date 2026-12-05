import { createFileRoute } from "@tanstack/react-router";
import { handleClerkWebhook } from "../../lib/webhooks/clerk-sync";

export const Route = createFileRoute("/api/clerk-webhook")({
  server: {
    handlers: {
      POST: ({ request }) => handleClerkWebhook(request),
    },
  },
});
