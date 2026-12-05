import { useEffect, useState } from "react";
import { BadgeCheck, Car, Clock, LifeBuoy, MapPin, MessageSquare, Shield, Star, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, PageShell } from "@/components/site/page-shell";
import { Button } from "@/components/ui/button";
import { MarketField, MarketInput } from "@/components/site/market-ui";
import { PriceBreakdown } from "@/components/site/price-breakdown";
import { MaskedOfferInput } from "@/components/site/masked-offer-input";
import { RatingPanel } from "@/components/site/rating-panel";
import { useAuth } from "@/lib/store/auth-context";
import { zar } from "@/lib/format";
import type { LiftClubBooking, LiftClubListing } from "@/lib/domain/types";
import type { LiftClubSearchQuery, LiftClubSearchResult } from "@/lib/services/lift-club-search-service";
import { LIFT_CLUB_INSURANCE_PER_SEAT, LiftClubService } from "@/lib/services/lift-club-service";
import {
  useCancelLiftClubBooking,
  useConfirmLiftClubArrival,
  useCreateLiftClubBooking,
  useCreateLiftClubOffer,
  useLiftClubSearch,
  useRateLiftClubBooking,
  useSeedLiftClubDemoListings,
  useWallet,
} from "@/lib/hooks/queries";

type Screen = "search" | "results" | "booking" | "live" | "rate";

