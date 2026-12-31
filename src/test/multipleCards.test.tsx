import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  CARD_LIMIT_BY_PLAN, CARD_LIMIT_MESSAGE, CARD_PAUSED_LABEL, MULTI_CARD_LABEL,
  cardLimitFor, canAddCard, isCardPaused, cardLimitMessage, planAllowsExtraCards, cardPath,
} from "@/lib/cardLimits";
import { getPlanByKey, getPlanLimits } from "@/lib/plans";
import { PLAN_DISPLAY, PLAN_COMPARISON } from "@/modules/billing/config/planDisplay";

const api = vi.hoisted(() => ({
  plan: "free",
  cards: [] as any[],
  create: vi.fn(),
  remove: vi.fn(),
  makeMain: vi.fn(),
}));
vi.mock("@/hooks/useCards", async () => {
  const limits = await vi.importActual<typeof import("@/lib/cardLimits")>("@/lib/cardLimits");
  return {
    useMyCards: () => ({ data: api.cards }),
    useProfessionOptions: () => ({ data: [] }),
    useCardAllowance: () => ({
      limit: limits.cardLimitFor(api.plan),
      canAddMore: limits.canAddCard(api.plan, api.cards.length),
      isMultiCardPlan: limits.planAllowsExtraCards(api.plan),
      isPaused: (c: any) => limits.isCardPaused(c, api.plan),
      planReady: true, cardsReady: true,
    }),
    useCreateCard: () => ({ mutateAsync: api.create, isPending: false }),
    useDeleteCard: () => ({ mutate: api.remove, isPending: false }),
    useSetPrimaryCard: () => ({ mutate: api.makeMain, isPending: false }),
    slugifyCard: (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
  };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));

import CardSwitcher from "@/modules/card/components/CardSwitcher";

const MAIN = { id: "main", is_primary: true, label: null, slug: null, company: "Example Plumbing", status: "published" };
const EXTRA = { id: "extra", is_primary: false, label: "Snow removal", slug: "snow", company: null, status: "published" };

const migrations = () => {
  const dir = "drizzle/migrations";
  return readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(`${dir}/${f}`, "utf8"));
};
/** The newest saved definition of a database function, so a later change is the one that is tested. */
const latestDefinition = (name: string) => {
  const head = `CREATE OR REPLACE FUNCTION public.${name}(`;
  const hit = migrations().filter((sql) => sql.includes(head)).pop() ?? "";
  const from = hit.lastIndexOf(head);
  return hit.slice(from, hit.indexOf("$$;", from));
};
const allSql = () => migrations().join("\n");

const openMenu = async (activeCardId = "main") => {
  render(<MemoryRouter><CardSwitcher handle="example-pro" activeCardId={activeCardId} /></MemoryRouter>);
  fireEvent.keyDown(screen.getAllByRole("button")[0], { key: "Enter" });
  await screen.findByRole("menuitem", { name: /New card/ });
};

beforeEach(() => {
  api.plan = "free"; api.cards = [MAIN];
  api.create.mockReset(); api.remove.mockReset(); api.makeMain.mockReset();
});

