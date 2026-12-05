import { createFileRoute } from "@tanstack/react-router";
import { TransporterConsole } from "@/components/site/transporter-console";

export const Route = createFileRoute("/airline")({
  component: () => (
    <TransporterConsole
      title="Airline and air-cargo console"
      subtitle="Publish permitted seats and air-cargo space, manage loading status and close delivery with evidence."
      defaultMode="flight"
    />
  ),
});