export function LiftClubView() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const seed = useSeedLiftClubDemoListings();
  const [screen, setScreen] = useState<Screen>("search");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [seats, setSeats] = useState(1);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<LiftClubSearchResult | null>(null);
  const [booking, setBooking] = useState<LiftClubBooking | null>(null);

  const query: LiftClubSearchQuery = {
    origin,
    destination,
    date: date || undefined,
    time: time || undefined,
    requiredSeats: seats,
  };
  const { data: results = [], isLoading } = useLiftClubSearch(query, searched);
  const { data: wallet } = useWallet(userId);
  const createBooking = useCreateLiftClubBooking(userId);
  const createOffer = useCreateLiftClubOffer(userId);
  const confirmArrival = useConfirmLiftClubArrival(userId);
  const cancelBooking = useCancelLiftClubBooking(userId);
  const rateBooking = useRateLiftClubBooking(userId);

  useEffect(() => {
    seed.mutate();
  }, []);

  function search(event: React.FormEvent) {
    event.preventDefault();
    if (!origin.trim() || !destination.trim()) {
      toast.error("Enter a departure and destination.");
      return;
    }
    setSearched(true);
    setScreen("results");
  }

  function book(listing: LiftClubListing, insurance: number) {
    createBooking.mutate(
      { listing, seats, insurance },
      {
        onSuccess: (created) => {
          setBooking(created);
          setScreen("live");
          toast.success("Lift Club booking confirmed.");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <PageShell showCompliance={false}>
      <PageHeader
        eyebrow="Lift Club"
        title="Travel together, safely."
        subtitle="Find verified Lift Club partners, compare transparent prices and share your live trip."
      />
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
        {screen === "search" && (
          <SearchScreen
            origin={origin}
            destination={destination}
            date={date}
            time={time}
            seats={seats}
            setOrigin={setOrigin}
            setDestination={setDestination}
            setDate={setDate}
            setTime={setTime}
            setSeats={setSeats}
            onSubmit={search}
          />
        )}
        {screen === "results" && (
          <ResultsScreen
            results={results}
            loading={isLoading}
            onBack={() => setScreen("search")}
            onSelect={(result) => {
              setSelected(result);
              setScreen("booking");
            }}
            userId={userId}
            seats={seats}
          />
        )}
        {screen === "booking" && selected && (
          <BookingScreen
            result={selected}
            seats={seats}
            balance={wallet?.balance ?? 0}
            isBooking={createBooking.isPending}
            onBack={() => setScreen("results")}
            onConfirm={book}
          />
        )}
        {screen === "live" && booking && (
          <LiveTripScreen
            booking={booking}
            isConfirming={confirmArrival.isPending}
            isCancelling={cancelBooking.isPending}
            onShare={() => {
              navigator.clipboard?.writeText(`${booking.origin} → ${booking.destination} · ${booking.date} ${booking.time}`);
              toast.success("Live trip link copied.");
            }}
            onConfirm={() =>
              confirmArrival.mutate(booking.id, {
                onSuccess: (completed) => {
                  setBooking(completed);
                  setScreen("rate");
                },
                onError: (error) => toast.error(error.message),
              })
            }
            onCancel={() =>
              cancelBooking.mutate(booking.id, {
                onSuccess: (cancelled) => {
                  setBooking(cancelled);
                  setScreen("search");
                  toast.success("Booking cancelled and refunded.");
                },
                onError: (error) => toast.error(error.message),
              })
            }
          />
        )}
        {screen === "rate" && booking && (
          <RateScreen
            booking={booking}
            isSubmitting={rateBooking.isPending}
            onSubmit={(review) =>
              rateBooking.mutate(
                { bookingId: booking.id, review },
                {
                  onSuccess: () => {
                    toast.success("Thanks for rating your Lift Club trip.");
                    setScreen("search");
                  },
                  onError: (error) => toast.error(error.message),
                },
              )
            }
          />
        )}
      </main>
    </PageShell>
  );
}

function SearchScreen(props: {
  origin: string;
  destination: string;
  date: string;
  time: string;
  seats: number;
  setOrigin: (value: string) => void;
  setDestination: (value: string) => void;
  setDate: (value: string) => void;
  setTime: (value: string) => void;
  setSeats: (value: number) => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={props.onSubmit} className="glass-card rounded-2xl p-6 ring-1 ring-black/20">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-brand/10 p-3 text-brand-light"><MapPin className="size-5" /></div>
        <div><h2 className="font-semibold">Find a Lift Club partner</h2><p className="text-sm text-muted-foreground">Search a route and compare available seats.</p></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <MarketField label="From"><MarketInput value={props.origin} onChange={(e) => props.setOrigin(e.target.value)} placeholder="e.g. Mamelodi" /></MarketField>
        <MarketField label="To"><MarketInput value={props.destination} onChange={(e) => props.setDestination(e.target.value)} placeholder="e.g. Sandton CBD" /></MarketField>
        <MarketField label="Date"><MarketInput type="date" value={props.date} onChange={(e) => props.setDate(e.target.value)} /></MarketField>
        <MarketField label="Date & time"><MarketInput type="time" value={props.time} onChange={(e) => props.setTime(e.target.value)} /></MarketField>
        <MarketField label="Seats"><MarketInput type="number" min="1" max="8" value={props.seats} onChange={(e) => props.setSeats(Math.max(1, Number(e.target.value) || 1))} /></MarketField>
      </div>
      <Button className="mt-6 w-full bg-brand text-white hover:bg-brand-light">Search Lift Club partners</Button>
    </form>
  );
}

function ResultsScreen({ results, loading, onBack, onSelect, userId, seats }: {
  results: LiftClubSearchResult[];
  loading: boolean;
  onBack: () => void;
  onSelect: (result: LiftClubSearchResult) => void;
  userId: string;
  seats: number;
}) {
  const offer = useCreateLiftClubOffer(userId);
  const [offerListing, setOfferListing] = useState<LiftClubListing | null>(null);
  return (
    <section className="space-y-5">
      <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">← Edit search</button>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs uppercase tracking-widest text-brand-light">WF-R2</p><h2 className="text-2xl font-semibold">Available Lift Club partners</h2></div>
        <div className="flex flex-wrap gap-2 text-xs">
          {["Departure time", "Price", "Seats", "Verified"].map((filter) => <button key={filter} className="rounded-full border border-white/10 px-3 py-1.5 text-muted-foreground">{filter}</button>)}
        </div>
      </div>
      {loading && <p className="text-sm text-muted-foreground">Finding matching partners…</p>}
      {!loading && results.length === 0 && <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-muted-foreground">No partners found. Try another route or date.</div>}
      <div className="grid gap-4">
        {results.map((result) => (
          <article key={result.listing.id} className="glass-card rounded-2xl p-5 ring-1 ring-black/20">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-semibold">{result.verified && <BadgeCheck className="size-4 text-green-400" />} Verified Lift Club partner <span className="text-xs text-muted-foreground">★ {result.listing.driverRating.toFixed(1)}</span></div>
                <p className="mt-2 text-sm"><Clock className="mr-1 inline size-4 text-brand-light" /> Departing {result.departureTime}</p>
                <p className="text-sm text-muted-foreground">{result.listing.origin} → {result.listing.destination} · {result.vehicleType}</p>
                <p className="mt-2 text-xs text-muted-foreground">{result.listing.seatsAvailable} seats available</p>
              </div>
              <div className="min-w-48">
                <PriceBreakdown base={result.pricePerSeat * seats} fee={result.travellerFee * seats} />
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1 bg-brand text-white hover:bg-brand-light" onClick={() => onSelect(result)}>View & book</Button>
                  <Button variant="outline" onClick={() => setOfferListing(result.listing)}><MessageSquare className="size-4" /> Offer</Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
      {offerListing && <OfferModal listing={offerListing} seats={seats} submitting={offer.isPending} onClose={() => setOfferListing(null)} onSend={(price) => offer.mutate({ listing: offerListing, seats, offeredPrice: price }, { onSuccess: () => { toast.success("Numeric offer sent."); setOfferListing(null); }, onError: (error) => toast.error(error.message) })} />}
    </section>
  );
}

function BookingScreen({ result, seats, balance, isBooking, onBack, onConfirm }: {
  result: LiftClubSearchResult;
  seats: number;
  balance: number;
  isBooking: boolean;
  onBack: () => void;
  onConfirm: (listing: LiftClubListing, insurance: number) => void;
}) {
  const [insurance, setInsurance] = useState(0);
  const [terms, setTerms] = useState(false);
  const total = result.totalForTraveller * seats + insurance;
  return (
    <section className="space-y-5">
      <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">← Back to results</button>
      <div><p className="text-xs uppercase tracking-widest text-brand-light">WF-R3</p><h2 className="text-2xl font-semibold">Review and confirm booking</h2></div>
      <div className="glass-card rounded-2xl p-5 ring-1 ring-black/20">
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <Detail label="Route" value={`${result.listing.origin} → ${result.listing.destination}`} />
          <Detail label="Date & time" value={`${result.listing.date} · ${result.departureTime}`} />
          <Detail label="Driver" value={`Verified partner · ★ ${result.listing.driverRating.toFixed(1)}`} />
          <Detail label="Vehicle / seats" value={`${result.vehicleType} · ${seats} seat${seats > 1 ? "s" : ""}`} />
        </div>
      </div>
      <div className="glass-card rounded-2xl p-5 ring-1 ring-black/20">
        <PriceBreakdown base={result.pricePerSeat * seats} fee={result.travellerFee * seats} insurance={insurance} />
        <label className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm">
          <span className="flex items-center gap-2"><Shield className="size-4 text-brand-light" /> Add trip insurance ({zar(LIFT_CLUB_INSURANCE_PER_SEAT)} per seat)</span>
          <input type="checkbox" checked={insurance > 0} onChange={(e) => setInsurance(e.target.checked ? LIFT_CLUB_INSURANCE_PER_SEAT * seats : 0)} className="accent-brand" />
        </label>
        <label className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 accent-brand" /> I accept the Lift Club terms, cancellation policy and safety rules.</label>
        <Button className="mt-5 w-full bg-brand text-white hover:bg-brand-light" disabled={!terms || isBooking || balance < total} onClick={() => onConfirm(result.listing, insurance)}>
          {isBooking ? "Confirming…" : balance < total ? `Top up wallet (need ${zar(total - balance)} more)` : "Confirm & pay"}
        </Button>
      </div>
    </section>
  );
}

function LiveTripScreen({ booking, isConfirming, isCancelling, onShare, onConfirm, onCancel }: {
  booking: LiftClubBooking;
  isConfirming: boolean;
  isCancelling: boolean;
  onShare: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const status = booking.status === "requested" ? "Driver approaching" : booking.status === "in_transit" ? "In progress" : "Arrival";
  return (
    <section className="space-y-5">
      <div><p className="text-xs uppercase tracking-widest text-brand-light">WF-R4 · Live trip</p><h2 className="text-2xl font-semibold">{status}</h2><p className="text-sm text-muted-foreground">{booking.origin} → {booking.destination}</p></div>
      <div className="glass-card rounded-2xl p-6 ring-1 ring-black/20">
        <div className="mb-6 grid grid-cols-3 gap-2 text-center text-xs">
          {["Driver approaching", "In progress", "Arrival"].map((item, index) => <div key={item} className={`rounded-xl p-3 ${index <= (booking.status === "requested" ? 0 : booking.status === "in_transit" ? 1 : 2) ? "bg-brand/15 text-brand-light" : "bg-white/[.04] text-muted-foreground"}`}><Car className="mx-auto mb-1 size-4" />{item}</div>)}
        </div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={onShare}><MapPin className="size-4" /> Share live trip</Button><Button variant="outline" asChild><a href="/safety"><LifeBuoy className="size-4" /> Emergency</a></Button><Button variant="outline" asChild><a href="/support"><LifeBuoy className="size-4" /> Support</a></Button></div>
        <div className="mt-6 flex gap-2"><Button className="flex-1 bg-brand text-white hover:bg-brand-light" disabled={isConfirming} onClick={onConfirm}>{isConfirming ? "Confirming…" : "Confirm arrival"}</Button><Button variant="ghost" disabled={isCancelling} onClick={onCancel}>Cancel</Button></div>
      </div>
    </section>
  );
}

function RateScreen({ booking, isSubmitting, onSubmit }: { booking: LiftClubBooking; isSubmitting: boolean; onSubmit: (review: { safety: number; punctuality: number; cleanliness: number; communication: number; comment?: string }) => void }) {
  return <section className="mx-auto w-full max-w-xl space-y-5"><div><p className="text-xs uppercase tracking-widest text-brand-light">Trip complete</p><h2 className="text-2xl font-semibold">Rate your Lift Club trip</h2></div><RatingPanel onSubmit={onSubmit} busy={isSubmitting} /></section>;
}

function OfferModal({ listing, seats, submitting, onClose, onSend }: { listing: LiftClubListing; seats: number; submitting: boolean; onClose: () => void; onSend: (price: number) => void }) {
  const [value, setValue] = useState("");
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-md rounded-2xl bg-background p-6 ring-1 ring-white/15"><div className="flex justify-between"><div><h2 className="font-semibold">Make offer</h2><p className="text-sm text-muted-foreground">{listing.origin} → {listing.destination} · {seats} seat{seats > 1 ? "s" : ""}</p></div><button onClick={onClose} aria-label="Close">×</button></div><p className="mt-5 text-sm text-muted-foreground">Numeric offers only. No voice or personal numbers.</p><MaskedOfferInput label="Offer amount (ZAR)" placeholder="e.g. 85" value={value} onChange={setValue} onSubmit={(raw) => onSend(Number(raw.replace(/[^0-9.]/g, "")))} isSubmitting={submitting} /></div></div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value}</p></div>;
}
