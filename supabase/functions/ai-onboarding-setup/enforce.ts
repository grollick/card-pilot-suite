import { factualAbout, factualTagline, hasUnsupportedClaim, keepFactual } from "./factualCopy.ts";

interface Facts { profession: string; company?: string; city?: string }

// The prompt asks for factual text; this makes sure of it. Any field that still
// carries a promise the pro never made is replaced with a plain factual line.
// deno-lint-ignore no-explicit-any
export function enforceFactualSetup(setup: any, facts: Facts): any {
  // deno-lint-ignore no-explicit-any
  const services: any[] = Array.isArray(setup?.services) ? setup.services : [];
  const names = services.map((s) => String(s?.name ?? "")).filter(Boolean);
  const full = { ...facts, services: names };
  const about = factualAbout(full);
  return {
    ...setup,
    tagline: keepFactual(setup?.tagline, factualTagline(full)),
    bio: keepFactual(setup?.bio, about),
    about: keepFactual(setup?.about, about),
    marketplace_summary: keepFactual(setup?.marketplace_summary, about),
    cta_text: keepFactual(setup?.cta_text, "Request a quote"),
    services: services.map((s) => ({
      ...s,
      description: hasUnsupportedClaim(s?.description) ? "" : s?.description,
    })),
  };
}
