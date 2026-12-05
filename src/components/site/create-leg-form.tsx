import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LegMockService } from "@/lib/services/leg-mock-service";
import { LegService, type LegInput } from "@/lib/services/leg-service";
import type { CargoMode } from "@/lib/domain/types";
import { zar } from "@/lib/format";

const modes: CargoMode[] = ["van", "truck", "rail", "flight", "ship"];
const initial = (mode: CargoMode): LegInput => ({
  mode, origin: "", destination: "", departureWindow: "08:00–12:00", arrivalWindow: "16:00–20:00",
  availableFrom: new Date().toISOString().slice(0, 10), availableTo: new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10),
  capacityKg: 1000, capacityM3: 10, dimensions: { lengthM: 2, widthM: 1.5, heightM: 1.5 },
  loadingConstraints: [], backLoad: true, loadTimeMinutes: 60, baseCharge: 1000,
  insuranceMode: "platform", insuranceProvider: "", insurancePolicy: "", insurancePremium: 0,
});

export function CreateLegForm({ transporterId, defaultMode = "truck", onPublished }: { transporterId: string; defaultMode?: CargoMode; onPublished: () => void }) {
  const [leg, setLeg] = useState<LegInput>(initial(defaultMode));
  const [error, setError] = useState("");
  const preview = useMemo(() => LegService.feePreview(leg.baseCharge), [leg.baseCharge]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await LegMockService.create(transporterId, leg);
      onPublished();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Leg could not be published.");
    }
  }
  const field = (key: "origin" | "destination" | "departureWindow" | "arrivalWindow" | "availableFrom" | "availableTo") => <label className="text-sm capitalize">{key.replace(/([A-Z])/g, " $1")}<Input className="mt-1" type={key.includes("From") || key.includes("To") ? "date" : "text"} value={leg[key]} required onChange={(event) => setLeg({ ...leg, [key]: event.target.value })} /></label>;
  return <form onSubmit={submit} className="space-y-4"><label className="text-sm">Mode<select className="mt-1 w-full rounded-lg border border-white/10 bg-background p-2 capitalize" value={leg.mode} onChange={(event) => setLeg({ ...leg, mode: event.target.value as CargoMode })}>{modes.map((mode) => <option key={mode}>{mode}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2">{field("origin")}{field("destination")}{field("departureWindow")}{field("arrivalWindow")}{field("availableFrom")}{field("availableTo")}<NumberField label="Space (m³)" value={leg.capacityM3} onChange={(value) => setLeg({ ...leg, capacityM3: value })} /><NumberField label="Weight (kg)" value={leg.capacityKg} onChange={(value) => setLeg({ ...leg, capacityKg: value })} /><NumberField label="Load time (minutes)" value={leg.loadTimeMinutes} onChange={(value) => setLeg({ ...leg, loadTimeMinutes: value })} /><NumberField label="Base charge (R)" value={leg.baseCharge} onChange={(value) => setLeg({ ...leg, baseCharge: value })} /></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={leg.backLoad} onChange={(event) => setLeg({ ...leg, backLoad: event.target.checked })} className="accent-brand" />Back-load or empty leg space</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={leg.insuranceMode === "platform"} onChange={(event) => setLeg({ ...leg, insuranceMode: event.target.checked ? "platform" : "none" })} className="accent-brand" />Add / declare cargo insurance</label><div className="rounded-xl border border-brand/20 bg-brand/5 p-4 text-sm">NEXT TOWN fee (auto-calculated): <b>{zar(preview.platformFee)}</b><br />Net preview: <b>{zar(preview.net)}</b></div>{error && <p className="text-sm text-red-300">{error}</p>}<Button className="w-full bg-brand text-white hover:bg-brand-light">Publish leg</Button></form>;
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="text-sm">{label}<Input className="mt-1" type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}
