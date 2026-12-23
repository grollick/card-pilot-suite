import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  linkUsable, MAX_EMAILS_PER_DAY, RESEND_WAIT_SECONDS, resendWaitSeconds,
} from "../../supabase/functions/email-confirmation/logic";
import {
  CONFIRM_EMAIL_BANNER, CONFIRM_EMAIL_FINISH_NOTE, CONFIRM_EMAIL_FINISH_TITLE,
} from "@/lib/emailConfirmation";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();
const read = (p: string) => readFileSync(p, "utf8");

describe("confirmation email resend limit", () => {
  it("sends the first one straight away", () => {
    expect(resendWaitSeconds([], NOW)).toBe(0);
  });

  it("makes the pro wait a minute between emails", () => {
    expect(RESEND_WAIT_SECONDS).toBe(60);
    expect(resendWaitSeconds([ago(20)], NOW)).toBe(40);
    expect(resendWaitSeconds([ago(61)], NOW)).toBe(0);
  });

  it("stops after five emails in a day until the oldest is a day old", () => {
    expect(MAX_EMAILS_PER_DAY).toBe(5);
    const five = [ago(600), ago(1200), ago(1800), ago(2400), ago(3000)];
    expect(resendWaitSeconds(five, NOW)).toBe(24 * 3600 - 3000);
    expect(resendWaitSeconds([...five.slice(0, 4), ago(25 * 3600)], NOW)).toBe(0);
  });
});

describe("confirmation link", () => {
  const link = { email: "pro@example.com", expires_at: new Date(NOW + 3600_000).toISOString(), used_at: null };

  it("works once, before it expires, for the address on the account", () => {
    expect(linkUsable(link, NOW, " Pro@Example.com ")).toBe(true);
    expect(linkUsable({ ...link, used_at: ago(5) }, NOW, "pro@example.com")).toBe(false);
    expect(linkUsable({ ...link, expires_at: ago(1) }, NOW, "pro@example.com")).toBe(false);
    expect(linkUsable(null, NOW, "pro@example.com")).toBe(false);
  });

  it("does not confirm a different address than the one it was sent to", () => {
    expect(linkUsable(link, NOW, "someone-else@example.com")).toBe(false);
    expect(linkUsable(link, NOW, null)).toBe(false);
  });
});

describe("unconfirmed accounts", () => {
  it("use the owner's wording", () => {
    expect(CONFIRM_EMAIL_BANNER).toBe("Confirm your email to go live in the marketplace");
    expect(CONFIRM_EMAIL_FINISH_TITLE).toBe("Your card is ready to share");
    expect(CONFIRM_EMAIL_FINISH_NOTE).toBe("Confirm your email to appear in the marketplace");
  });

  it("get the email only at the account's own address, with replies to the business mailbox", () => {
    const fn = read("supabase/functions/email-confirmation/index.ts");
    // The send request carries no address at all: the schema accepts the action and nothing else.
    expect(fn).toContain('z.object({ action: z.literal("send") }).strict()');
    expect(fn).toContain('"confirm-email", accountEmail,');
    const managed = read("supabase/functions/_shared/transactional-email-templates/send-managed.ts");
    expect(managed.slice(managed.indexOf("SYSTEM_REPLY_TEMPLATES"), managed.indexOf("CUSTOMER_REPLY_TEMPLATES"))).toContain("'confirm-email'");
    expect(read("supabase/functions/_shared/transactional-email-templates/confirm-email.tsx")).toContain("This email is from {SITE_NAME}");
  });

  it("cannot send estimates or invoices, and are left out of lists and job matching", () => {
    for (const fn of ["estimate-share", "invoice-share"]) {
      expect(read(`supabase/functions/${fn}/index.ts`)).toContain("await isEmailUnconfirmed(client, user.id)");
    }
    for (const fn of ["route-marketplace-lead", "process-estimate-matches"]) {
      const src = read(`supabase/functions/${fn}/index.ts`);
      expect(src.split('.eq("is_demo", false)').length).toBe(src.split('.not("email_confirmed_at", "is", null)').length);
    }
    const sql = read("drizzle/migrations/0030_email_confirmation_marker_and_listing_rule.sql");
    expect(sql).toContain("p_handle IS NOT NULL OR (NOT p.is_demo AND p.email_confirmed_at IS NOT NULL)");
    expect(sql.match(/AND NOT public\.is_email_unconfirmed_account\(b\.owner_user_id\)/g)).toHaveLength(2);
    expect(sql).toContain("NEW.email_confirmed_at := OLD.email_confirmed_at;");
  });
});
