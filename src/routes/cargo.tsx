import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Check, ChevronRight, CircleAlert, Package, ShieldCheck, Truck } from "lucide-react";
import { PageHeader, PageShell } from "@/components/site/page-shell";
import { RequireAuth } from "@/components/site/require-auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/store/auth-context";
import { CargoRequestService } from "@/lib/services/cargo-request-service";
import type { CargoMode, CargoOffer, CargoRequest, CargoType } from "@/lib/domain/types";
import { zar } from "@/lib/format";
import { PriceBreakdown } from "@/components/site/price-breakdown";

export const Route = createFileRoute("/cargo")({
  component: CargoPage,
  head: () => ({ meta: [{ title: "Cargo requester — Next Town" }] }),
});

const modes: CargoMode[] = ["van", "truck", "rail", "flight", "ship"];
const cargoTypes: CargoType[] = ["general", "perishable", "fragile", "container", "documents", "overweight"];

function CargoPage() {
  return <RequireAuth><CargoInner /></RequireAuth>;
}

function CargoInner() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [request, setRequest] = useState<CargoRequest | null>(null);
  const [offers, setOffers] = useState<CargoOffer[]>([]);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [counter, setCounter] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    cargoType: "general" as CargoType, cargoDescription: "", weightKg: "10", lengthM: "0.5", widthM: "0.5", heightM: "0.5",
    collectionAddress: "", collectionContact: "", deliveryAddress: "", deliveryContact: "",
    loadDate: new Date().toISOString().slice(0, 10), loadWindow: "08:00–12:00", handling: "none" as const,
    restrictions: "", timingNotes: "", modes: modes.reduce((acc, mode) => ({ ...acc, [mode]: true }), {} as Record<CargoMode, boolean>),
    insuranceRequired: false, insuranceValue: "0", photoUrls: [] as string[],
  });
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function createRequest(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      const created = await CargoRequestService.create(userId, {
        ...form,
        weightKg: Number(form.weightKg), lengthM: Number(form.lengthM), widthM: Number(form.widthM), heightM: Number(form.heightM),
        insuranceValue: Number(form.insuranceValue), restrictions: form.restrictions.split(",").map((item) => item.trim()).filter(Boolean),
        modePreferences: modes.filter((mode) => form.modes[mode]),
      });
      setRequest(created);
      setOffers(await CargoRequestService.search(created.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create cargo request.");
    }
  }

  async function book(offer: CargoOffer) {
    try {
      const booking = await CargoRequestService.book(userId, offer.requestId, offer.id, false);
      setBookingId(booking.id);
      setMessage(`Booked ${booking.ref}. Your itemised receipt total is ${zar(booking.total)}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not book this offer.");
    }
  }

  async function sendCounter(offer: CargoOffer) {
    try {
      await CargoRequestService.counterOffer(userId, offer.id, Number(counter[offer.id]));
      setMessage("Numeric counter-offer sent through the masked channel.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send counter-offer.");
    }
  }

  if (bookingId) return <CargoTracking bookingId={bookingId} userId={userId} message={message} />;

  return (
    <PageShell>
      <PageHeader eyebrow="Cargo requester · WF-C1 / WF-C2" title="Move cargo through available capacity." subtitle="Describe your load once. NEXT TOWN matches it across van, truck, rail, flight and ship capacity, including empty legs and back-load space." />
      <main className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[1.1fr_.9fr]">
        <form onSubmit={createRequest} className="space-y-6 rounded-2xl border border-white/10 bg-white/[.03] p-6">
          <div className="flex items-center gap-3"><Package className="size-5 text-brand-light" /><h2 className="text-xl font-semibold">1. Create cargo request</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Cargo type<select className="mt-2 w-full rounded-lg border border-white/10 bg-background p-2" value={form.cargoType} onChange={(e) => update("cargoType", e.target.value)}>{cargoTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
            <label className="text-sm">Description<Input value={form.cargoDescription} onChange={(e) => update("cargoDescription", e.target.value)} required /></label>
            <label className="text-sm">Weight (kg)<Input type="number" min="0.1" step="0.1" value={form.weightKg} onChange={(e) => update("weightKg", e.target.value)} required /></label>
            <label className="text-sm">Load date<Input type="date" value={form.loadDate} onChange={(e) => update("loadDate", e.target.value)} required /></label>
            {(["lengthM", "widthM", "heightM"] as const).map((dimension) => <label key={dimension} className="text-sm">{dimension.replace("M", " (m)")}<Input type="number" min="0.01" step="0.01" value={form[dimension]} onChange={(e) => update(dimension, e.target.value)} required /></label>)}
            <label className="text-sm">Load window<Input value={form.loadWindow} onChange={(e) => update("loadWindow", e.target.value)} required /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Collection address<Input value={form.collectionAddress} onChange={(e) => update("collectionAddress", e.target.value)} required /></label>
            <label className="text-sm">Authorised collection contact<Input value={form.collectionContact} onChange={(e) => update("collectionContact", e.target.value)} required /></label>
            <label className="text-sm">Delivery address<Input value={form.deliveryAddress} onChange={(e) => update("deliveryAddress", e.target.value)} required /></label>
            <label className="text-sm">Authorised delivery contact<Input value={form.deliveryContact} onChange={(e) => update("deliveryContact", e.target.value)} required /></label>
          </div>
          <label className="text-sm block">Handling / restrictions<Input value={form.restrictions} onChange={(e) => update("restrictions", e.target.value)} placeholder="forklift, keep upright (comma separated)" /></label>
          <label className="text-sm block">Timing notes<Input value={form.timingNotes} onChange={(e) => update("timingNotes", e.target.value)} /></label>
          <div><div className="mb-2 text-sm font-medium">Preferred modes</div><div className="flex flex-wrap gap-3">{modes.map((mode) => <label key={mode} className="flex items-center gap-2 text-sm capitalize"><Checkbox checked={form.modes[mode]} onCheckedChange={(checked) => setForm((current) => ({ ...current, modes: { ...current.modes, [mode]: checked === true } }))} />{mode}</label>)}</div></div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.insuranceRequired} onCheckedChange={(checked) => setForm((current) => ({ ...current, insuranceRequired: checked === true }))} /><ShieldCheck className="size-4" />Require cargo insurance</label>
          <label className="text-sm block">Cargo photo (optional)<Input type="file" accept="image/*" onChange={(e) => setForm((current) => ({ ...current, photoUrls: e.target.files?.[0] ? [e.target.files[0].name] : [] }))} /></label>
          <Button type="submit" className="w-full">Find matched capacity <ChevronRight className="size-4" /></Button>
          {message && <p className="text-sm text-brand-light">{message}</p>}
        </form>

        <section className="space-y-4">
          <div className="flex items-center gap-3"><Truck className="size-5 text-brand-light" /><h2 className="text-xl font-semibold">2. Compare offers · WF-C2</h2></div>
          {!request && <div className="rounded-2xl border border-dashed border-white/15 p-8 text-sm text-muted-foreground">Your matched van, truck, rail, flight and ship offers will appear here.</div>}
          {request && offers.map((offer) => <OfferCard key={offer.id} offer={offer} counter={counter[offer.id] ?? ""} onCounter={(value) => setCounter((current) => ({ ...current, [offer.id]: value }))} onSendCounter={() => sendCounter(offer)} onBook={() => book(offer)} />)}
          {request && offers.length === 0 && <div className="rounded-2xl border border-white/10 p-8 text-sm">No capacity matches these requirements. Try another mode or load window.</div>}
        </section>
      </main>
    </PageShell>
  );
}

function OfferCard({ offer, counter, onCounter, onSendCounter, onBook }: { offer: CargoOffer; counter: string; onCounter: (value: string) => void; onSendCounter: () => void; onBook: () => void }) {
  return <article className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
    <div className="flex items-start justify-between gap-4"><div><div className="text-xs uppercase tracking-widest text-brand-light">{offer.mode} · {offer.legKind.replace("_", " ")}</div><h3 className="mt-1 font-semibold">{offer.transporterLabel}</h3><p className="mt-1 text-xs text-muted-foreground">{offer.notes}</p></div><div className="text-right text-xl font-semibold">{zar(offer.total)}</div></div>
    <div className="my-4 border-y border-white/10 py-3"><PriceBreakdown base={offer.basePrice} fee={offer.platformFee} insurance={offer.insurancePrice} /></div>
    <p className="mb-3 text-xs text-muted-foreground">{offer.capacityKg.toLocaleString()} kg · {offer.capacityM3} m³ · ETA {offer.etaHours}h</p>
    <div className="flex gap-2"><Input type="number" min="1" step="1" inputMode="numeric" placeholder="Numeric counter" value={counter} onChange={(e) => onCounter(e.target.value)} /><Button type="button" variant="outline" onClick={onSendCounter}>Send</Button><Button type="button" onClick={onBook}>Book</Button></div>
  </article>;
}

function CargoTracking({ bookingId, userId, message }: { bookingId: string; userId: string; message: string }) {
  const [stage, setStage] = useState("confirmed");
  const [condition, setCondition] = useState<"good" | "damaged" | "partial">("good");
  const [note, setNote] = useState("");
  async function advance() { const booking = await CargoRequestService.advance(userId, bookingId); setStage(booking.status); }
  async function confirm() { await CargoRequestService.confirmReceipt(userId, bookingId, condition, note); setMessage("Receipt confirmed and proof of condition recorded."); }
  const [localMessage, setMessage] = useState(message);
  return <PageShell><PageHeader eyebrow="Cargo tracking · WF-C3" title="Track your cargo movement." subtitle="Collection, depot loading, transit, ETA, exceptions and proof of delivery stay visible in one place." /><main className="mx-auto max-w-3xl space-y-6 px-6 py-10"><div className="rounded-2xl border border-white/10 p-6"><div className="mb-5 flex items-center gap-2 font-semibold"><Check className="size-5 text-brand-light" />Current status: {stage.replace("_", " ")}</div><div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">{["confirmed", "at_depot", "loaded", "in_transit", "arrived", "delivered"].map((item) => <div key={item} className={`rounded-lg p-3 capitalize ${item === stage ? "bg-brand/20 text-brand-light" : "bg-white/[.04] text-muted-foreground"}`}>{item.replace("_", " ")}</div>)}</div>{stage !== "delivered" && <Button className="mt-6" onClick={advance}>Advance tracking status</Button>}</div>{stage === "delivered" && <div className="rounded-2xl border border-white/10 p-6"><h2 className="mb-4 text-xl font-semibold">Proof of delivery</h2><div className="mb-4 flex items-center gap-2 text-sm"><CircleAlert className="size-4" />Accept the cargo or report a condition issue.</div><div className="flex gap-2">{(["good", "partial", "damaged"] as const).map((item) => <Button key={item} variant={condition === item ? "default" : "outline"} onClick={() => setCondition(item)}>{item === "good" ? "Accept" : `Report ${item}`}</Button>)}</div><Input className="mt-4" placeholder="Condition notes" value={note} onChange={(e) => setNote(e.target.value)} /><Button className="mt-4" onClick={confirm}>Confirm receipt</Button></div>}{localMessage && <p className="text-sm text-brand-light">{localMessage}</p>}</main></PageShell>;
}
