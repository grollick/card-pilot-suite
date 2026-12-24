import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { searchPath, prosForArea, inviteMessage, smsLink, CUSTOMER_INVITE_LINK, POPULAR_TRADES } from "@/lib/findAPro";

const pro = (city: string | null, service_area: string | null = null) => ({ city, service_area });

describe("Find a pro search", () => {
  it("opens the trade's results page, with the town when given", () => {
    expect(searchPath("Plumbing", "")).toBe("/discover/plumber");
    expect(searchPath(" plumbing ", "Thunder Bay")).toBe("/discover/plumber/thunder-bay");
    expect(searchPath("Concrete Contractor", "", ["Concrete Contractor"])).toBe("/discover/concrete-contractor");
  });
  it("passes anything else to the results page as search text", () => {
    expect(searchPath("fix my deck", "P7B 1A1")).toBe("/discover?q=fix+my+deck&where=P7B+1A1");
    expect(searchPath("", "")).toBe("/discover");
  });
  it("shows 8 to 12 trade tiles", () => {
    expect(POPULAR_TRADES.length).toBeGreaterThanOrEqual(8);
    expect(POPULAR_TRADES.length).toBeLessThanOrEqual(12);
  });
});

describe("Pros near you", () => {
  it("shows at most 6 and no help box when there are enough", () => {
    const r = prosForArea(Array.from({ length: 9 }, () => pro("Thunder Bay")), "thunder bay");
    expect(r.pros).toHaveLength(6);
    expect(r.needsHelpBox).toBe(false);
  });
  it("shows only the real ones plus the help box when fewer than 3 match the area", () => {
    const r = prosForArea([pro("Thunder Bay"), pro("Toronto"), pro(null, "Thunder Bay, Ontario"), pro("Ottawa")], "Thunder Bay");
    expect(r.pros).toHaveLength(2);
    expect(r.needsHelpBox).toBe(true);
    expect(prosForArea([], "").pros).toEqual([]);
    expect(prosForArea(null, "").needsHelpBox).toBe(true);
  });
});

describe("Invite a pro", () => {
  it("builds a message with the signup link tagged customer_invite", () => {
    expect(CUSTOMER_INVITE_LINK).toBe("https://guzzl.pro/auth?mode=signup&utm_source=customer_invite");
    const msg = inviteMessage(" Sam ", "Plumbing");
    expect(msg.startsWith("Hi Sam, I'd like to hire you for plumbing work through guzzl.pro.")).toBe(true);
    expect(msg.endsWith(CUSTOMER_INVITE_LINK)).toBe(true);
    expect(inviteMessage("", "").startsWith("Hi, I'd like to hire you through guzzl.pro.")).toBe(true);
    expect(smsLink("a b")).toBe("sms:?&body=a%20b");
  });
  it("never sends or saves anything: the invite box makes no backend call", () => {
    const src = readFileSync("src/modules/marketplace/components/findapro/InviteAPro.tsx", "utf8");
    expect(src).not.toMatch(/supabase|fetch\(|functions\.invoke|localStorage|sessionStorage/);
  });
});
