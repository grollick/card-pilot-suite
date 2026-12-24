import { describe, expect, it } from "vitest";
import { defaultTaxPresets, provinceFromLocation } from "@/lib/taxDefaults";
import { defaultPresetsFor } from "@/hooks/useEstimatePresets";

describe("default tax preset by province", () => {
  it.each([
    ["Toronto, ON", "HST 13%", 13],
    ["Halifax, NS", "HST 15%", 15],
    ["Moncton, NB", "HST 15%", 15],
    ["St. John's, NL", "HST 15%", 15],
    ["Charlottetown, PE", "HST 15%", 15],
    ["Calgary, AB", "GST 5%", 5],
    ["Yellowknife, NT", "GST 5%", 5],
    ["Iqaluit, NU", "GST 5%", 5],
    ["Whitehorse, YT", "GST 5%", 5],
    ["Vancouver, BC", "GST 5% + PST 7%", 12],
    ["Regina, SK", "GST 5% + PST 6%", 11],
    ["Winnipeg, MB", "GST 5% + PST 7%", 12],
    ["Montréal, QC", "GST 5% + QST 9.975%", 14.975],
    ["Thunder Bay, Ontario", "HST 13%", 13],
    ["Kelowna, British Columbia, Canada", "GST 5% + PST 7%", 12],
    ["Québec", "GST 5% + QST 9.975%", 14.975],
  ])("%s starts with %s", (location, name, value) => {
    expect(defaultTaxPresets(location)).toEqual([{ name, value }]);
  });

  it.each(["Austin, TX", "Portland, Oregon", "Ontario, California", "Ontario, CA", "Springfield", "", null, undefined, "Toronto"])(
    "%s starts with no tax preset", (location) => {
      expect(defaultTaxPresets(location as any)).toEqual([]);
      expect(defaultPresetsFor(location as any).some((p) => p.preset_type === "tax")).toBe(false);
    });

  it("does not read a province out of a town name", () => {
    expect(provinceFromLocation("Bonne Bay")).toBeNull();
    expect(provinceFromLocation("Lake On The Hill")).toBeNull();
  });

  it("gives a new Ontario pro one tax preset next to the shared ones", () => {
    const presets = defaultPresetsFor("Sudbury, ON");
    expect(presets.filter((p) => p.preset_type === "tax")).toEqual([{ preset_type: "tax", name: "HST 13%", value: 13, sort_order: 0 }]);
    expect(presets.some((p) => p.preset_type === "labor_rate")).toBe(true);
  });
});