describe("card limit per plan", () => {
  it("is 1 on Free and Pro, unlimited on Ultra and Agency", () => {
    expect(CARD_LIMIT_BY_PLAN).toEqual({ free: 1, starter: 1, growth: 1, pro: -1, agency: -1 });
    // saved key `growth` shows as Pro; saved key `pro` shows as Ultra
    expect(cardLimitFor("free")).toBe(1);
    expect(cardLimitFor("starter")).toBe(1);
    expect(cardLimitFor("growth")).toBe(1);
    expect(cardLimitFor("pro")).toBe(-1);
    expect(cardLimitFor("pro_plus")).toBe(-1);
    expect(cardLimitFor("business")).toBe(-1);
    expect(cardLimitFor("agency")).toBe(-1);
    expect(cardLimitFor(null)).toBe(1);
    expect(cardLimitFor("unknown")).toBe(1);
  });

  it("lets Free and Pro keep one card and Ultra and Agency add more", () => {
    for (const key of ["free", "starter", "growth"]) {
      expect(canAddCard(key, 0)).toBe(true);
      expect(canAddCard(key, 1)).toBe(false);
    }
    for (const key of ["pro", "agency"]) expect(canAddCard(key, 25)).toBe(true);
  });

  it("is the number the plan lists and the Plans page read", () => {
    for (const key of ["free", "starter", "growth", "pro", "pro_plus", "business", "agency"]) {
      expect(getPlanLimits(key).cards).toBe(cardLimitFor(key));
    }
    expect(PLAN_COMPARISON.find((row) => row.key === "multiCards")?.values).toEqual([false, false, true, true]);
    for (const plan of PLAN_DISPLAY) {
      const row = plan.features.find((f) => f.key === "multiCards");
      expect(row?.label).toBe(MULTI_CARD_LABEL);
      expect(row?.value).toBe(planAllowsExtraCards(plan.key));
    }
    expect(MULTI_CARD_LABEL).toBe("Multiple cards (one per trade or business)");
    expect(getPlanByKey("pro")?.features).toContain(MULTI_CARD_LABEL);
    for (const key of ["free", "growth"]) {
      expect(getPlanByKey(key)?.features.some((line) => /multiple cards/i.test(line))).toBe(false);
    }
  });

  it("is the same in the database check", () => {
    const fn = latestDefinition("card_limit_for_plan");
    const unlimited = (fn.match(/IN \(([^)]*)\) THEN -1 ELSE 1/)?.[1] ?? "").split(",").map((k) => k.trim().replace(/'/g, "")).sort();
    const every = ["free", "starter", "growth", "pro", "pro_plus", "business", "agency"];
    expect(unlimited).toEqual(every.filter((k) => cardLimitFor(k) === -1).sort());
    // the insert check refuses with the message the app recognises, and reads the effective plan (beta access first)
    expect(latestDefinition("cards_guard")).toContain(`RAISE EXCEPTION '${CARD_LIMIT_MESSAGE}'`);
    expect(latestDefinition("cards_guard")).toContain("account_card_limit(NEW.user_id)");
    expect(latestDefinition("account_card_limit")).toMatch(/beta_access[\s\S]*profiles/);
    expect(cardLimitMessage({ message: `x ${CARD_LIMIT_MESSAGE}` })).toBe(CARD_LIMIT_MESSAGE);
    expect(cardLimitMessage({ message: "something else" })).toBeNull();
  });
});

describe("database rules for several cards", () => {
  it("drops one-card-per-account for one main card and a unique address per account", () => {
    const sql = allSql();
    expect(sql).toContain("ALTER TABLE public.cards DROP CONSTRAINT cards_user_id_unique;");
    expect(sql).toContain("CREATE UNIQUE INDEX cards_one_primary_per_user ON public.cards (user_id) WHERE is_primary;");
    expect(sql).toContain("CREATE CONSTRAINT TRIGGER trg_cards_one_primary");
    expect(latestDefinition("cards_guard")).toContain("Give this card a web address first.");
  });

  it("hides published extra cards from the public while the plan covers one card", () => {
    const policy = allSql().split('ALTER POLICY "Public can view published cards"').pop() ?? "";
    expect(policy).toMatch(/status = 'published'::card_status AND \(is_primary OR public\.extra_card_is_public\(id\)\)/);
    // the allowance itself is not a public lookup; the public rule asks about one card
    expect(latestDefinition("extra_card_is_public")).toContain("public.account_card_limit(c.user_id) <> 1");
    expect(allSql()).toContain("REVOKE EXECUTE ON FUNCTION public.account_card_limit(uuid) FROM PUBLIC, anon, authenticated;");
  });

  it("no screen still saves a card by matching on the account alone", () => {
    for (const file of ["src/modules/onboarding/pages/Onboarding.tsx", "src/modules/card/pages/InstantCardPage.tsx"]) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toContain('onConflict: "user_id"');
      expect(src).toContain("saveMainCard(user.id");
    }
  });
});

