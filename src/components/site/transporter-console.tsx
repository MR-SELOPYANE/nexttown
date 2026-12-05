import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, CircleAlert, FileCheck2, Plus, ShieldCheck, Truck } from "lucide-react";
import { PageShell, PageHeader } from "./page-shell";
import { RequireAuth } from "./require-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/store/auth-context";
import { LegService, type LegInput } from "@/lib/services/leg-service";
import { LoadService } from "@/lib/services/load-service";
import { TransporterOnboardingService } from "@/lib/services/transporter-onboarding-service";
import type { AvailableLeg, CargoMode, TransporterLoad, TransporterProfile } from "@/lib/domain/types";
import { zar } from "@/lib/format";
import { CreateLegForm } from "@/components/site/create-leg-form";
import { ManageLoadPanel } from "@/components/site/manage-load-panel";

const modes: CargoMode[] = ["van", "truck", "rail", "flight", "ship"];

type ConsoleProps = {
  title: string;
  subtitle: string;
  defaultMode?: CargoMode;
};

const emptyLeg = (mode: CargoMode): LegInput => ({
  mode,
  origin: "",
  destination: "",
  departureWindow: "08:00-12:00",
  arrivalWindow: "16:00-20:00",
  availableFrom: new Date().toISOString().slice(0, 10),
  availableTo: new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10),
  capacityKg: 1000,
  capacityM3: 10,
  dimensions: { lengthM: 2, widthM: 1.5, heightM: 1.5 },
  loadingConstraints: [],
  backLoad: true,
  loadTimeMinutes: 60,
  baseCharge: 1000,
  insuranceMode: "platform",
  insuranceProvider: "",
  insurancePolicy: "",
  insurancePremium: 0,
});

export function TransporterConsole(props: ConsoleProps) {
  return <RequireAuth><TransporterConsoleInner {...props} /></RequireAuth>;
}

