import { describe, expect, it } from "vitest";
import { ReportingService } from "../reporting-service";

describe("ReportingService", () => {
  it("returns the operational reporting categories", async () => {
    const report = await ReportingService.summary();
    expect(report).toEqual(expect.objectContaining({
      bookings: expect.any(Number),
      loads: expect.any(Number),
      completionRate: expect.any(Number),
      cancellationRate: expect.any(Number),
      fees: expect.any(Number),
      settlements: expect.any(Number),
      incidents: expect.any(Number),
      utilisation: expect.any(Number),
    }));
  });
});
