import { createFileRoute } from "@tanstack/react-router";
import { TransporterConsole } from "@/components/site/transporter-console";

export const Route = createFileRoute("/business")({
  component: () => (
    <TransporterConsole
      title="Business transporter console"
      subtitle="Manage fleet capacity across van, truck, rail, flight and ship workflows with transparent settlement."
      defaultMode="truck"
    />
  ),
});
