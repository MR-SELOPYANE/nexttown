import type { AvailableLeg, CargoMode } from "@/lib/domain/types";
import { LegService, type LegInput } from "./leg-service";

/** Frontend-only seam for transporter leg demos. Replace with API calls later. */
export const LegMockService = {
  create(transporterId: string, input: LegInput): Promise<AvailableLeg> {
    return LegService.create(transporterId, input);
  },
  list(transporterId: string): Promise<AvailableLeg[]> {
    return LegService.mine(transporterId);
  },
  listPublished(mode?: CargoMode): Promise<AvailableLeg[]> {
    return LegService.list(mode);
  },
};
