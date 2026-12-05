import type { CargoInsuranceOption } from "../domain/types";

/**
 * CARGO INSURANCE OPTIONS
 * --------------------------------------------------------------------------
 * Placeholder insurance catalogue for cargo loads. The premium is derived
 * from the coverage value and policy type; real provider integration
 * (BR-010) will plug in here without changing the consumer API.
 */

export const CARGO_INSURANCE_OPTIONS: CargoInsuranceOption[] = [
  {
    id: "ins-none",
    provider: "None",
    policyType: "No cover",
    coverageValue: 0,
    premium: 0,
    terms: ["No cargo insurance cover"],
    placeholder: false,
  },
  {
    id: "ins-basic",
    provider: "NT Cargo Protect",
    policyType: "Basic",
    coverageValue: 0,
    premium: 0,
    terms: ["General cargo only", "Excludes fragile & perishable", "Max R100,000 cover"],
    placeholder: false,
  },
  {
    id: "ins-standard",
    provider: "NT Cargo Protect",
    policyType: "Standard",
    coverageValue: 0,
    premium: 0,
    terms: ["General + perishable cargo", "Up to R500,000 cover", "24hr claims window"],
    placeholder: false,
  },
  {
    id: "ins-premium",
    provider: "NT Cargo Protect",
    policyType: "Premium",
    coverageValue: 0,
    premium: 0,
    terms: ["Full cover incl. fragile & hazardous", "Up to R5,000,000 cover", "Instant claims", "Climate-controlled cover"],
    placeholder: false,
  },
  {
    id: "ins-custom",
    provider: "Third-party provider (integrated later)",
    policyType: "Custom",
    coverageValue: 0,
    premium: 0,
    terms: ["Placeholder for future provider integration"],
    placeholder: true,
  },
];

/** Premium rates by policy type (fraction of coverage value). */
const PREMIUM_RATES: Record<string, number> = {
  "Basic": 0.005,
  "Standard": 0.01,
  "Premium": 0.02,
};

export function getCargoInsuranceOptions(): CargoInsuranceOption[] {
  return CARGO_INSURANCE_OPTIONS;
}

export function getInsuranceOption(id: string): CargoInsuranceOption | undefined {
  return CARGO_INSURANCE_OPTIONS.find((o) => o.id === id);
}

/** Calculate the premium for a given coverage value and policy type. */
export function calculateInsurancePremium(coverageValue: number, policyType: string): number {
  if (policyType === "No cover" || coverageValue <= 0) return 0;
  const rate = PREMIUM_RATES[policyType] ?? 0.01;
  return Math.round(coverageValue * rate);
}

/** Resolve the insurance premium for an option against a declared cargo value. */
export function resolveInsurancePremium(option: CargoInsuranceOption, coverageValue: number): number {
  return calculateInsurancePremium(coverageValue, option.policyType);
}