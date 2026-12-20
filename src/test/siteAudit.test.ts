import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PLAN_DISPLAY } from "@/modules/billing/config/planDisplay";
import { PAYPAL_PRODUCTS } from "@/lib/paypalPlans";
import { faqSchema, plansProductSchema, schemaText, organizationSchema } from "@/lib/siteSchema";
import { GUARANTEE_ELIGIBILITY } from "@/lib/leadGuarantee";

describe("pricing structured data", () => {
  it("lists the four plans at the prices customers are charged", () => {
    const offers = plansProductSchema(PLAN_DISPLAY).offers;
    expect(offers.map((o) => [o.name, o.price, o.priceCurrency])).toEqual([
      ["Free", "0.00", "USD"],
      ["Pro", `${PAYPAL_PRODUCTS.pro.priceUsd}.00`, "USD"],
      ["Ultra", `${PAYPAL_PRODUCTS.ultra.priceUsd}.00`, "USD"],
      ["Agency", `${PAYPAL_PRODUCTS.agency.priceUsd}.00`, "USD"],
    ]);
    expect(offers.map((o) => o.price)).toEqual(["0.00", "39.00", "79.00", "279.00"]);
  });

  it("turns each FAQ into a question with its answer", () => {
    const data = faqSchema([{ q: "Does my customer need to install anything?", a: "No." }]);
    expect(data.mainEntity).toEqual([
      { "@type": "Question", name: "Does my customer need to install anything?", acceptedAnswer: { "@type": "Answer", text: "No." } },
    ]);
  });

  it("escapes < so the text cannot close its script tag", () => {
    expect(schemaText({ a: "</script><b>" })).not.toContain("<");
  });

  it("never names a founder link that has not been provided", () => {
    const text = schemaText(organizationSchema());
    expect(text).not.toContain('"sameAs":[""]');
  });
});

describe("lead guarantee wording", () => {
  it("covers the paid plans only", () => {
    expect(GUARANTEE_ELIGIBILITY).toContain("Pro, Ultra and Agency");
    expect(GUARANTEE_ELIGIBILITY).not.toContain("Free");
  });
});

describe("sitemap", () => {
  it("the site's own sitemap.xml lists the same public pages as the sitemap function, and no private ones", () => {
    const fn = readFileSync("supabase/functions/sitemap/index.ts", "utf8");
    const pages = [...fn.split("const PAGES = [")[1].split("];")[0].matchAll(/"(\/[^"]*)"/g)].map((m) => m[1]);
    const xml = readFileSync("public/sitemap.xml", "utf8");
    const locs = [...xml.matchAll(/<loc>https:\/\/guzzl\.pro([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(pages);
    expect(locs).toContain("/pricing");
    expect(locs.some((p) => /^\/(app|auth|onboarding)/.test(p))).toBe(false);
  });

  it("robots.txt points at the site's own sitemap", () => {
    expect(readFileSync("public/robots.txt", "utf8")).toContain("Sitemap: https://guzzl.pro/sitemap.xml");
  });
});
