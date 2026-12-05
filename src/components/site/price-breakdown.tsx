import { zar } from "@/lib/format";

type PriceBreakdownProps = {
  base: number;
  fee: number;
  insurance?: number;
  currency?: "ZAR";
  showNet?: boolean;
};

export function PriceBreakdown({
  base,
  fee,
  insurance = 0,
  currency = "ZAR",
  showNet = false,
}: PriceBreakdownProps) {
  const total = base + fee + insurance;
  const feePercent = base > 0 ? Math.round((fee / base) * 100) : 0;
  const format = (amount: number) => (currency === "ZAR" ? zar(amount) : String(amount));

  return (
    <div className="space-y-3 text-sm" aria-label="Price breakdown">
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Base fare</span>
        <span className="tabular-nums">{format(base)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">NEXT TOWN admin fee ({feePercent}%)</span>
        <span className="tabular-nums">{format(fee)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Insurance (optional)</span>
        <span className="tabular-nums">{insurance > 0 ? format(insurance) : "—"}</span>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-3 text-base font-semibold">
        <span>TOTAL PAYABLE</span>
        <span className="tabular-nums text-brand-light">{format(total)}</span>
      </div>
      {showNet && (
        <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>NET AFTER ADMIN FEE</span>
          <span className="tabular-nums">{format(base - fee)}</span>
        </div>
      )}
    </div>
  );
}
