import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, PageShell } from "@/components/site/page-shell";
import { RequireAuth } from "@/components/site/require-auth";
import { CargoRequestWizard } from "@/components/site/cargo-request-wizard";
import { CargoOffers } from "@/components/site/cargo-offers";
import { CargoTracking } from "@/components/site/cargo-tracking";
import { PriceBreakdown } from "@/components/site/price-breakdown";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/store/auth-context";
import { CargoRequestService } from "@/lib/services/cargo-request-service";
import type { CargoBooking, CargoOffer, CargoRequest } from "@/lib/domain/types";

export const Route = createFileRoute("/cargo-request")({
  component: () => <RequireAuth><CargoRequestPage /></RequireAuth>,
  head: () => ({ meta: [{ title: "Cargo request — Next Town" }] }),
});

function CargoRequestPage() {
  const { user } = useAuth();
  const requesterId = user?.id ?? "";
  const [step, setStep] = useState<"request" | "offers" | "confirm" | "tracking" | "rate">("request");
  const [request, setRequest] = useState<CargoRequest | null>(null);
  const [offers, setOffers] = useState<CargoOffer[]>([]);
  const [selected, setSelected] = useState<CargoOffer | null>(null);
  const [booking, setBooking] = useState<CargoBooking | null>(null);
  const [message, setMessage] = useState("");

  async function created(next: CargoRequest) {
    setRequest(next);
    setOffers(await CargoRequestService.search(next.id));
    setStep("offers");
  }
  async function sendCounter(offer: CargoOffer, amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a positive numeric counter-offer.");
      return;
    }
    await CargoRequestService.counterOffer(requesterId, offer.id, amount);
    setMessage("Numeric counter-offer sent through the masked channel.");
  }
  async function confirm() {
    if (!request || !selected) return;
    const next = await CargoRequestService.book(requesterId, request.id, selected.id, true);
    setBooking(next);
    setStep("tracking");
  }

  return <PageShell><PageHeader eyebrow="Cargo requester · CAR-001–CAR-014" title="Move cargo through available capacity." subtitle="Create, compare, book, track and verify a cargo movement across van, truck, rail, flight and ship." /><main className="mx-auto max-w-6xl px-6 py-10">
    {step === "request" && <CargoRequestWizard requesterId={requesterId} onCreated={created} />}
    {step === "offers" && request && <CargoOffers request={request} offers={offers} onSelect={(offer) => { setSelected(offer); setStep("confirm"); }} onCounter={sendCounter} />}
    {step === "confirm" && request && selected && <ConfirmStep request={request} offer={selected} onBack={() => setStep("offers")} onConfirm={confirm} />}
    {step === "tracking" && booking && <CargoTracking booking={booking} requesterId={requesterId} onVerified={() => setStep("rate")} />}
    {step === "rate" && booking && <RateCargo onDone={() => { setMessage("Cargo received and verified."); setStep("request"); }} />}
    {message && <p className="mt-5 rounded-xl border border-brand/20 bg-brand/5 p-4 text-sm text-brand-light">{message}</p>}
  </main></PageShell>;
}

function ConfirmStep({ request, offer, onBack, onConfirm }: { request: CargoRequest; offer: CargoOffer; onBack: () => void; onConfirm: () => void }) {
  const [terms, setTerms] = useState(false);
  return <section className="mx-auto max-w-2xl space-y-5"><button onClick={onBack} className="text-sm text-muted-foreground">← Back to offers</button><div><p className="text-xs uppercase tracking-widest text-brand-light">Booking confirmation</p><h2 className="text-2xl font-semibold">Confirm your cargo movement</h2></div><div className="rounded-2xl border border-white/10 p-6"><div className="grid gap-4 text-sm sm:grid-cols-2"><div><p className="text-xs text-muted-foreground">Cargo</p><p>{request.cargoDescription} · {request.weightKg} kg</p></div><div><p className="text-xs text-muted-foreground">Mode / transporter</p><p className="capitalize">{offer.mode} · {offer.transporterLabel}</p></div><div><p className="text-xs text-muted-foreground">Collection depot</p><p>{request.collectionAddress}</p></div><div><p className="text-xs text-muted-foreground">Delivery depot</p><p>{request.deliveryAddress}</p></div></div><div className="my-6 border-y border-white/10 py-5"><PriceBreakdown base={offer.basePrice} fee={offer.platformFee} insurance={offer.insurancePrice} /></div><label className="flex gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} className="mt-1 accent-brand" />I accept the displayed cargo terms, cancellation conditions and insurance terms.</label><Button className="mt-5 w-full bg-brand text-white hover:bg-brand-light" disabled={!terms} onClick={onConfirm}>Confirm & pay</Button></div></section>;
}

function RateCargo({ onDone }: { onDone: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  return <section className="mx-auto max-w-xl rounded-2xl border border-white/10 p-6"><h2 className="text-2xl font-semibold">Rate the cargo service</h2><p className="mt-2 text-sm text-muted-foreground">Your cargo was received and verified. How was the service?</p><div className="my-5 flex gap-2">{[1, 2, 3, 4, 5].map((value) => <button key={value} onClick={() => setRating(value)} aria-label={`${value} stars`} className={value <= rating ? "text-yellow-400" : "text-muted-foreground"}>★</button>)}</div><textarea className="min-h-24 w-full rounded-lg border border-white/10 bg-background p-3 text-sm" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Comment (optional)" /><Button className="mt-4 w-full" onClick={onDone}>Submit rating</Button></section>;
}