function TransporterConsoleInner({ title, subtitle, defaultMode = "truck" }: ConsoleProps) {
  const { user } = useAuth();
  const userId = user?.id ?? "transporter-demo";
  const [profile, setProfile] = useState<TransporterProfile | null>(null);
  const [legs, setLegs] = useState<AvailableLeg[]>([]);
  const [loads, setLoads] = useState<TransporterLoad[]>([]);
  const [earnings, setEarnings] = useState({ gross: 0, fees: 0, net: 0, settled: 0 });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showLeg, setShowLeg] = useState(false);
  const [showNewLeg, setShowNewLeg] = useState(false);
  const [leg, setLeg] = useState<LegInput>(emptyLeg(defaultMode));

  async function refresh() {
    const [nextProfile, nextLegs, nextLoads, nextEarnings] = await Promise.all([
      TransporterOnboardingService.get(userId),
      LegService.mine(userId),
      LoadService.mine(userId),
      LoadService.earnings(userId),
    ]);
    setProfile(nextProfile);
    setLegs(nextLegs);
    setLoads(nextLoads);
    setEarnings(nextEarnings);
    setShowOnboarding(!nextProfile);
  }

  useEffect(() => { void refresh(); }, [userId]);

  async function submitOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const next = await TransporterOnboardingService.register(userId, {
        legalName: String(form.get("legalName") ?? ""),
        tradingName: String(form.get("tradingName") ?? ""),
        contactName: String(form.get("contactName") ?? ""),
        phone: String(form.get("phone") ?? ""),
        email: String(form.get("email") ?? ""),
        modes: [leg.mode],
        vehicles: [{
          id: "asset-1",
          assetType: String(form.get("assetType") ?? "Cargo asset"),
          registration: String(form.get("registration") ?? ""),
          capacityKg: Number(form.get("assetCapacity") ?? 1000),
          capacityM3: Number(form.get("assetVolume") ?? 10),
          dimensions: { lengthM: 2, widthM: 1.5, heightM: 1.5 },
          verified: false,
        }],
        insuranceProvider: String(form.get("insuranceProvider") ?? ""),
        insurancePolicy: String(form.get("insurancePolicy") ?? ""),
        insuranceCoverage: Number(form.get("insuranceCoverage") ?? 0),
        complianceDocuments: [{ id: "compliance-1", name: "Operating licence", kind: "operating", status: "pending" }],
      });
      setProfile(next);
      setShowOnboarding(false);
      setNotice("Transporter profile submitted for compliance review.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Onboarding could not be saved.");
    }
  }

  async function publishLeg(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await LegService.create(userId, leg);
      setLegs((current) => [created, ...current]);
      setShowLeg(false);
      setNotice(`Leg published. NEXT TOWN fee: ${zar(created.platformFee)} · net: ${zar(created.baseCharge - created.platformFee)}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Leg could not be published.");
    }
  }

  async function updateLoad(loadId: string, status: Parameters<typeof LoadService.updateStatus>[2]) {
    try {
      await LoadService.updateStatus(userId, loadId, status);
      await refresh();
      setNotice(`Load status updated to ${status.replace("_", " ")}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Load status could not be updated.");
    }
  }

  async function counterLoad(loadId: string, amount: number) {
    try {
      await LoadService.counter(userId, loadId, amount);
      await refresh();
      setNotice("Numeric counter-offer sent through the masked channel.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Counter-offer could not be sent.");
    }
  }

  async function recordPod(loadId: string, condition: "good" | "damaged" | "partial", notes: string) {
    try {
      await LoadService.recordPod(userId, loadId, condition, notes);
      await refresh();
      setNotice("Proof of delivery captured and settlement recorded.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Proof of delivery could not be recorded.");
    }
  }

  const feePreview = useMemo(() => LegService.feePreview(leg.baseCharge), [leg.baseCharge]);

  return (
    <PageShell>
      <PageHeader eyebrow="Transporter package · WF-T1 / WF-T2 / WF-T3" title={title} subtitle={subtitle} />
      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        {(error || notice) && <div className={`rounded-xl border p-4 text-sm ${error ? "border-red-400/30 text-red-300" : "border-brand/30 text-brand-light"}`}>{error || notice}</div>}
        <div className="grid gap-4 sm:grid-cols-4">
          <Metric label="Published legs" value={String(legs.length)} />
          <Metric label="Gross" value={zar(earnings.gross)} />
          <Metric label="NEXT TOWN fees" value={zar(earnings.fees)} />
          <Metric label="Net earnings" value={zar(earnings.net)} />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setShowNewLeg(true)}><Plus className="size-4" /> Create available leg</Button>
          <Button variant="outline" onClick={() => setShowOnboarding(true)}><ShieldCheck className="size-4" /> {profile ? "Edit compliance profile" : "Complete onboarding"}</Button>
        </div>
        <section className="grid gap-6 lg:grid-cols-2">
          <Panel title="Available legs" icon={<Truck className="size-5" />}>
            {legs.length === 0 ? <Empty text="Publish a leg to advertise available capacity." /> : legs.map((item) => <div key={item.id} className="border-b border-white/10 py-4 last:border-0"><div className="flex justify-between gap-3"><div><b className="capitalize">{item.mode} · {item.origin} → {item.destination}</b><p className="text-xs text-muted-foreground">{item.capacityKg.toLocaleString()} kg · {item.capacityM3} m³ · {item.backLoad ? "Back-load space" : "Dedicated capacity"}</p></div><span className="text-sm">{zar(item.baseCharge - item.platformFee)} net</span></div></div>)}
          </Panel>
          <Panel title="Cargo requests" icon={<FileCheck2 className="size-5" />}>
            {loads.length === 0 ? <Empty text="Accepted requester loads will appear here." /> : loads.map((load) => <LoadCard key={load.id} load={load} onUpdate={updateLoad} onCounter={counterLoad} onPod={recordPod} />)}
          </Panel>
        </section>
        <Panel title="WF-T3 · Manage loads" icon={<FileCheck2 className="size-5" />}>
          <ManageLoadPanel transporterId={userId} loads={loads} onChanged={() => void refresh()} />
        </Panel>
      </main>
      {showOnboarding && <Modal title="WF-T1 · Transporter onboarding" onClose={() => setShowOnboarding(false)}><form onSubmit={submitOnboarding} className="grid gap-3 sm:grid-cols-2"><Field name="legalName" label="Legal name" required /><Field name="tradingName" label="Trading name" /><Field name="contactName" label="Authorised contact" required /><Field name="phone" label="Phone" required /><Field name="email" label="Email" required /><Field name="assetType" label="Vehicle / asset type" required /><Field name="registration" label="Registration / asset ID" required /><Field name="assetCapacity" label="Capacity (kg)" required type="number" /><Field name="assetVolume" label="Capacity (m³)" required type="number" /><Field name="insuranceProvider" label="Insurance provider" required /><Field name="insurancePolicy" label="Policy number" required /><Field name="insuranceCoverage" label="Coverage value (ZAR)" required type="number" /><label className="text-sm sm:col-span-2">Compliance evidence<Input type="file" required /></label><Button className="sm:col-span-2" type="submit">Submit for review</Button></form></Modal>}
      {showNewLeg && <Modal title="WF-T2 · Create available leg" onClose={() => setShowNewLeg(false)}><CreateLegForm transporterId={userId} defaultMode={defaultMode} onPublished={() => { setShowNewLeg(false); void refresh(); setNotice("Available leg published."); }} /></Modal>}
      {showLeg && <Modal title="WF-T2 · Create available leg" onClose={() => setShowLeg(false)}><form onSubmit={publishLeg} className="space-y-3"><label className="text-sm">Mode<select className="mt-1 w-full rounded-lg border border-white/10 bg-background p-2" value={leg.mode} onChange={(event) => setLeg({ ...leg, mode: event.target.value as CargoMode })}>{modes.map((mode) => <option key={mode}>{mode}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2"><Field label="Origin" value={leg.origin} onChange={(value) => setLeg({ ...leg, origin: value })} required /><Field label="Destination" value={leg.destination} onChange={(value) => setLeg({ ...leg, destination: value })} required /><Field label="Departure window" value={leg.departureWindow} onChange={(value) => setLeg({ ...leg, departureWindow: value })} required /><Field label="Arrival window" value={leg.arrivalWindow} onChange={(value) => setLeg({ ...leg, arrivalWindow: value })} required /><Field label="Available from" type="date" value={leg.availableFrom} onChange={(value) => setLeg({ ...leg, availableFrom: value })} required /><Field label="Available to" type="date" value={leg.availableTo} onChange={(value) => setLeg({ ...leg, availableTo: value })} required /><Field label="Capacity (kg)" type="number" value={String(leg.capacityKg)} onChange={(value) => setLeg({ ...leg, capacityKg: Number(value) })} required /><Field label="Capacity (m³)" type="number" value={String(leg.capacityM3)} onChange={(value) => setLeg({ ...leg, capacityM3: Number(value) })} required /><Field label="Load time (minutes)" type="number" value={String(leg.loadTimeMinutes)} onChange={(value) => setLeg({ ...leg, loadTimeMinutes: Number(value) })} required /><Field label="Base charge (ZAR)" type="number" value={String(leg.baseCharge)} onChange={(value) => setLeg({ ...leg, baseCharge: Number(value) })} required /></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={leg.backLoad} onChange={(event) => setLeg({ ...leg, backLoad: event.target.checked })} />Advertise empty-leg / back-load space</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={leg.insuranceMode === "platform"} onChange={(event) => setLeg({ ...leg, insuranceMode: event.target.checked ? "platform" : "none" })} />Offer NEXT TOWN cargo insurance</label><div className="rounded-lg border border-brand/20 bg-brand/5 p-3 text-sm">Transporter base: <b>{zar(feePreview.baseCharge)}</b> · NEXT TOWN fee: <b>{zar(feePreview.platformFee)}</b> · You receive: <b>{zar(feePreview.net)}</b></div><Button type="submit" className="w-full">Publish leg</Button></form></Modal>}
    </PageShell>
  );
}

function LoadCard({ load, onUpdate, onCounter, onPod }: {
  load: TransporterLoad;
  onUpdate: (id: string, status: Parameters<typeof LoadService.updateStatus>[2]) => void;
  onCounter: (id: string, amount: number) => void;
  onPod: (id: string, condition: "good" | "damaged" | "partial", notes: string) => void;
}) {
  const next: Partial<Record<TransporterLoad["status"], LoadStatus>> = { offered: "accepted", accepted: "arriving", arriving: "loading", loading: "in_transit", in_transit: "delivered" };
  const [counter, setCounter] = useState("");
  const [condition, setCondition] = useState<"good" | "damaged" | "partial">("good");
  const [notes, setNotes] = useState("");
  return <div className="border-b border-white/10 py-4 last:border-0">
    <div className="flex justify-between gap-3"><div><b>{load.origin} → {load.destination}</b><p className="text-xs text-muted-foreground">{load.weightKg.toLocaleString()} kg · gross {zar(load.gross)} · fee {zar(load.platformFee)} · net {zar(load.net)}</p><p className="mt-1 text-xs capitalize text-brand-light">{load.status.replace("_", " ")}</p></div>{next[load.status] && <Button size="sm" onClick={() => onUpdate(load.id, next[load.status]!)}>{load.status === "in_transit" ? "Mark delivered" : load.status === "offered" ? "Accept" : "Update"}</Button>}</div>
    {load.status === "offered" && <div className="mt-3 flex gap-2"><Input type="number" min="1" step="1" inputMode="numeric" placeholder="Counter amount" value={counter} onChange={(event) => setCounter(event.target.value)} /><Button size="sm" variant="outline" onClick={() => onCounter(load.id, Number(counter))}>Counter</Button><Button size="sm" variant="ghost" onClick={() => onUpdate(load.id, "declined")}>Decline</Button></div>}
    {load.status === "delivered" && <div className="mt-3 space-y-2"><div className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="size-4 text-brand-light" />Proof of delivery and condition</div><div className="flex gap-2"><select className="rounded-lg border border-white/10 bg-background p-2 text-sm" value={condition} onChange={(event) => setCondition(event.target.value as typeof condition)}><option value="good">Good</option><option value="partial">Partial issue</option><option value="damaged">Damaged</option></select><Input placeholder="Condition notes" value={notes} onChange={(event) => setNotes(event.target.value)} /><Button size="sm" onClick={() => onPod(load.id, condition, notes)}>Close trip</Button></div></div>}
  </div>;
}

type FieldProps = { label: string; name?: string; value?: string; onChange?: (value: string) => void; required?: boolean; type?: string };
function Field({ label, name, value, onChange, required, type = "text" }: FieldProps) { return <label className="text-sm">{label}<Input name={name} type={type} required={required} value={value} onChange={onChange ? (event) => onChange(event.target.value) : undefined} /></label>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-white/10 bg-white/[.03] p-4"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 text-xl font-semibold">{value}</div></div>; }
function Panel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) { return <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">{icon}{title}</h2>{children}</section>; }
function Empty({ text }: { text: string }) { return <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><CircleAlert className="size-4" />{text}</div>; }
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-background p-6"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><Button variant="ghost" type="button" onClick={onClose}>Close</Button></div>{children}</div></div>; }
type LoadStatus = Parameters<typeof LoadService.updateStatus>[2];
