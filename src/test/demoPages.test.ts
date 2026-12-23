import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_BOOKINGS, DEMO_ESTIMATE, DEMO_INVOICE, DEMO_LEADS, DEMO_NAV, DEMO_PRO, DEMO_STATS, LEAD_STAGES } from "@/modules/demo/data";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe("public demo", () => {
  it("never touches the database, functions or accounts", () => {
    for (const file of files("src/modules/demo")) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/integrations\/supabase|functions\.invoke|useAuth|useQuery|fetch\(/);
    }
  });

  it("uses only made-up customers with example.com emails and 555 numbers", () => {
    expect(DEMO_LEADS.map((l) => l.name)).toEqual(["Sarah W.", "Tom K.", "Priya D.", "Mia S."]);
    for (const lead of DEMO_LEADS) {
      expect(lead.email).toMatch(/@example\.com$/);
      expect(lead.phone).toMatch(/^\(555\) /);
    }
    expect(DEMO_ESTIMATE.customerEmail).toMatch(/@example\.com$/);
    expect(DEMO_INVOICE.customerEmail).toMatch(/@example\.com$/);
  });

  it("shows the sample pro the owner asked for", () => {
    expect(DEMO_PRO).toMatchObject({ name: "Mike Reynolds", company: "Reynolds Construction", trade: "General Contractor", area: "Near you", rating: 4.9 });
    expect(DEMO_PRO.services).toEqual([
      { name: "Kitchen Remodel", price: "$15,000+" },
      { name: "Bathroom Renovation", price: "$8,000+" },
      { name: "Deck & Patio Build", price: "$5,000+" },
    ]);
  });

  it("has one lead in each stage and the four bookings of the week", () => {
    expect(DEMO_LEADS.map((l) => l.stage)).toEqual(LEAD_STAGES);
    expect(DEMO_BOOKINGS.map((b) => `${b.day} ${b.time} ${b.title}`)).toEqual([
      "Tue 9:00 AM Deck quote",
      "Wed 10:30 AM Kitchen walkthrough",
      "Wed 2:00 PM Site visit",
      "Thu 1:00 PM Patio build",
    ]);
  });

  it("keeps the estimate, invoice and dashboard numbers in step", () => {
    expect(DEMO_ESTIMATE).toMatchObject({ number: "EST-1042", total: 1836, status: "Approved" });
    expect(DEMO_INVOICE).toMatchObject({ number: "INV-0087", total: 110, status: "Paid" });
    expect(DEMO_STATS).toMatchObject({ leads: 4, bookings: 4, paid: 110 });
  });

  it("keeps every menu link inside /demo", () => {
    expect(DEMO_NAV.map((n) => n.to)).toEqual(["/demo", "/demo/card", "/demo/bookings", "/demo/leads", "/demo/estimates/EST-1042", "/demo/invoices/INV-0087"]);
  });

  it("is left out of the sitemap", () => {
    for (const file of ["public/sitemap.xml", "supabase/functions/sitemap/index.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/\/demo(["<]|\/(card|bookings|leads|estimates|invoices))/);
    }
  });
});
