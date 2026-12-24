/** Starting sales-tax preset for a new pro, picked from the province in their location. */
export interface TaxPreset { name: string; value: number }

const PROVINCE_TAX: Record<string, TaxPreset> = {
  ON: { name: "HST 13%", value: 13 },
  NS: { name: "HST 15%", value: 15 },
  NB: { name: "HST 15%", value: 15 },
  NL: { name: "HST 15%", value: 15 },
  PE: { name: "HST 15%", value: 15 },
  AB: { name: "GST 5%", value: 5 },
  NT: { name: "GST 5%", value: 5 },
  NU: { name: "GST 5%", value: 5 },
  YT: { name: "GST 5%", value: 5 },
  BC: { name: "GST 5% + PST 7%", value: 12 },
  SK: { name: "GST 5% + PST 6%", value: 11 },
  MB: { name: "GST 5% + PST 7%", value: 12 },
  QC: { name: "GST 5% + QST 9.975%", value: 14.975 },
};

const PROVINCE_NAMES: Record<string, string> = {
  ontario: "ON", "nova scotia": "NS", "new brunswick": "NB", "newfoundland and labrador": "NL", newfoundland: "NL", labrador: "NL",
  "prince edward island": "PE", pei: "PE", alberta: "AB", "northwest territories": "NT", nunavut: "NU", yukon: "YT",
  "british columbia": "BC", saskatchewan: "SK", manitoba: "MB", quebec: "QC",
};

const US_STATE_CODES = new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const US_STATE_NAMES = new Set(["alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware", "district of columbia", "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota", "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "new york", "north carolina", "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming", "usa", "us", "united states"]);

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").trim();

/**
 * Province code for a location such as "Toronto, ON" or "Kelowna, British Columbia".
 * Returns null for US states and anything we cannot place, so no tax is guessed.
 */
export function provinceFromLocation(location?: string | null): string | null {
  const parts = plain(location ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  // Read from the end: "Ontario, California" is a town in California, not the province.
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    const lower = part.toLowerCase();
    if (lower === "canada") continue;
    // The region is its own comma part ("Toronto, ON"), or the whole text ("Ontario").
    const isRegionPart = i > 0 || parts.length === 1;
    if (isRegionPart) {
      const code = part.toUpperCase();
      if (US_STATE_NAMES.has(lower) || (i > 0 && US_STATE_CODES.has(code))) return null;
      if (PROVINCE_NAMES[lower]) return PROVINCE_NAMES[lower];
      if (i > 0 && PROVINCE_TAX[code]) return code;
      // "Toronto ON M5V 2T6" style endings inside one part.
      const m = part.match(/\b([A-Z]{2})\b(?:\s+[A-Z]\d[A-Z]\s?\d[A-Z]\d)?$/);
      if (m && part.includes(" ")) {
        if (US_STATE_CODES.has(m[1])) return null;
        if (PROVINCE_TAX[m[1]]) return m[1];
      }
    }
    if (i > 0) return null; // a region part we do not recognise
  }
  return null;
}

/** The tax presets a pro starts with: one for a known province, none anywhere else. */
export function defaultTaxPresets(location?: string | null): TaxPreset[] {
  const code = provinceFromLocation(location);
  return code ? [PROVINCE_TAX[code]] : [];
}

export const NO_TAX_PRESET_HINT = "Add your local sales tax rate";
