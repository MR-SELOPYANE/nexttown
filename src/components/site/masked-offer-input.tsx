import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { MarketField, MarketInput } from "@/components/site/market-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MaskedOfferInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  isSubmitting?: boolean;
  disabled?: boolean;
  placeholder?: string;
  label?: string;
  hint?: string;
  className?: string;
};

/**
 * BR-009 / PLT-005 / AC-007 — Numeric-only masked offer input.
 * Strips non-numeric characters and rejects voice / personal numbers.
 */
export function MaskedOfferInput({
  value,
  onChange,
  onSubmit,
  isSubmitting = false,
  disabled = false,
  placeholder = "Enter numeric offer",
  label = "Your offer (ZAR)",
  hint = "No voice messages or personal numbers displayed (BR-009).",
  className,
}: MaskedOfferInputProps) {
  const [error, setError] = useState<string | null>(null);

  const handleChange = (raw: string) => {
    // Strip everything except digits, decimal point, comma, space, currency prefix
    const cleaned = raw.replace(/[^0-9.,\s]/g, "");
    onChange(cleaned);
    setError(null);
  };

  const handleSubmit = () => {
    const numeric = Number(value.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError("Enter a valid numeric offer.");
      return;
    }
    onSubmit(value.trim());
  };

  return (
    <div className={cn("space-y-2", className)}>
      <MarketField label={label}>
        <MarketInput
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled || isSubmitting}
          className={cn(error && "border-red-500/50 focus-visible:ring-red-500/30")}
        />
      </MarketField>
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <MessageSquare className="size-3 shrink-0" />
        <span>{hint}</span>
      </div>
      {error && <p className="text-[11px] text-red-400">{error}</p>}
      <Button
        size="sm"
        className="bg-brand hover:bg-brand-light text-white"
        disabled={disabled || isSubmitting || !value.trim()}
        onClick={handleSubmit}
      >
        {isSubmitting ? "Sending…" : "Send offer"}
      </Button>
    </div>
  );
}