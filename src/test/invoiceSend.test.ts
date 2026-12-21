import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildInvoiceEmailData, invoiceRecipient, payUrl, statusAfterSend,
} from "../../supabase/functions/_shared/invoice-share/logic";

const inv = { id: "i1", user_id: "pro-1", lead_id: "lead-1" };
const lead = { id: "lead-1", user_id: "pro-1", email: " sam@example.com " };

describe("who an invoice is emailed to", () => {
  it("is the email saved on the invoice's own contact", () => {
    expect(invoiceRecipient(inv, lead, "pro-1")).toBe("sam@example.com");
  });
  it("is nobody when the contact has no email", () => {
    expect(invoiceRecipient(inv, { ...lead, email: "" }, "pro-1")).toBeNull();
    expect(invoiceRecipient(inv, { ...lead, email: null }, "pro-1")).toBeNull();
    expect(invoiceRecipient(inv, { ...lead, email: "not-an-email" }, "pro-1")).toBeNull();
  });
  it("is nobody when the invoice has no contact", () => {
    expect(invoiceRecipient({ ...inv, lead_id: null }, null, "pro-1")).toBeNull();
  });
  it("is nobody for someone else's invoice or contact", () => {
    expect(invoiceRecipient(inv, lead, "other-pro")).toBeNull();
    expect(invoiceRecipient(inv, { ...lead, user_id: "other-pro" }, "pro-1")).toBeNull();
    expect(invoiceRecipient(inv, { ...lead, id: "lead-2" }, "pro-1")).toBeNull();
    expect(invoiceRecipient(inv, lead, null)).toBeNull();
  });
  it("the send request has no field for an email address", () => {
    const source = readFileSync("supabase/functions/invoice-share/index.ts", "utf8");
    const schema = source.match(/const SendSchema = z\.object\(\{([^}]*)\}\)/)?.[1] ?? "";
    const fields = [...schema.matchAll(/(\w+):\s*z\./g)].map((m) => m[1]);
    expect(fields).toEqual(["action", "invoiceId", "channel"]);
  });
});

describe("invoice email content", () => {
  const data = buildInvoiceEmailData(
    { invoice_number: "INV-7", grand_total: 1250, amount_paid: 0, due_date: "2027-01-04", payment_token: "e3bb2441-eb13-4f20-9aea-f6bda1795278", user_id: "pro-1", lead_id: "lead-1", notes: "private" },
    { company: "Mike's Plumbing", name: "Mike" },
    { name: "Sarah Lee" },
  );
  it("has the business name, invoice number, total, due date and pay link", () => {
    expect(data).toEqual({
      customerName: "Sarah",
      businessName: "Mike's Plumbing",
      invoiceNumber: "INV-7",
      totalAmount: "$1,250.00",
      amountDue: undefined,
      dueDate: "January 4, 2027",
      payUrl: "https://guzzl.pro/pay/e3bb2441-eb13-4f20-9aea-f6bda1795278",
    });
  });
  it("always links to the live site", () => {
    expect(payUrl("abc")).toBe("https://guzzl.pro/pay/abc");
  });
  it("shows what is still owing after a part payment", () => {
    const part = buildInvoiceEmailData({ invoice_number: "INV-8", grand_total: 500, amount_paid: 200, payment_token: "t" }, { name: "Zak" }, null);
    expect(part.amountDue).toBe("$300.00");
    expect(part.businessName).toBe("Zak");
    expect(part.dueDate).toBeUndefined();
  });
  it("the invoice-sent template is registered and has the pay button", () => {
    expect(readFileSync("supabase/functions/_shared/transactional-email-templates/registry.ts", "utf8")).toContain("'invoice-sent': invoiceSent");
    const tpl = readFileSync("supabase/functions/_shared/transactional-email-templates/invoice-sent.tsx", "utf8");
    expect(tpl).toContain("View and pay your invoice");
    expect(tpl).toContain("href={payUrl}");
  });
});

describe("sending marks a draft as sent", () => {
  it("draft becomes sent; later statuses never move backwards", () => {
    expect(statusAfterSend("draft")).toBe("sent");
    for (const s of ["sent", "viewed", "overdue", "paid"] as const) expect(statusAfterSend(s)).toBe(s);
  });
});
