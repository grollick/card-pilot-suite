import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  activeStylePresetId, keepSavedLook, paletteFields, pickPresetFields, resetLook, stylePresetFields, templateIdFor, withSyncedTemplateId,
} from "@/lib/cardLook";
import { CARD_TEMPLATES_V2, WHOLE_CARD_TEMPLATES, buildTemplateLook } from "@/lib/cardTemplates";
import { STYLE_PRESETS } from "@/modules/card/components/StylePresetSelector";
import { defaultCtaConfig } from "@/modules/card/components/CtaEditor";
import { SECTION_ICONS } from "@/modules/card/components/sectionIcons";

const cardsApi = vi.hoisted(() => ({ create: vi.fn(), cards: [{ id: "c1", is_primary: true, label: null, slug: null, company: null }] as any[] }));
vi.mock("@/hooks/useCards", () => ({
  useMyCards: () => ({ data: cardsApi.cards }),
  useProfessionOptions: () => ({ data: [] }),
  useCardAllowance: () => ({ limit: -1, canAddMore: true, isMultiCardPlan: true, isPaused: () => false, planReady: true, cardsReady: true }),
  useCreateCard: () => ({ mutateAsync: cardsApi.create, isPending: false }),
  useDeleteCard: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSetPrimaryCard: () => ({ mutateAsync: vi.fn(), isPending: false }),
  slugifyCard: (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
}));
vi.mock("@/hooks/useAISectionGenerate", () => ({ useAISectionGenerate: () => ({ generate: vi.fn(), loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() }, storage: { from: vi.fn() } } }));

import CardSwitcher from "@/modules/card/components/CardSwitcher";
import SectionEditor from "@/modules/card/components/SectionEditor";

const ALL = [...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES];
/** A card wearing a template, with the things a pro sets by hand on top. */
const wearing = (tpl: (typeof ALL)[number]) => {
  const look: any = buildTemplateLook(tpl, {}, { keepColours: false });
  return {
    ...look,
    fonts: { ...look.fonts, nameScale: 1.2, textScale: 0.9, nameFont: "Oswald" },
    tokens: { ...look.tokens, header: { ...look.tokens.header, avatarSize: 96 } },
    logo_url: "https://example.com/logo.png", logo_position: "top-left", cover_url: "https://example.com/cover.jpg",
    template_text: { [tpl.id]: { tagline: "Example" } },
  };
};
const KEPT = (t: any) => { const { palette, fonts, style_preset_id, ...rest } = t; return rest; };

describe("style presets, colour presets and custom colours", () => {
  it.each(ALL.map((t) => [t.id, t] as const))("a style preset on %s changes colours and the two fonts only", (_id, tpl) => {
    const before = wearing(tpl);
    for (const preset of STYLE_PRESETS) {
      const fields = stylePresetFields(before, preset);
      expect(Object.keys(fields).sort()).toEqual(["fonts", "palette", "style_preset_id"]);
      const after = { ...before, ...withSyncedTemplateId(before, fields) };
      expect(KEPT(after)).toEqual(KEPT(before));
      expect(after.tokens.header.layout).toBe(tpl.tokens.header.layout);
      expect(after.template_id).toBe(tpl.id);
      expect(after.palette).toEqual(preset.palette);
      expect(after.fonts.primary).toBe(preset.fonts.primary);
      expect(after.fonts.secondary).toBe(preset.fonts.secondary);
      // text sizes stay as the pro set them
      expect(after.fonts.nameScale).toBe(1.2);
      expect(after.fonts.textScale).toBe(0.9);
    }
  });

  it("the owner's case: Modern on Holo keeps Holo", () => {
    const holo = wearing(ALL.find((t) => t.id === "holo")!);
    const after = { ...holo, ...stylePresetFields(holo, STYLE_PRESETS.find((p) => p.id === "modern")!) };
    expect(after.tokens.header.layout).toBe("v2_holo");
    expect(after.tokens.header.avatarSize).toBe(96);
    expect(after.tokens).toEqual(holo.tokens);
  });

  it("a colour preset or one custom colour changes the palette only", () => {
    const before = wearing(ALL.find((t) => t.id === "holo")!);
    const fields = paletteFields(before, { primary: "#aa3355" });
    expect(Object.keys(fields).sort()).toEqual(["palette", "style_preset_id"]);
    expect(fields.palette).toEqual({ ...before.palette, primary: "#aa3355" });
    const after = { ...before, ...fields };
    expect(after.fonts).toEqual(before.fonts);
    expect(KEPT(after)).toEqual(KEPT(before));
  });

  it("Undo puts back exactly what the preset changed", () => {
    const before = wearing(ALL.find((t) => t.id === "luxe")!);
    const undo = pickPresetFields(before);
    const after = { ...before, ...stylePresetFields(before, STYLE_PRESETS[1]) };
    expect({ ...after, ...undo, style_preset_id: before.style_preset_id }).toEqual(before);
  });

  it("shows a preset as chosen only while the card still wears its colours and fonts", () => {
    const preset = STYLE_PRESETS[0];
    const worn = { ...stylePresetFields({}, preset) };
    expect(activeStylePresetId(worn, STYLE_PRESETS)).toBe(preset.id);
    expect(activeStylePresetId({ ...worn, ...paletteFields(worn, { primary: "#123456" }) }, STYLE_PRESETS)).toBeNull();
  });
});

describe("the template id always follows the layout the card draws", () => {
  it("fills in or corrects template_id on save", () => {
    expect(withSyncedTemplateId({ template_id: "holo", tokens: { header: { layout: "v2_holo" } } }, { palette: {} })).toEqual({ palette: {} });
    expect(withSyncedTemplateId({ template_id: "holo", tokens: { header: { layout: "v2_holo" } } }, { tokens: { header: { layout: "classic" } } }).template_id)
      .toBe(templateIdFor({ tokens: { header: { layout: "classic" } } }));
    expect(withSyncedTemplateId({ tokens: { header: { layout: "v2_luxe" } } }, { cover_flip_x: true }).template_id).toBe("luxe");
  });

  it("every template's own look names itself", () => {
    for (const tpl of ALL) expect(templateIdFor(buildTemplateLook(tpl, {}, { keepColours: false }))).toBe(tpl.id);
  });

  it("Reset in the theme editor keeps the template, its layout and the photo size", () => {
    const holo = wearing(ALL.find((t) => t.id === "holo")!);
    const reset = resetLook(holo, { palette: STYLE_PRESETS[0].palette, fonts: STYLE_PRESETS[0].fonts });
    expect(reset.tokens.header.layout).toBe("v2_holo");
    expect(reset.tokens.header.avatarSize).toBe(96);
  });
});

describe("action buttons", () => {
  it("start from one shared list, with the pro's main action first", () => {
    const d = defaultCtaConfig("text");
    expect(d[0].id).toBe("text");
    expect(d.filter((c) => c.isPrimary).map((c) => c.id)).toEqual(["text"]);
    expect(defaultCtaConfig(null)[0].id).toBe("call");
    expect(new Set(d.map((c) => c.id)).size).toBe(d.length);
  });
});

describe("section icons", () => {
  it("come from one list for the preview and the public card", () => {
    for (const id of ["about", "services", "gallery", "testimonials", "contact", "booking", "social", "projects", "quote_calculator", "quote_request"]) {
      expect(SECTION_ICONS[id]).toBeTruthy();
    }
  });
});

describe("New card", () => {
  beforeEach(() => { cardsApi.create.mockReset(); });

  it("opens its dialog from the menu and keeps it open", async () => {
    render(<MemoryRouter><CardSwitcher handle="example-pro" activeCardId="c1" /></MemoryRouter>);
    const trigger = screen.getByRole("button", { name: /Main card/ });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /New card/ }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeVisible();
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByPlaceholderText("e.g. Plumbing")).toBeInTheDocument();
  });
});

