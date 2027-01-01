import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Briefcase, Car } from "lucide-react";
import { skinMotion } from "@/modules/card/skins/skinMotion";
import CardSkin from "@/modules/card/skins/CardSkin";
import { DEFAULT_SERVICE_ICON, SERVICE_ICON_CHOICES, serviceIcon, serviceIconKey } from "@/lib/serviceIcons";
import { TRUST_CHECKED_NOTE, TRUST_JOBS_NOTE, longDate, trustTiles } from "@/lib/trust";
import { resolveThemeFromJson } from "@/lib/cardTokens";
import { buildTemplateLook, CARD_TEMPLATES_V2 } from "@/lib/cardTemplates";

/** A stand-in for the browser's screen watcher that remembers what it was asked to watch. */
class FakeIO {
  static last: FakeIO | null = null;
  watched: Element[] = [];
  constructor(public cb: (entries: any[]) => void) { FakeIO.last = this; }
  observe(n: Element) { this.watched.push(n); }
  disconnect() { this.watched = []; }
  unobserve() {}
}
const section = (id: string, top: number) => {
  const n = document.createElement("section");
  n.setAttribute("data-skin-section", id);
  n.getBoundingClientRect = () => ({ top, bottom: top + 200, left: 0, right: 300, width: 300, height: 200, x: 0, y: top, toJSON: () => ({}) });
  return n;
};

describe("sections of a Premium card never stay hidden", () => {
  let root: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IntersectionObserver", FakeIO);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0) as unknown as number);
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    root = document.createElement("div");
    document.body.appendChild(root);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); root.remove(); });

  it("watches and shows a section that is drawn after the card first appeared (the Trust panel loads late)", async () => {
    root.appendChild(section("facts", 100));
    const stop = skinMotion(root);
    expect(FakeIO.last!.watched).toHaveLength(1);
    const trust = section("trust", 300);
    root.appendChild(trust);
    await act(async () => { await Promise.resolve(); });
    expect(FakeIO.last!.watched).toContain(trust);
    await act(async () => { vi.advanceTimersByTime(20); });
    expect(trust.hasAttribute("data-in")).toBe(true);
    stop();
  });

  it("shows a late section below the fold once it is scrolled to, even if the watcher never reports it", async () => {
    const stop = skinMotion(root);
    let top = 2400;
    const reviews = section("reviews", top);
    reviews.getBoundingClientRect = () => ({ top, bottom: top + 200 } as DOMRect);
    root.appendChild(reviews);
    await act(async () => { await Promise.resolve(); vi.advanceTimersByTime(5000); });
    expect(reviews.hasAttribute("data-in")).toBe(false);
    top = 500;
    window.dispatchEvent(new Event("scroll"));
    await act(async () => { vi.advanceTimersByTime(20); });
    expect(reviews.hasAttribute("data-in")).toBe(true);
    stop();
  });

  it("shows a section that was scrolled past while it was still hidden", async () => {
    const stop = skinMotion(root);
    const projects = section("projects", -900);
    root.appendChild(projects);
    await act(async () => { await Promise.resolve(); vi.advanceTimersByTime(20); });
    expect(projects.hasAttribute("data-in")).toBe(true);
    stop();
    expect(root.hasAttribute("data-reveal")).toBe(false);
  });

  it("never pauses a section's own rise, which would hold it invisible", () => {
    const css = readFileSync("src/modules/card/skins/cardSkins.css", "utf8");
    expect(css).toContain("[data-sk-paused]:not([data-skin-section]) { animation-play-state: paused !important; }");
  });
});

describe("service icons", () => {
  it.each(["Digital Business Card", "Growth Automation", "Priority Digital Support", "Card design", "Carpet cleaning", "Career coaching", "Automatic gate install", "Scarf knitting"])("never gives %s a car", (name) => {
    expect(serviceIcon(name)).not.toBe(Car);
  });
  it.each(["Car detailing pickup", "Auto repair", "Vehicle inspection", "Truck lettering", "Tire change", "Winter tires"])("keeps the car for %s only through a whole car word", (name) => {
    const key = serviceIconKey(name);
    // An earlier, more specific kind of work may win; when nothing else does, these are cars.
    expect(SERVICE_ICON_CHOICES.some((c) => c.key === "car" && c.match!.test(name))).toBe(true);
    expect(key).not.toBeNull();
  });
  it("picks sensible icons for office and digital work", () => {
    const keys = (n: string) => serviceIconKey(n);
    expect(keys("Digital Business Card")).toBe("card");
    expect(keys("Growth Automation")).toBe("automation");
    expect(keys("Priority Digital Support")).toBe("support");
    expect(keys("Website build")).toBe("digital");
    expect(keys("Social media marketing")).toBe("marketing");
    expect(keys("Logo design")).toBe("design");
    expect(keys("Wedding photography")).toBe("photo");
    expect(keys("Legal advice")).toBe("legal");
    expect(keys("Bookkeeping")).toBe("accounting");
    expect(keys("Business consulting")).toBe("consulting");
    expect(keys("Personal training")).toBe("fitness");
    expect(keys("House cleaning")).toBe("clean");
    expect(keys("Lawn care")).toBe("garden");
    expect(keys("Catering")).toBe("food");
    expect(keys("Drain clearing")).toBe("water");
  });
  it("falls back to a neutral icon and lets the pro's pick win", () => {
    expect(DEFAULT_SERVICE_ICON).toBe(Briefcase);
    expect(serviceIcon("Something else entirely")).toBe(Briefcase);
    expect(serviceIcon("Digital Business Card", "", "car")).toBe(Car);
    expect(serviceIcon("Auto repair", "", "not-a-real-key")).toBe(Car);
    expect(serviceIcon("Plain service", "We fix your car")).toBe(Car);
  });
  it("offers the pick in the services editor and draws it on the card", () => {
    expect(readFileSync("src/modules/card/components/SectionEditor.tsx", "utf8")).toContain("<ServiceIconPicker");
    expect(readFileSync("src/modules/card/skins/CardSkin.tsx", "utf8")).toContain("(s as any).icon");
    expect(readFileSync("src/modules/card/skins/CardSkin.tsx", "utf8")).not.toMatch(/\/car\|auto/);
  });
});

