import { describe, it, expect } from "vitest";
import { receiptPath, RECEIPT_LINK_SECONDS } from "@/lib/receiptStorage";

describe("receipt storage", () => {
  it("extracts an old public URL path including encoded names", () => {
    expect(receiptPath("https://example.test/storage/v1/object/public/receipts/user-123/receipt%20photo.jpg?download=1")).toBe("user-123/receipt photo.jpg");
  });
  it("retains a user folder path", () => expect(receiptPath("user-123/receipt.jpg")).toBe("user-123/receipt.jpg"));
  it("does not treat unrelated links as receipt paths", () => expect(receiptPath("https://example.test/other/receipt.jpg")).toBeNull());
  it("uses one-hour signed links", () => expect(RECEIPT_LINK_SECONDS).toBe(3600));
});