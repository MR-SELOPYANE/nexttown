import { createFileRoute } from "@tanstack/react-router";
import { LiftClubView } from "@/components/site/lift-club-view";
import { RequireRole } from "@/components/site/require-auth";

export const Route = createFileRoute("/lift-club")({
  component: LiftClubPage,
  head: () => ({
    meta: [
      { title: "Lift Club — Next Town" },
      {
        name: "description",
        content: "Recurring lift club plans, carpool cost sharing and monthly lift club passes.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function LiftClubPage() {
  return (
    <RequireRole role="traveler">
      <LiftClubView />
    </RequireRole>
  );
}
