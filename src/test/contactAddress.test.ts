import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUSINESS_CONTACT_EMAIL } from "@/lib/contact";
import { adminAlertRecipients } from "../../supabase/functions/_shared/adminAlerts";

describe("business contact address", () => {
  it("is hello@guzzl.pro, the same in the app and on the server", () => {
    expect(BUSINESS_CONTACT_EMAIL).toBe("hello@guzzl.pro");
    expect(readFileSync("src/lib/contact.ts", "utf8")).toBe(readFileSync("supabase/functions/_shared/contact.ts", "utf8"));
    expect(readFileSync("public/llms.txt", "utf8")).toContain(BUSINESS_CONTACT_EMAIL);
  });

  it("no public legal page names a mailbox that does not exist", () => {
    const legal = readFileSync("src/modules/public/pages/LegalPage.tsx", "utf8");
    expect(legal).not.toMatch(/(privacy|support)@guzzl\.pro/);
  });
});

describe("admin alerts", () => {
  const admins = [
    { id: "a1", email: "owner@example.com" },
    { id: "a2", email: " Owner@Example.com " },
    { id: "a3", email: "HELLO@guzzl.pro" },
    { id: "a4", email: null },
  ];

  it("go to the business mailbox plus each admin account, never twice to one address", () => {
    expect(adminAlertRecipients(admins, true)).toEqual([
      { email: "hello@guzzl.pro", keyPart: "contact" },
      { email: "owner@example.com", keyPart: "a1" },
    ]);
  });

  it("go only to the business mailbox once the copy is switched off", () => {
    expect(adminAlertRecipients(admins, false)).toEqual([{ email: "hello@guzzl.pro", keyPart: "contact" }]);
  });
});
