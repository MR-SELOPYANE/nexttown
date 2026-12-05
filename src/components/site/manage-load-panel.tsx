import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadService } from "@/lib/services/load-service";
import type { TransporterLoad } from "@/lib/domain/types";
import { zar } from "@/lib/format";

export function ManageLoadPanel({ transporterId, loads, onChanged }: { transporterId: string; loads: TransporterLoad[]; onChanged: () => void }) {
  return <div className="space-y-4">{loads.length === 0 ? <p className="text-sm text-muted-foreground">No cargo loads yet.</p> : loads.map((load) => <LoadItem key={load.id} transporterId={transporterId} load={load} onChanged={onChanged} />)}</div>;
}

function LoadItem({ transporterId, load, onChanged }: { transporterId: string; load: TransporterLoad; onChanged: () => void }) {
  const [counter, setCounter] = useState("");
  const [condition, setCondition] = useState<"good" | "damaged" | "partial">("good");
  const next: Partial<Record<TransporterLoad["status"], TransporterLoad["status"]>> = { offered: "accepted", accepted: "arriving", arriving: "loading", loading: "in_transit", in_transit: "delivered" };
  async function status(value: TransporterLoad["status"]) { await LoadService.updateStatus(transporterId, load.id, value); onChanged(); }
  return <article className="rounded-xl border border-white/10 p-4"><div className="flex justify-between gap-3"><div><b>{load.origin} → {load.destination}</b><p className="text-xs text-muted-foreground">{load.cargoDescription} · {load.weightKg} kg · Load window {load.loadingWindow}</p></div><span className="text-sm">{zar(load.net)} net</span></div><p className="mt-2 text-xs capitalize text-brand-light">Status: {load.status.replace("_", " ")}</p><div className="mt-3 flex flex-wrap gap-2">{load.status === "offered" && <Button size="sm" onClick={() => status("accepted")}>Accept load</Button>}{next[load.status] && <Button size="sm" variant="outline" onClick={() => status(next[load.status] as TransporterLoad["status"])}>{next[load.status] === "in_transit" ? "In transit" : `Mark ${next[load.status]}`}</Button>}{load.status === "offered" && <Button size="sm" variant="ghost" onClick={() => status("declined")}>Decline</Button>}</div>{load.status !== "closed" && <div className="mt-3 flex gap-2"><Input type="number" inputMode="numeric" placeholder="Numeric counter-offer" value={counter} onChange={(event) => setCounter(event.target.value.replace(/[^0-9.]/g, ""))} /><Button size="sm" variant="outline" onClick={async () => { await LoadService.counter(transporterId, load.id, Number(counter)); onChanged(); }}>Counter</Button></div>}{load.status === "delivered" && <div className="mt-3 space-y-2"><p className="text-xs text-muted-foreground">Capture proof of delivery and recipient confirmation.</p><select className="w-full rounded-lg border border-white/10 bg-background p-2 text-sm" value={condition} onChange={(event) => setCondition(event.target.value as typeof condition)}><option value="good">Good condition</option><option value="partial">Partial issue</option><option value="damaged">Damaged</option></select><Button className="w-full" onClick={async () => { await LoadService.recordPod(transporterId, load.id, condition, "Recipient confirmation captured."); onChanged(); }}>Close after delivery</Button></div>}</article>;
}
