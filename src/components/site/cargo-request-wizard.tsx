import { useState, type FormEvent } from "react";
import { Package, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CargoRequestService, type CargoRequestInput } from "@/lib/services/cargo-request-service";
import type { CargoMode, CargoRequest, CargoType } from "@/lib/domain/types";

const modes: CargoMode[] = ["van", "truck", "rail", "flight", "ship"];
const cargoTypes: Array<{ label: string; value: CargoType }> = [
  { label: "General", value: "general" },
  { label: "Pallet", value: "container" },
  { label: "Box", value: "general" },
  { label: "Machinery", value: "overweight" },
  { label: "Perishables", value: "perishable" },
  { label: "Other", value: "general" },
];

export function CargoRequestWizard({ requesterId, onCreated }: { requesterId: string; onCreated: (request: CargoRequest) => void }) {
  const [form, setForm] = useState({
    collectionAddress: "", deliveryAddress: "", cargoType: "general" as CargoType,
    cargoDescription: "", weightKg: "10", dimensions: "", lengthM: "1", widthM: "1", heightM: "1",
    loadDate: new Date().toISOString().slice(0, 10), loadWindow: "08:00–12:00", timingNotes: "",
    handling: "none" as CargoRequestInput["handling"], restrictions: "", insuranceRequired: false,
    insuranceValue: "0", photoUrls: [] as string[], modes: modes as CargoMode[],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const request = await CargoRequestService.create(requesterId, {
        collectionAddress: form.collectionAddress,
        collectionContact: "Authorised contact to be confirmed",
        deliveryAddress: form.deliveryAddress,
        deliveryContact: "Authorised contact to be confirmed",
        cargoType: form.cargoType,
        cargoDescription: form.cargoDescription || form.dimensions,
        weightKg: Number(form.weightKg),
        lengthM: Number(form.lengthM),
        widthM: Number(form.widthM),
        heightM: Number(form.heightM),
        handling: form.handling,
        restrictions: form.restrictions.split(",").map((value) => value.trim()).filter(Boolean),
        loadDate: form.loadDate,
        loadWindow: form.loadWindow,
        timingNotes: form.timingNotes,
        modePreferences: form.modes,
        insuranceRequired: form.insuranceRequired,
        insuranceValue: Number(form.insuranceValue) || 0,
        photoUrls: form.photoUrls,
      });
      onCreated(request);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Cargo request could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-2xl border border-white/10 bg-white/[.03] p-6">
      <div className="flex items-center gap-3"><Package className="size-5 text-brand-light" /><div><p className="text-xs uppercase tracking-widest text-brand-light">WF-C1</p><h2 className="text-xl font-semibold">Create cargo request</h2></div></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Collection address" value={form.collectionAddress} onChange={(value) => update("collectionAddress", value)} required />
        <Field label="Delivery address" value={form.deliveryAddress} onChange={(value) => update("deliveryAddress", value)} required />
        <label className="text-sm">Cargo type<select className="mt-2 w-full rounded-lg border border-white/10 bg-background p-2" value={form.cargoType} onChange={(event) => update("cargoType", event.target.value as CargoType)}>{cargoTypes.map((type) => <option key={type.label} value={type.value}>{type.label}</option>)}</select></label>
        <Field label="Weight (kg)" type="number" value={form.weightKg} onChange={(value) => update("weightKg", value)} required />
        <Field label="Dimensions (text)" value={form.dimensions} onChange={(value) => update("dimensions", value)} placeholder="e.g. 120 × 80 × 100 cm" />
        {(["lengthM", "widthM", "heightM"] as const).map((key) => <Field key={key} label={`${key.replace("M", "")} (cm)`} type="number" value={String(Number(form[key]) * 100)} onChange={(value) => update(key, String(Number(value) / 100 || 0))} required />)}
        <Field label="Load date" type="date" value={form.loadDate} onChange={(value) => update("loadDate", value)} required />
        <Field label="Time available / load window" value={form.loadWindow} onChange={(value) => update("loadWindow", value)} required />
      </div>
      <label className="block text-sm">Handling / restrictions<textarea className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-background p-3" value={form.restrictions} onChange={(event) => update("restrictions", event.target.value)} placeholder="Forklift, fragile, keep upright…" /></label>
      <Field label="Timing notes" value={form.timingNotes} onChange={(value) => update("timingNotes", value)} placeholder="Any collection constraints" />
      <div><p className="mb-2 text-sm font-medium">Preferred modes</p><div className="flex flex-wrap gap-3">{modes.map((mode) => <label key={mode} className="flex items-center gap-2 text-sm capitalize"><input type="checkbox" checked={form.modes.includes(mode)} onChange={(event) => update("modes", event.target.checked ? [...form.modes, mode] : form.modes.filter((item) => item !== mode))} className="accent-brand" />{mode}</label>)}</div></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.insuranceRequired} onChange={(event) => update("insuranceRequired", event.target.checked)} className="accent-brand" /><ShieldCheck className="size-4" />Insurance required?</label>
        <Field label="Declared insurance value (R)" type="number" value={form.insuranceValue} onChange={(value) => update("insuranceValue", value)} />
      </div>
      <label className="flex items-center gap-2 text-sm"><Upload className="size-4 text-brand-light" />Photos / documents<input className="sr-only" type="file" multiple onChange={(event) => update("photoUrls", Array.from(event.target.files ?? []).map((file) => file.name))} /><span className="rounded-lg border border-white/10 px-3 py-2 text-xs">Choose files</span></label>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <Button type="submit" disabled={busy || form.modes.length === 0} className="w-full bg-brand text-white hover:bg-brand-light">{busy ? "Finding capacity…" : "Find capacity"}</Button>
    </form>
  );
}

function Field({ label, value, onChange, type = "text", required, placeholder }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string }) {
  return <label className="text-sm">{label}<Input className="mt-2" type={type} value={value} required={required} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}
