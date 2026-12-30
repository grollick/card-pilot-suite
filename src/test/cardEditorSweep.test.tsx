import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import fs from "node:fs";
import BuilderAISuggestions, { cardSuggestions } from "@/modules/card/components/BuilderAISuggestions";
import WalletPassDialog from "@/modules/card/components/WalletPassDialog";
import { walletPassesReady, WALLET_PASS_SUPPORT } from "@/lib/cardTemplates";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

const sec = (id: string, enabled = true, content: any = {}) => ({ id, enabled, content });
const FULL = [sec("hero"), sec("about", true, { text: "Made-up example about text." }), sec("services"), sec("testimonials"), sec("gallery"), sec("contact"), sec("booking")];
const ids = (list: ReturnType<typeof cardSuggestions>) => list.map((s) => s.id);

describe("card suggestions name real sections and stop once they are done", () => {
  it("shows nothing about a contact form, an About or colours once the card has them", () => {
    expect(ids(cardSuggestions({ sections: FULL, cardStatus: "published", hasOwnColours: true }))).toEqual([]);
  });

  it("asks for the contact form only while the Contact Form section is off", () => {
    const off = FULL.map((s) => (s.id === "contact" ? { ...s, enabled: false } : s));
    expect(ids(cardSuggestions({ sections: off, cardStatus: "published", hasOwnColours: true }))).toEqual(["contact"]);
  });

  it("asks for an About while it is off or empty, the colour tip until the pro picks colours, and Publish only on a draft", () => {
    const empty = FULL.map((s) => (s.id === "about" ? { ...s, content: { text: "  " } } : s));
    expect(ids(cardSuggestions({ sections: empty, cardStatus: "published", hasOwnColours: true }))).toEqual(["bio"]);
    expect(ids(cardSuggestions({ sections: FULL, cardStatus: "published", hasOwnColours: false }))).toEqual(["theme"]);
    expect(ids(cardSuggestions({ sections: FULL, cardStatus: "draft", hasOwnColours: true }))).toEqual(["publish"]);
  });

  it("each tip's button does what it says, and Dismiss is always there to tap", () => {
    const onAct = vi.fn();
    const sections = FULL.map((s) => (s.id === "gallery" || s.id === "booking" ? { ...s, enabled: false } : s));
    render(<MemoryRouter><BuilderAISuggestions sections={sections} cardStatus="published" hasOwnColours={false} onAct={onAct} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Switch on: Add work photos" }));
    expect(onAct).toHaveBeenLastCalledWith({ section: "gallery" });
    fireEvent.click(screen.getByRole("button", { name: "Switch on: Enable online booking" }));
    expect(onAct).toHaveBeenLastCalledWith({ section: "booking" });
    fireEvent.click(screen.getByRole("button", { name: "Open colours: Customize your colors" }));
    expect(onAct).toHaveBeenLastCalledWith({ colours: true });
    const dismiss = screen.getByRole("button", { name: "Dismiss tip: Add work photos" });
    expect(dismiss.className).not.toMatch(/(^|\s)opacity-0/);
    fireEvent.click(dismiss);
    expect(screen.queryByText("Add work photos")).toBeNull();
  });
});

describe("wallet button", () => {
  it("is not drawn on a card until wallet passes really work", () => {
    expect(walletPassesReady()).toBe(WALLET_PASS_SUPPORT.apple || WALLET_PASS_SUPPORT.google);
    const { container } = render(<WalletPassDialog handle="example-pro" />);
    if (!walletPassesReady()) expect(container.textContent).not.toContain("Wallet");
    expect(walletPassesReady({ apple: true, google: false })).toBe(true);
  });
});

describe("controls that must work without a mouse hover", () => {
  const read = (p: string) => fs.readFileSync(p, "utf8");
  it("a saved palette's delete button has a name and is not hidden until hover", () => {
    const src = read("src/modules/card/components/CardThemeEditor.tsx");
    const at = src.indexOf("data-palette-delete");
    expect(at).toBeGreaterThan(0);
    const button = src.slice(at, at + 700);
    expect(button).toContain("aria-label={`Delete saved colours: ${cp.name}`}");
    expect(button).not.toContain("opacity-0");
  });

  it("the pop-up's close button has a name, and the pop-up sits above the bottom bar on phones", () => {
    expect(read("src/modules/card/components/SmartEngagementPopup.tsx")).toMatch(/onClick=\{dismiss\}\s+aria-label="Close"/);
    expect(read("src/index.css")).toContain("body:has([data-sticky-bar]) .card-engagement-popup");
    expect(read("src/modules/card/components/StickyActionBar.tsx")).toContain("data-sticky-bar");
  });

  it("the phone editor can remove a section, like the desktop list", () => {
    expect(read("src/modules/card/pages/CardBuilder.tsx")).toContain("Remove this section");
  });

  it("AI Write Copy is a draft the pro chooses to use, and the card assistant can be closed by name", () => {
    const state = read("src/hooks/useCardBuilderState.ts");
    expect(state).not.toContain("It will appear on your published card");
    const builder = read("src/modules/card/pages/CardBuilder.tsx");
    expect(builder).toContain("Use as tagline");
    expect(builder).toContain("Use as About");
    expect(builder.match(/\{aiDraftEl\}/g)?.length).toBe(2);
    expect(read("src/modules/card/components/CardAssistant.tsx")).toContain('aria-label="Close card assistant"');
  });

  it("a tap on the bottom bar is counted once, by the card", () => {
    const bar = read("src/modules/card/components/StickyActionBar.tsx");
    expect(bar).not.toContain("analytics_events");
    expect(bar).toContain('onCtaClick(actionId, "sticky_bar")');
    expect(read("src/modules/public/pages/PublicCard.tsx")).toContain("meta_json: source ? { cta, source } : { cta }");
  });
});
