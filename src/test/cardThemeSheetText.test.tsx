import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/pointerLocks", () => ({ clearPointerLocksSoon: () => {}, clearPointerLocks: () => {} }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => {
  const answer = { data: [], error: null, count: 0 };
  const chain: any = new Proxy(function () {}, {
    get: (_t, prop) => (prop === "then" ? (resolve: any) => resolve(answer) : chain),
    apply: () => chain,
  });
  return { supabase: chain };
});

// The sliders measure themselves; this test environment has nothing to measure with.
(globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

import CardThemeEditor from "@/modules/card/components/CardThemeEditor";

describe("Full Theme Editor: text", () => {
  beforeEach(() => cleanup());
  const FONTS = { primary: "Fraunces", secondary: "Inter", nameScale: 1.2, nameFontWeight: 800 };
  const open = () => {
    const onSave = vi.fn();
    const onOpenChange = vi.fn();
    render(<CardThemeEditor open onOpenChange={onOpenChange} currentOverrides={{ fonts: FONTS as any }} onSave={onSave} textDefaults={{ primary: "Fraunces", secondary: "Inter" }} />);
    return { onSave, onOpenChange };
  };

  it("says Done, not Apply Theme, and leaves the card in view on desktop", () => {
    open();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(screen.queryByText("Apply Theme")).toBeNull();
    // The layer behind the sheet is clear from tablet width up.
    const layer = [...document.querySelectorAll<HTMLElement>(".fixed.inset-0")].find((n) => n.className.includes("bg-black/80"));
    expect(layer?.className).toContain("md:bg-transparent");
  });

  it("keeps the changes however the sheet is closed, and its Type tab is the same Text panel with the same values", () => {
    const { onSave, onOpenChange } = open();
    const tab = screen.getByRole("tab", { name: /Type/ });
    fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
    const panel = document.querySelector<HTMLElement>("[data-text-panel]")!;
    expect(panel).not.toBeNull();
    expect(panel.querySelector('[data-text-size-value="name"]')!.textContent).toBe("120%");
    expect(panel.querySelector('[data-text-font="heading"]')!.textContent).toContain("Template default (Fraunces)");
    // No second set of pixel size sliders beside it.
    expect(document.body.textContent).not.toContain("Live Preview");

    fireEvent.click(panel.querySelector('[data-text-size="name-XL"]')!);
    expect(panel.querySelector('[data-text-size-value="name"]')!.textContent).toBe("140%");
    // Closing with Escape saves, the same as Done.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onSave).toHaveBeenCalled();
    expect(onSave.mock.calls[0][0].fonts).toMatchObject({ primary: "Fraunces", secondary: "Inter", nameScale: 1.4, nameFontWeight: 800 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
  it("Done with no edits saves no theme fields", () => {
    const { onSave } = open();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("Undo then Redo restores a colour preset, and Done saves only the palette", async () => {
    const { onSave } = open();
    fireEvent.click(screen.getByRole("button", { name: "Carbon" }));
    const undo = screen.getByRole("button", { name: "Undo" });
    await waitFor(() => expect(undo).toBeEnabled());
    fireEvent.click(undo);
    const redo = screen.getByRole("button", { name: "Redo" });
    await waitFor(() => expect(redo).toBeEnabled());
    fireEvent.click(redo);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(Object.keys(onSave.mock.calls[0][0])).toEqual(["palette"]);
    expect(onSave.mock.calls[0][0].palette.primary).toBe("#f0f0f0");
  });

  it("opening the sheet never creates a false Undo step", async () => {
    open();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

});
