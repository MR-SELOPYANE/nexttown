import type { CargoMode } from "../domain/types";
import { loadJson, saveJson, storageKey } from "./core";

export type ProductId = "lift-club" | "rides" | "parcels" | "freight" | "flights" | "charter" | "cargo" | "rail" | "ship";
export type ProductApproval = {
  product: ProductId;
  enabled: boolean;
  legalApprovalDate?: string;
  legalApprovalRef?: string;
  complianceApproved: boolean;
  insuranceApproved: boolean;
  commercialApproved: boolean;
};

const key = storageKey("compliance", "product-approvals");
const defaults: ProductApproval[] = (["lift-club", "rides", "parcels", "freight", "flights", "charter", "cargo", "rail", "ship"] as ProductId[]).map((product) => ({
  product,
  enabled: true,
  legalApprovalDate: "2026-10-01",
  legalApprovalRef: "NT-LEGAL-BASELINE-2026",
  complianceApproved: true,
  insuranceApproved: true,
  commercialApproved: true,
}));

export const LegalGateService = {
  list(): ProductApproval[] {
    return loadJson<ProductApproval[]>(key, defaults);
  },
  isEnabled(product: ProductId): boolean {
    const item = this.list().find((entry) => entry.product === product);
    return Boolean(item?.enabled && item.legalApprovalDate && item.legalApprovalRef && item.complianceApproved && item.insuranceApproved && item.commercialApproved);
  },
  assertEnabled(product: ProductId): void {
    if (!this.isEnabled(product)) throw new Error(`${product} is not enabled: legal, compliance, insurance and commercial approval is required.`);
  },
  save(approval: ProductApproval): ProductApproval {
    const next = this.list().filter((item) => item.product !== approval.product);
    saveJson(key, [...next, approval]);
    return approval;
  },
};