describe("Trust tiles open a details sheet", () => {
  afterEach(cleanup);
  const template = CARD_TEMPLATES_V2.find((t) => t.id === "aurora")!;
  const theme = resolveThemeFromJson(null, { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" }, buildTemplateLook(template, {}, { keepColours: false }) as any);
  const FULL = {
    licence: { issuer: "Example Trades Board", region: "Ontario", last3: "567", valid_through: "2028-01-01", checked_on: "2027-01-01" },
    insurance: { valid_through: "2028-03-15", issuer: "Example Mutual", policy_type: "General liability", checked_on: "2026-12-30" },
    reviews: { count: 4, average: 4.8 }, jobs: 7,
  };
  const tiles = trustTiles(FULL, "2027-01-01");
  const reviewsSection = [{ id: "testimonials", enabled: true, content: { testimonials: [{ name: "Example customer", text: "Example words" }] } }];

  it("makes every tile a button", () => {
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={tiles} />);
    expect(container.querySelectorAll('.sk-trust-i[role="button"]')).toHaveLength(4);
  });
  it("lists the licence details, explains what checked means, closes on Escape and gives focus back", () => {
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={tiles} />);
    const tile = container.querySelector<HTMLElement>('[role="button"][data-trust="licence"]')!;
    tile.focus();
    fireEvent.click(tile);
    const sheet = screen.getByRole("dialog");
    expect(sheet.getAttribute("aria-modal")).toBe("true");
    for (const text of ["Example Trades Board", "Ontario", "Ending in 567", "January 2028", "January 1, 2027", TRUST_CHECKED_NOTE]) expect(sheet.textContent).toContain(text);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    // Private by default: no document button and no owner nudge for a visitor.
    expect(sheet.querySelector(".sk-sheet-btn")).toBeNull();
    expect(sheet.querySelector("[data-trust-nudge]")).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(tile);
  });
  it("shows the insurer and policy, and never a number the pro did not choose to show", () => {
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={tiles} />);
    fireEvent.click(container.querySelector('[role="button"][data-trust="insurance"]')!);
    const text = screen.getByRole("dialog").textContent!;
    expect(text).toContain("Example Mutual");
    expect(text).toContain("General liability");
    expect(text).toContain("March 2028");
    expect(text).toContain("December 30, 2026");
    expect(text).not.toContain("Ending in");
  });
  it("explains the jobs figure", () => {
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={tiles} />);
    fireEvent.click(container.querySelector('[role="button"][data-trust="jobs"]')!);
    expect(screen.getByRole("dialog").textContent).toContain(TRUST_JOBS_NOTE);
  });
  it("takes the rating tile to the reviews instead of opening a sheet", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={reviewsSection} actions={[]} trust={tiles} />);
    fireEvent.click(container.querySelector('[role="button"][data-trust="reviews"]')!);
    expect(scroll).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(container.querySelector('[data-skin-section="reviews"]'));
  });
  it("keeps the editor preview as one link to Settings, with no tile buttons", () => {
    const { container } = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={tiles} editor onTrust={() => {}} />);
    expect(container.querySelectorAll('.sk-trust-i[role="button"]')).toHaveLength(0);
  });
  it("formats dates and carries the new details from the database function", () => {
    expect(longDate("2027-01-01")).toBe("January 1, 2027");
    expect(longDate(null)).toBe("");
    const sql = readFileSync("drizzle/migrations/0062_trust_tile_details.sql", "utf8");
    for (const part of ["'checked_on'", "'policy_type'", "t.show_last3 AND", "account_is_free_tier", "t.status = 'checked'"]) expect(sql).toContain(part);
    expect(sql).not.toContain("'reference_number'");
    expect(sql).not.toContain("document_path,");
  });
});

describe("admin screenshot button on a public card", () => {
  it("moves to the top corner, clear of the dock and the assistant button", () => {
    expect(readFileSync("src/index.css", "utf8")).toMatch(/body\[data-public-card\] \[data-floating-camera\] \{[^}]*bottom: auto/);
    expect(readFileSync("src/modules/public/pages/PublicCard.tsx", "utf8")).toContain('setAttribute("data-public-card"');
    expect(readFileSync("src/components/ScreenshotTool.tsx", "utf8")).toContain("data-floating-camera");
  });
});