describe("section settings", () => {
  const base = { sectionLabel: "About", open: true, inline: true, onOpenChange: vi.fn(), profession: "", userName: "", company: "" } as any;

  it("show what is saved on the card once it loads, and keep what the pro is typing", async () => {
    const onSave = vi.fn();
    const { rerender } = render(<SectionEditor {...base} sectionId="about" content={{}} onSave={onSave} />);
    rerender(<SectionEditor {...base} sectionId="about" content={{ text: "Saved example about text" }} onSave={onSave} />);
    const box = await screen.findByDisplayValue("Saved example about text");
    fireEvent.change(box, { target: { value: "Typed by the pro" } });
    rerender(<SectionEditor {...base} sectionId="about" content={{ text: "Saved example about text", other: 1 } as any} onSave={onSave} />);
    expect(screen.getByDisplayValue("Typed by the pro")).toBeInTheDocument();
  });

  it("Cancel throws the typing away and saves nothing", async () => {
    const onSave = vi.fn();
    render(<SectionEditor {...base} sectionId="about" content={{ text: "Saved example about text" }} onSave={onSave} />);
    fireEvent.change(screen.getByDisplayValue("Saved example about text"), { target: { value: "Changed my mind" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByDisplayValue("Saved example about text")).toBeInTheDocument());
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not offer headline fields on a template that writes its own top", () => {
    render(<SectionEditor {...base} sectionId="hero" sectionLabel="Hero" content={{}} onSave={vi.fn()} templateDrawsTop />);
    expect(screen.queryByText("Subtitle")).toBeNull();
  });
});

describe("Share menu", () => {
  it("offers Add to wallet only once a wallet pass can be made", async () => {
    const { walletShareReady } = await import("@/modules/card/components/CardShareMenu");
    expect(walletShareReady()).toBe(false);
    expect(walletShareReady({ apple: true, google: false })).toBe(true);
  });
});

describe("running setup again on a card that already exists", () => {
  const fresh = { style_pack: "modern_trade", primary_cta: "call", tagline: "New line", about: "New about", booking_enabled: true, cardLayout: "modern", palette: { primary: "#111111" } };

  it("keeps the template, layout, colours, fonts, logo and cover, and updates the wording", () => {
    const holo = wearing(ALL.find((t) => t.id === "holo")!);
    const next = keepSavedLook(holo, fresh);
    expect(next.tokens).toEqual(holo.tokens);
    expect(next.template_id).toBe("holo");
    expect(next.palette).toEqual(holo.palette);
    expect(next.fonts).toEqual(holo.fonts);
    expect(next.logo_url).toBe(holo.logo_url);
    expect(next.cover_url).toBe(holo.cover_url);
    expect(next.cardLayout).toBe(holo.cardLayout);
    expect(next.tagline).toBe("New line");
  });

  it("keeps a classic card's own colours and layout choice", () => {
    const next = keepSavedLook({ palette: { primary: "#aa3355" }, cardLayout: "classic", cover_url: "x" }, fresh);
    expect(next.palette).toEqual({ primary: "#aa3355" });
    expect(next.cardLayout).toBe("classic");
    expect(next.cover_url).toBe("x");
  });

  it("gives a brand-new card setup's look whole", () => {
    expect(keepSavedLook(null, fresh)).toEqual(fresh);
    expect(keepSavedLook({}, fresh)).toEqual(fresh);
  });
});

describe("Add section", () => {
  it("adds a real missing section, not an extra block the card cannot draw", async () => {
    const { default: AddSection } = await import("@/modules/card/components/BlockMarketplaceDialog");
    const add = vi.fn();
    const install = vi.fn();
    render(<AddSection open onOpenChange={vi.fn()} installedBlockIds={[]} onInstallBlock={install} userPlan="free" missingSections={[{ id: "gallery", label: "Gallery" }]} onAddSection={add} />);
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(add).toHaveBeenCalledWith("gallery");
    expect(install).not.toHaveBeenCalled();
  });
});
