import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { cardFrameOf, frameBackdropOf, cardPageLook } from "@/lib/cardFrame";
import { CARD_TEMPLATES_V2, buildTemplateLook } from "@/lib/cardTemplates";
import { resolveThemeFromJson, contrastRatio } from "@/lib/cardTokens";
import { backgroundStops } from "@/lib/cardInk";
import { pickPresetFields, stylePresetFields, keepSavedLook } from "@/lib/cardLook";
import CardFrameSetting from "@/modules/card/components/CardFrameSetting";

const WHITE = { primary: "#2563EB", secondary: "#475569", accent: "#C2410C", background: "#FFFFFF" };
const themeOf = (json: Record<string, any>) => resolveThemeFromJson(null, WHITE, json);

describe("card frame", () => {
  it("is full screen unless the pro picked Framed: a card with nothing saved needs no change", () => {
    expect(cardFrameOf(null)).toBe("full");
    expect(cardFrameOf({})).toBe("full");
    expect(cardFrameOf({ card_frame: "something else" })).toBe("full");
    expect(cardFrameOf({ card_frame: "framed" })).toBe("framed");
    expect(frameBackdropOf({})).toBe("tint");
    expect(frameBackdropOf({ card_frame_backdrop: "cover" })).toBe("cover");
  });

  it("full screen: the page is the card's own background and the card has no corners or shadow", () => {
    const look = cardPageLook(themeOf({ palette: { ...WHITE, background: "#FFF7ED" } }), {});
    expect(look.frame).toBe("full");
    expect(String(look.page.background).toLowerCase()).toBe("#fff7ed");
    expect(look.card).toMatchObject({ borderRadius: 0, boxShadow: "none" });
  });

  it("full screen with a background gradient: the page draws it and the card lets it through", () => {
    const json = { gradientBg: { enabled: true, color2: "#1E3A8A", direction: "135deg" } };
    const look = cardPageLook(themeOf(json), json);
    expect(String(look.page.background)).toContain("linear-gradient(135deg");
    expect(look.card.background).toBe("transparent");
  });

  it.each(CARD_TEMPLATES_V2.filter((t) => t.dark).map((t) => [t.name, t] as const))("%s: the full screen page stays dark when a white background is picked", (_n, tpl) => {
    const json = { ...buildTemplateLook(tpl, {}, { keepColours: false }), palette: WHITE };
    const look = cardPageLook(themeOf(json), json);
    for (const s of backgroundStops(String(look.page.background ?? look.page.backgroundColor))) {
      expect(s.toLowerCase()).not.toBe("#ffffff");
      expect(contrastRatio("#FFFFFF", s)).toBeGreaterThanOrEqual(7);
    }
  });

  it("framed: a soft tint of the palette, or the cover photo only when the pro chose it and has one", () => {
    const tint = cardPageLook(themeOf({}), { card_frame: "framed" }, { coverUrl: "https://example.com/c.jpg" });
    expect(tint.frame).toBe("framed");
    expect(tint.cover).toBeNull();
    expect(String(tint.page.background)).toContain("linear-gradient");
    expect(tint.card).toEqual({});
    const cover = { card_frame: "framed", card_frame_backdrop: "cover" };
    expect(cardPageLook(themeOf({}), cover, { coverUrl: "https://example.com/c.jpg" }).cover).toBe("https://example.com/c.jpg");
    expect(cardPageLook(themeOf({}), cover, { coverUrl: null }).cover).toBeNull();
  });

  it("presets and a setup rerun never change the frame", () => {
    const saved = { card_frame: "framed", card_frame_backdrop: "cover", palette: WHITE, tokens: { header: { layout: "v2_holo" } }, template_id: "holo" };
    const preset = stylePresetFields(saved, { id: "bold", palette: { ...WHITE, primary: "#111827" }, fonts: { primary: "Inter", secondary: "Inter" } });
    expect(Object.keys({ ...pickPresetFields(saved), ...preset })).not.toContain("card_frame");
    expect(keepSavedLook(saved, { palette: WHITE, tagline: "New" }).card_frame).toBe("framed");
  });
});

describe("Card frame setting", () => {
  it("shows Full screen as picked by default and saves only the frame when Framed is tapped", () => {
    const onChange = vi.fn();
    render(<CardFrameSetting themeJson={{}} hasCover={false} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Full screen" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("group", { name: "Behind the card" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Framed" }));
    expect(onChange).toHaveBeenCalledWith({ card_frame: "framed" });
  });

  it("shows Framed after it was saved, with the cover photo choice only usable when there is a cover", () => {
    const onChange = vi.fn();
    const { rerender } = render(<CardFrameSetting themeJson={{ card_frame: "framed" }} hasCover={false} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Framed" }).getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("button", { name: "Blurred cover photo" }) as HTMLButtonElement).disabled).toBe(true);
    rerender(<CardFrameSetting themeJson={{ card_frame: "framed" }} hasCover onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Blurred cover photo" }));
    expect(onChange).toHaveBeenCalledWith({ card_frame_backdrop: "cover" });
  });
});
