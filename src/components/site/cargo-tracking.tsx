import { useState } from "react";
import { CheckCircle2, CircleAlert, FileCheck2, LifeBuoy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CargoRequestService } from "@/lib/services/cargo-request-service";
import type { CargoBooking } from "@/lib/domain/types";

const stages: Array<CargoBooking["status"]> = ["at_depot", "loaded", "in_transit", "delivered"];

export function CargoTracking({ booking, requesterId, onVerified }: { booking: CargoBooking; requesterId: string; onVerified: () => void }) {
  const [current, setCurrent] = useState(booking.status);
  const [condition, setCondition] = useState<"good" | "damaged" | "partial">("good");
  const [note, setNote] = useState("");
  const index = stages.indexOf(current);
  async function advance() {
    const next = await CargoRequestService.advance(requesterId, booking.id);
    setCurrent(next.status);
  }
  async function verify() {
    await CargoRequestService.confirmReceipt(requesterId, booking.id, condition, note);
    onVerified();
  }
  return <section className="space-y-5"><div><p className="text-xs uppercase tracking-widest text-brand-light">WF-C3</p><h2 className="text-2xl font-semibold">Track your cargo</h2><p className="text-sm text-muted-foreground">ETA: {booking.mode === "ship" ? "48 hours" : "Today · 18:00"} · Exception: none</p></div><div className="rounded-2xl border border-white/10 p-6"><div className="grid gap-3 sm:grid-cols-4">{stages.map((stage, stageIndex) => <div key={stage} className={`rounded-xl p-4 text-sm capitalize ${stageIndex <= index ? "bg-brand/15 text-brand-light" : "bg-white/[.04] text-muted-foreground"}`}><CheckCircle2 className="mb-2 size-4" />{stage.replace("_", " ")}</div>)}</div>{index < stages.length - 1 && <Button className="mt-5" onClick={advance}>Advance tracking</Button>}</div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => navigator.clipboard?.writeText(booking.ref)}><Share2 className="size-4" /> Share load</Button><Button variant="outline" asChild><a href="/support"><LifeBuoy className="size-4" /> Support</a></Button><Button variant="outline" asChild><a href="/insurance"><FileCheck2 className="size-4" /> Insurance claim</a></Button></div>{current === "delivered" && <div className="rounded-2xl border border-white/10 p-6"><h3 className="mb-3 font-semibold">Proof of delivery</h3><p className="mb-4 text-sm text-muted-foreground"><CircleAlert className="mr-1 inline size-4" />View recipient confirmation and verify cargo condition.</p><Button variant="outline" className="mb-4">View proof</Button><div className="flex gap-2"><Button variant={condition === "good" ? "default" : "outline"} onClick={() => setCondition("good")}>Accept</Button><Button variant={condition !== "good" ? "default" : "outline"} onClick={() => setCondition("damaged")}>Report issue</Button></div><textarea className="mt-4 min-h-20 w-full rounded-lg border border-white/10 bg-background p-3 text-sm" placeholder="Condition notes" value={note} onChange={(event) => setNote(event.target.value)} /><Button className="mt-4 w-full bg-brand text-white hover:bg-brand-light" onClick={verify}>Receive & verify</Button></div>}</section>;
}
