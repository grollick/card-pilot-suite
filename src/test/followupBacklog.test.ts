import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FOLLOWUP_MAX_LATE_HOURS, followupCutoff, followupDue, followupSkipReason } from "../../supabase/functions/process-followups/due";

const fn = readFileSync("supabase/functions/process-followups/index.ts", "utf8");
const now = Date.parse("2027-01-02T12:00:00Z");
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

describe("automatic follow-ups: no backlog when the sender starts working again", () => {
  it("sends only follow-ups whose send time is within the last 24 hours", () => {
    expect(FOLLOWUP_MAX_LATE_HOURS).toBe(24);
    expect(followupDue(hoursAgo(0), now)).toBe("send");
    expect(followupDue(hoursAgo(1), now)).toBe("send");
    expect(followupDue(hoursAgo(23.9), now)).toBe("send");
    expect(followupDue(hoursAgo(24), now)).toBe("send");
  });
  it("marks older missed follow-ups as missed, however old", () => {
    expect(followupDue(hoursAgo(24.01), now)).toBe("missed");
    expect(followupDue(hoursAgo(72), now)).toBe("missed");
    expect(followupDue("2026-03-09T00:00:00Z", now)).toBe("missed");
    expect(followupDue("not a date", now)).toBe("missed");
    expect(followupDue(null, now)).toBe("missed");
  });
  it("leaves a follow-up that is not due yet alone", () => {
    expect(followupDue(hoursAgo(-1), now)).toBe("wait");
  });
  it("the cutoff is exactly 24 hours back", () => {
    expect(followupCutoff(now)).toBe("2027-01-01T12:00:00.000Z");
  });
  it("the server skips the old ones before it reads what to send, and reads nothing older than the cutoff", () => {
    const skipOld = fn.indexOf('.lt("send_at", cutoff)');
    const readDue = fn.indexOf('.gte("send_at", cutoff)');
    expect(skipOld).toBeGreaterThan(-1);
    expect(readDue).toBeGreaterThan(skipOld);
    expect(fn.slice(fn.indexOf("No backlog"), skipOld)).toContain('.update({ status: "skipped", sent_at: nowIso })');
    // Checked again for each row before anything is sent.
    expect(fn.indexOf('followupDue(followup.send_at, now) !== "send"')).toBeLessThan(fn.indexOf("sendManagedTemplateEmail("));
    expect(fn.indexOf('followupDue(followup.send_at, now) !== "send"')).toBeGreaterThan(-1);
  });
});

describe("automatic follow-ups: who is never emailed", () => {
  const ok = { proFound: true, enabled: true, proSuspended: false, proConfirmed: true, proIsDemo: false, email: "casey@example.com", recipientIsDemo: false, suppressed: false };
  it("sends when nothing stands in the way", () => {
    expect(followupSkipReason(ok)).toBeNull();
  });
  it("skips unsubscribed or blocked addresses", () => {
    expect(followupSkipReason({ ...ok, suppressed: true })).toBe("unsubscribed");
    expect(fn).toContain('from("suppressed_emails")');
  });
  it("skips demo accounts on either side", () => {
    expect(followupSkipReason({ ...ok, proIsDemo: true })).toBe("demo");
    expect(followupSkipReason({ ...ok, recipientIsDemo: true })).toBe("demo");
  });
  it("skips suspended, unconfirmed or missing accounts, follow-ups switched off and missing emails", () => {
    expect(followupSkipReason({ ...ok, proSuspended: true })).toBe("account");
    expect(followupSkipReason({ ...ok, proConfirmed: false })).toBe("account");
    expect(followupSkipReason({ ...ok, proFound: false })).toBe("account");
    expect(followupSkipReason({ ...ok, enabled: false })).toBe("off");
    expect(followupSkipReason({ ...ok, email: "" })).toBe("no_email");
    expect(followupSkipReason({ ...ok, email: "nope" })).toBe("no_email");
  });
  it("goes out on the verified app sender, and only the scheduler or the server may run it", () => {
    expect(fn).toContain("sendManagedTemplateEmail(");
    expect(fn).not.toMatch(/resend/i);
    expect(fn).toContain("authenticateCronRequest(req)");
    expect(fn).toContain("timingSafeEqual(bearer, expected)");
  });
});
