import { describe, it, expect } from "vitest";
import { clampAvatarOffset, AVATAR_OFFSET_LIMIT } from "@/modules/card/components/CardHeader";
import { clampLogoPosition } from "@/modules/card/components/CardBuilderPreview";
import { shouldOfferCardScan } from "@/lib/cardScanOffer";

describe("repositioning the photo and logo", () => {
  it("keeps a nudged photo on the card", () => {
    expect(clampAvatarOffset({ x: -20.67, y: -18.07 })).toEqual({ x: -21, y: -18 });
    expect(clampAvatarOffset({ x: 900, y: -900 })).toEqual({ x: AVATAR_OFFSET_LIMIT.x, y: -AVATAR_OFFSET_LIMIT.y });
  });

  it("treats no move, or a broken saved value, as the normal spot", () => {
    expect(clampAvatarOffset(null)).toBeNull();
    expect(clampAvatarOffset({ x: 0, y: 0 })).toBeNull();
    expect(clampAvatarOffset({ x: NaN, y: 4 })).toBeNull();
  });

  it("keeps a dragged logo within the cover", () => {
    expect(clampLogoPosition({ x: 150, y: -40 })).toEqual({ x: 90, y: -10 });
    expect(clampLogoPosition({ x: 33.333, y: 12.26 })).toEqual({ x: 33.3, y: 12.3 });
  });
});

describe("Scan your card in the everyday editor", () => {
  it("is offered only while the name and contact details are still empty", () => {
    expect(shouldOfferCardScan({ name: "", phone: null })).toBe(true);
    expect(shouldOfferCardScan({ name: "  ", phone: "" })).toBe(true);
  });

  it("is hidden once a name or a phone number is on the card", () => {
    expect(shouldOfferCardScan({ name: "Mike Reynolds", phone: null })).toBe(false);
    expect(shouldOfferCardScan({ name: "", phone: "555-0100" })).toBe(false);
    expect(shouldOfferCardScan(null)).toBe(false);
  });
});