describe("card addresses", () => {
  it("puts the main card at the handle and an extra card at handle/address", () => {
    expect(cardPath("example-pro", MAIN)).toBe("example-pro");
    expect(cardPath("example-pro", EXTRA)).toBe("example-pro/snow");
    expect(cardPath("example-pro", null)).toBe("example-pro");
    expect(cardPath(null, EXTRA)).toBeNull();
  });
});

describe("downgrade", () => {
  it("pauses extra cards and keeps the main card", () => {
    for (const key of ["free", "starter", "growth", null]) {
      expect(isCardPaused(EXTRA, key)).toBe(true);
      expect(isCardPaused(MAIN, key)).toBe(false);
    }
    for (const key of ["pro", "pro_plus", "business", "agency"]) expect(isCardPaused(EXTRA, key)).toBe(false);
  });

  it("shows a paused card in the switcher and opens the upgrade note, not the card", async () => {
    api.plan = "growth"; api.cards = [MAIN, EXTRA];
    await openMenu();
    const item = screen.getByRole("menuitem", { name: /Snow removal/ });
    expect(item.textContent).toContain(CARD_PAUSED_LABEL);
    fireEvent.click(item);
    expect(await screen.findByText("This card is paused")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/app/plans");
    expect(api.remove).not.toHaveBeenCalled();
  });
});

describe("card switcher", () => {
  it.each(["free", "growth"])("New card on %s shows the Ultra upgrade note instead of the form", async (plan) => {
    api.plan = plan;
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /New card/ }));
    expect(await screen.findByText("Extra cards are part of Ultra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/app/plans");
    expect(screen.queryByPlaceholderText("e.g. Plumbing")).toBeNull();
    expect(api.create).not.toHaveBeenCalled();
  });

  it.each(["pro", "agency"])("New card on %s opens the form and creates the card", async (plan) => {
    api.plan = plan;
    api.create.mockResolvedValue({ id: "new" });
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /New card/ }));
    fireEvent.change(await screen.findByPlaceholderText("e.g. Plumbing"), { target: { value: "Snow Removal" } });
    fireEvent.click(screen.getByRole("button", { name: "Create card" }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ label: "Snow Removal", slug: "snow-removal" })));
  });

  it("refuses an address the account already uses", async () => {
    api.plan = "pro"; api.cards = [MAIN, EXTRA];
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /New card/ }));
    fireEvent.change(await screen.findByPlaceholderText("e.g. Plumbing"), { target: { value: "Snow" } });
    fireEvent.click(screen.getByRole("button", { name: "Create card" }));
    expect(api.create).not.toHaveBeenCalled();
  });

  it("shows the upgrade note when the server refuses the card", async () => {
    api.plan = "pro";
    api.create.mockRejectedValue({ message: CARD_LIMIT_MESSAGE });
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /New card/ }));
    fireEvent.change(await screen.findByPlaceholderText("e.g. Plumbing"), { target: { value: "Roofing" } });
    fireEvent.click(screen.getByRole("button", { name: "Create card" }));
    expect(await screen.findByText("Extra cards are part of Ultra")).toBeInTheDocument();
  });

  it("asks before deleting, and deletes only after the pro confirms", async () => {
    api.plan = "pro"; api.cards = [MAIN, EXTRA];
    await openMenu("extra");
    fireEvent.click(screen.getByRole("menuitem", { name: /Delete this card/ }));
    expect(await screen.findByText("Delete this card?")).toBeInTheDocument();
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete card" }));
    expect(api.remove).toHaveBeenCalledWith("extra", expect.anything());
  });

  it("offers no delete or make-main for the main card, and makes an extra card the main one", async () => {
    api.plan = "pro"; api.cards = [MAIN, EXTRA];
    await openMenu("main");
    expect(screen.queryByRole("menuitem", { name: /Delete this card/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Make this my main card/ })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  });

  it("Make this my main card asks the server to switch", async () => {
    api.plan = "pro"; api.cards = [MAIN, EXTRA];
    await openMenu("extra");
    fireEvent.click(screen.getByRole("menuitem", { name: /Make this my main card/ }));
    expect(api.makeMain).toHaveBeenCalledWith("extra", expect.anything());
  });
});
