import { createFileRoute } from "@tanstack/react-router";
import { TransporterConsole } from "@/components/site/transporter-console";

export const Route = createFileRoute("/truck")({
  component: () => (
    <TransporterConsole
      title="Trucker console"
      subtitle="Publish return-load capacity, accept cargo, update the haul and settle delivery."
      defaultMode="truck"
    />
  ),
});
