import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { CARD_TEMPLATES_V2, buildTemplateLook, type WholeCardTemplate } from "@/lib/cardTemplates";
import { resolveThemeFromJson } from "@/lib/cardTokens";
import { DEFAULT_SECTIONS } from "@/hooks/useCard";
import { SKIN_OF_TEMPLATE, skinLook } from "@/lib/cardSkins";
import CardSkin from "@/modules/card/skins/CardSkin";
import {
  TRUST_MIN_JOBS, TRUST_MIN_REVIEWS, approvedDocumentPathOk, cleanRegistryUrl, cleanTrustFields, documentPathOk, planHasTrust, trustPlanAllowed, trustStatus, trustTiles,
  type CardTrust,
} from "@/lib/trust";
import { trustFileProblem } from "@/lib/trustUpload";
import { eventAllowed } from "../../supabase/functions/_shared/push/rules";

/**
 * The Trust panel (owner's rules, 2027-01-01): paid plans only, private documents, admin-only review,
 * a tile only when it is true today, customer reviews and confirmed customer bookings only, and the
 * pro is told of every decision.
 */
const SERVER = readFileSync("supabase/functions/trust/index.ts", "utf8");
const SQL = readFileSync("drizzle/migrations/0050_trust_panel.sql", "utf8");
const REGISTRY_SQL = readFileSync("drizzle/migrations/0055_trust_registry_and_stamped_copies.sql", "utf8") + readFileSync("drizzle/migrations/0056_fix_trust_approved_path_pattern.sql", "utf8");
const TODAY = "2027-01-10";
const ME = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222";
const DOC = "33333333-3333-4333-8333-333333333333";

let plan = "growth";
let items: any[] = [];
const trustMutate = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/usePlanLimits", () => ({ usePlanLimits: () => ({ planKey: plan }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "11111111-1111-4111-8111-111111111111" } }) }));
vi.mock("@/hooks/useTrust", () => ({
  useMyTrustItems: (enabled = true) => ({ data: enabled ? items : undefined, isLoading: false, isError: false }),
  useTrustMutation: () => ({ mutate: trustMutate, mutateAsync: vi.fn(), isPending: false }),
  ownDocumentUrl: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import TrustSettings from "@/modules/trust/components/TrustSettings";
import TrustSectionRow from "@/modules/trust/components/TrustSectionRow";

class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
beforeEach(() => { cleanup(); plan = "growth"; items = []; trustMutate.mockClear(); });

describe("paid plans only", () => {
  it("requires the pro to turn on sharing of their stamped copy and warns that the whole document is public", () => {
    items = [{ id: "example", kind: "licence", status: "checked", issuer: "Example Board", expires_on: null, document_path: "private.pdf", approved_document_path: "stamped.pdf", share_document: false }];
    render(<MemoryRouter><TrustSettings /></MemoryRouter>);
    const sharing = screen.getByRole("switch", { name: "Let visitors view my approved licence document" });
    expect(sharing).not.toBeChecked();
    expect(screen.getByText(/Shares the whole stamped copy/)).toHaveTextContent("names, addresses and licence or policy numbers");
    fireEvent.click(sharing);
    expect(trustMutate).toHaveBeenCalledWith({ action: "share_document", kind: "licence", share: true }, expect.any(Object));
  });
  it("creates the missing stamped copy when a legacy approval is shared", () => {
    items = [{ id: "example", kind: "licence", status: "checked", issuer: "Example Board", expires_on: null, document_path: "private.pdf" }];
    render(<MemoryRouter><TrustSettings /></MemoryRouter>);
    const sharing = screen.getByRole("switch", { name: "Let visitors view my approved licence document" });
    expect(sharing).toBeEnabled();
    expect(screen.getByText("Turning this on creates a stamped copy from your approved document.")).toBeVisible();
    fireEvent.click(sharing);
    expect(trustMutate).toHaveBeenCalledWith({ action: "share_document", kind: "licence", share: true }, expect.any(Object));
    const share = SERVER.slice(SERVER.indexOf("b.action === 'share_document'"), SERVER.indexOf("b.action === 'remove'"));
    expect(share).toContain("stampDocument(new Uint8Array(await original.arrayBuffer()), extension, stampDate)");
    expect(share).toContain("if (newStamp) changes.approved_document_path = approvedPath");
    expect(share).toContain("update.is('approved_document_path', null)");
  });
  it.each([["free", false], ["starter", false], [null, false], ["made-up", false], ["growth", true], ["pro", true], ["pro_plus", true], ["agency", true]])("saved plan %s → %s", (key, allowed) => {
    expect(planHasTrust(key as string | null)).toBe(allowed);
  });
  it("the server works the plan out itself and refuses Free before anything is saved", () => {
    expect(trustPlanAllowed("free")).toBe(false);
    expect(["pro", "ultra", "agency"].every(trustPlanAllowed)).toBe(true);
    const save = SERVER.slice(SERVER.indexOf("b.action === 'save'"));
    expect(save.indexOf("trustPlanAllowed(await effectiveTier(user.id))")).toBeGreaterThan(-1);
    expect(save.indexOf("trustPlanAllowed(await effectiveTier(user.id))")).toBeLessThan(save.indexOf(".upsert("));
    // The plan is never read from the request.
    expect(SERVER).not.toMatch(/b\.(plan|tier)\b/);
  });
  it("a Free account cannot upload a document, and no browser can write a record", () => {
    expect(SQL).toMatch(/paid pros upload to their own folder[\s\S]*my_plan_has_trust\(\)/);
    expect(SQL).toMatch(/my_plan_has_trust[\s\S]*NOT public\.account_is_free_tier\(auth\.uid\(\)\)/);
    expect(SQL).toContain("GRANT SELECT ON public.trust_items TO authenticated;");
    expect(SQL).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE|ALL)[^;]*ON public\.trust_items TO (anon|authenticated)/);
    expect(SQL).not.toMatch(/ON public\.trust_items\s+FOR (INSERT|UPDATE|DELETE|ALL)/);
  });
  it("Free sees Settings > Trust locked with an upgrade prompt and no form", () => {
    plan = "starter";
    const { container } = render(<MemoryRouter><TrustSettings /></MemoryRouter>);
    expect(container.querySelector("[data-trust-locked]")).not.toBeNull();
    expect(container.querySelector("[data-trust-card]")).toBeNull();
    expect(screen.getByRole("link", { name: "See plans" }).getAttribute("href")).toBe("/app/plans");
  });
  it("a paid pro sees both records with their status", () => {
    items = [
      { id: "a", kind: "licence", status: "checked", issuer: "Example Board", region: "Ontario", reference_number: "EX-1", expires_on: null, document_path: "x", show_last3: false, review_reason: null, submitted_at: "" },
      { id: "b", kind: "insurance", status: "needs_changes", issuer: "Example Mutual", policy_type: "Liability", expires_on: "2099-01-01", document_path: "x", show_last3: false, review_reason: "Photo is cut off", submitted_at: "" },
    ];
    const { container } = render(<MemoryRouter><TrustSettings /></MemoryRouter>);
    const status = (kind: string) => container.querySelector(`[data-trust-card="${kind}"] [data-trust-status]`)?.textContent;
    expect(status("licence")).toBe("Checked");
    expect(status("insurance")).toBe("Needs changes");
    expect(container.querySelector('[data-trust-card="insurance"] [role="alert"]')?.textContent).toContain("Photo is cut off");
  });
  it("the editor's Trust row is there on a paid plan, with each status and a link to Settings > Trust, and gone on Free", () => {
    const paid = render(<MemoryRouter><TrustSectionRow premium /></MemoryRouter>).container;
    const row = paid.querySelector("[data-trust-row]")!;
    expect(row.getAttribute("href")).toBe("/app/settings?tab=trust");
    expect(row.textContent).toContain("Licence: Not added · Insurance: Not added");
    cleanup(); plan = "starter";
    expect(render(<MemoryRouter><TrustSectionRow premium /></MemoryRouter>).container.querySelector("[data-trust-row]")).toBeNull();
  });
  it("a downgrade hides the panel and keeps the data: the public answer is nothing for a Free account", () => {
    expect(SQL).toMatch(/get_card_trust[\s\S]*OR public\.account_is_free_tier\(p_user_id\)[\s\S]*THEN NULL/);
    expect(SQL).not.toMatch(/DELETE FROM public\.trust_items/);
  });
});

describe("private documents", () => {
  it("a document must sit in its own pro's folder, under a name the app made", () => {
    expect(documentPathOk(ME, "licence", `${ME}/licence-${DOC}.pdf`)).toBe(true);
    expect(documentPathOk(ME, "licence", `${OTHER}/licence-${DOC}.pdf`)).toBe(false);
    expect(documentPathOk(ME, "insurance", `${ME}/licence-${DOC}.pdf`)).toBe(false);
    expect(documentPathOk(ME, "licence", `${ME}/../${OTHER}/licence-${DOC}.pdf`)).toBe(false);
    expect(documentPathOk(ME, "licence", `${ME}/licence-${DOC}.exe`)).toBe(false);
    expect(documentPathOk(ME, "licence", null)).toBe(false);
  });
  it("only the owner's folder and admins can read; the public has no rule at all", () => {
    const read = /CREATE POLICY "Trust documents: owner and admins read"[\s\S]*?;/.exec(SQL)![0];
    expect(read).toContain("FOR SELECT TO authenticated");
    expect(read).toContain("(storage.foldername(name))[1] = (SELECT auth.uid())::text");
    expect(read).toMatch(/has_role\(\(SELECT auth\.uid\(\)\), 'admin'/);
    const policies = SQL.match(/CREATE POLICY[^;]*storage\.objects[^;]*;/g)!;
    expect(policies).toHaveLength(2);
    for (const p of policies) { expect(p).toContain("TO authenticated"); expect(p).not.toMatch(/TO[^;]*anon/); expect(p).toContain("bucket_id = 'trust-documents'"); }
    expect(SQL).toMatch(/trust_items\s+FOR SELECT TO authenticated\s+USING \(user_id = \(SELECT auth\.uid\(\)\)/);
  });
  it("the server never hands out a public address, only a short signed link, and only after the admin check", () => {
    expect(SERVER).not.toContain("getPublicUrl");
    const doc = SERVER.indexOf("createSignedUrl(path, 300)");
    expect(doc).toBeGreaterThan(SERVER.indexOf("isActiveAdmin(client, user.id, ADMIN_ROLES)"));
  });
  it("takes photos and PDFs up to 10 MB, phone formats included, and nothing else", () => {
    expect(trustFileProblem({ name: "licence.pdf", size: 1000 })).toBeNull();
    expect(trustFileProblem({ name: "IMG_1.HEIC", size: 1000 })).toBeNull();
    expect(trustFileProblem({ name: "photo", type: "image/jpeg", size: 1000 })).toBeNull();
    expect(trustFileProblem({ name: "run.exe", size: 1000 })).toMatch(/file type/);
    expect(trustFileProblem({ name: "logo.svg", size: 1000 })).toMatch(/file type/);
    expect(trustFileProblem({ name: "big.pdf", size: 11 * 1024 * 1024 })).toMatch(/too big/);
    expect(trustFileProblem({ name: "empty.pdf", size: 0 })).toMatch(/empty/);
  });
});

describe("admin-only review", () => {
  it("every admin action is behind the server's admin-or-founder check, which also refuses a suspended admin", () => {
    const gate = SERVER.indexOf("if (!await isActiveAdmin(client, user.id, ADMIN_ROLES)) return json(");
    expect(gate).toBeGreaterThan(-1);
    expect(SERVER).toContain("const ADMIN_ROLES = ['admin', 'founder'];");
    for (const action of ["admin_queue", "admin_history", "admin_document", "admin_decide"]) expect(SERVER.indexOf(`b.action === '${action}'`), action).toBeGreaterThan(gate);
    expect(SERVER.slice(gate, gate + 200)).toContain("403");
  });
  it("the decision itself checks the role again, cannot be called from a browser, and is logged with who made it", () => {
    const fn = SQL.slice(SQL.indexOf("FUNCTION public.trust_decide"), SQL.indexOf("FUNCTION public.send_trust_expiry_reminders"));
    expect(fn).toMatch(/ur\.user_id = p_admin AND ur\.role IN \('admin', 'founder'\)/);
    expect(fn).toContain("public.is_account_suspended(p_admin)");
    expect(fn).toMatch(/INSERT INTO public\.trust_review_log[\s\S]*p_admin/);
    expect(fn).toContain("IF NOT p_approve AND v_reason IS NULL THEN RAISE EXCEPTION 'reason_required'");
    expect(fn).toContain("REVOKE EXECUTE ON FUNCTION public.trust_decide(uuid, uuid, boolean, text) FROM PUBLIC, anon, authenticated;");
  });
  it("only admins read the log", () => {
    const p = /CREATE POLICY "Admins read the trust review log"[\s\S]*?;/.exec(SQL)![0];
    expect(p).not.toContain("user_id =");
    expect(p).toMatch(/has_role\(\(SELECT auth\.uid\(\)\), 'admin'/);
  });
});


describe("registry evidence and stamped approved copies", () => {
  it("accepts only full public http(s) registry addresses", () => {
    expect(cleanRegistryUrl(" https://registry.example/lookup/ABC-123 ")).toBe("https://registry.example/lookup/ABC-123");
    expect(cleanRegistryUrl("http://registry.example/check?id=1")).toBe("http://registry.example/check?id=1");
    expect(cleanRegistryUrl("javascript:alert(1)")).toBeNull();
    expect(cleanRegistryUrl("not a URL")).toBeNull();
    expect(cleanRegistryUrl("")).toBeNull();
  });
  it("allows only a separate approved-copy name in the same pro folder", () => {
    expect(approvedDocumentPathOk(ME, "licence", `${ME}/licence-approved-${DOC}.pdf`)).toBe(true);
    expect(approvedDocumentPathOk(ME, "licence", `${ME}/licence-${DOC}.pdf`)).toBe(false);
    expect(approvedDocumentPathOk(ME, "licence", `${OTHER}/licence-approved-${DOC}.pdf`)).toBe(false);
    expect(approvedDocumentPathOk(ME, "insurance", `${ME}/licence-approved-${DOC}.pdf`)).toBe(false);
  });
  it("requires registry evidence and a stamped copy before the database can approve", () => {
    expect(REGISTRY_SQL).toContain("ADD COLUMN approved_document_path text");
    expect(REGISTRY_SQL).toContain("ADD COLUMN registry_url text");
    expect(REGISTRY_SQL).toContain("RAISE EXCEPTION 'registry_required'");
    expect(REGISTRY_SQL).toContain("RAISE EXCEPTION 'stamp_required'");
    expect(REGISTRY_SQL).toContain("registry_url, details");
    expect(SERVER).toContain("stampDocument(new Uint8Array(await original.arrayBuffer()), extension, today())");
    expect(SERVER.indexOf("stampDocument(new Uint8Array")).toBeLessThan(SERVER.indexOf("client.rpc('trust_decide'"));
    expect(SERVER).toContain("p_registry_url: registryUrl");
    expect(SERVER).toContain("p_approved_document_path: approvedPath");
    expect(SERVER).toContain("item.approved_document_path ? item.approved_document_path : item.document_path");
  });
});

describe("notifications", () => {
  it("the pro is told either way, in the bell and on the phone", () => {
    expect(SQL).toContain("'trust_checked', 'Your ' || v_word || ' is checked'");
    expect(SQL).toContain("'trust_needs_changes', 'Your ' || v_word || ' needs a change'");
    expect(SQL).toMatch(/'trust_needs_changes'[^;]*left\(v_reason, 180\)/);
    for (const type of ["trust_checked", "trust_needs_changes", "trust_expiring_30", "trust_expiring_7", "trust_expired"]) expect(SQL).toContain(`WHEN '${type}' THEN 'account'`);
  });
  it("an account notice is not something the event switches can turn off", () => {
    expect(eventAllowed("account", { new_lead: false, new_booking: false, booking_change: false, new_review: false, new_message: false, news: false })).toBe(true);
  });
  it("reminds 30 and 7 days before expiry, once each, on the hourly check", () => {
    expect(SQL).toMatch(/v_days <= 7 AND t\.reminded_7_on IS NULL/);
    expect(SQL).toMatch(/v_days > 7 AND t\.reminded_30_on IS NULL/);
    expect(SQL).toContain("expires_on <= v_today + 30");
    expect(readFileSync("supabase/functions/push-admin/index.ts", "utf8")).toContain("client.rpc('send_trust_expiry_reminders')");
  });
});

describe("what a record must hold", () => {
  it("a licence needs its number, issuer and province or state; the expiry is optional", () => {
    const ok = cleanTrustFields("licence", { reference_number: " EX-123 ", issuer: "Example Board", region: "Ontario" }, TODAY);
    expect(ok).toEqual({ ok: true, fields: { reference_number: "EX-123", issuer: "Example Board", region: "Ontario", policy_type: null, expires_on: null } });
    expect(cleanTrustFields("licence", { issuer: "Example Board", region: "Ontario" }, TODAY).ok).toBe(false);
    expect(cleanTrustFields("licence", { reference_number: "EX-123", region: "Ontario" }, TODAY).ok).toBe(false);
  });
  it("insurance needs its provider, policy type and expiry", () => {
    expect(cleanTrustFields("insurance", { issuer: "Example Mutual", policy_type: "Liability", expires_on: "2028-03-15" }, TODAY).ok).toBe(true);
    expect(cleanTrustFields("insurance", { issuer: "Example Mutual", policy_type: "Liability" }, TODAY).ok).toBe(false);
  });
  it("a date that has passed, today included, is refused", () => {
    expect(cleanTrustFields("insurance", { issuer: "Example Mutual", policy_type: "Liability", expires_on: TODAY }, TODAY).ok).toBe(false);
    expect(cleanTrustFields("licence", { reference_number: "EX-123", issuer: "Example Board", region: "Ontario", expires_on: "not-a-date" }, TODAY).ok).toBe(false);
  });
});

describe("what the card shows", () => {
  const FULL: CardTrust = { licence: { issuer: "Example Board", region: "Ontario" }, insurance: { valid_through: "2028-03-15" }, reviews: { count: 3, average: 4.7 }, jobs: 5 };
  it("each tile appears only when true; nothing qualifying hides the panel", () => {
    expect(trustTiles(FULL, TODAY).map((t) => t.id)).toEqual(["licence", "insurance", "reviews", "jobs"]);
    expect(trustTiles({}, TODAY)).toEqual([]);
    expect(trustTiles(null, TODAY)).toEqual([]);
    expect(trustTiles([] as any, TODAY)).toEqual([]);
    expect(trustTiles({ insurance: FULL.insurance }, TODAY).map((t) => t.id)).toEqual(["insurance"]);
  });
  it("licence: issuing body and verified by guzzl.pro, never the number; last 3 characters only when the pro turned it on", () => {
    const [off] = trustTiles({ licence: { issuer: "Example Board", region: "Ontario" } }, TODAY);
    expect(off.title).toBe("Licence checked");
    expect(off.lines).toEqual(["Example Board, Ontario", "Verified by guzzl.pro"]);
    const [on] = trustTiles({ licence: { issuer: "Example Board", region: "Ontario", last3: "567" } }, TODAY);
    expect(on.lines).toEqual(["Example Board, Ontario", "Licence ending 567", "Verified by guzzl.pro"]);
    // The server only ever sends three characters, and only with the switch on.
    expect(SQL).toContain("CASE WHEN t.show_last3 AND length(t.reference_number) >= 3 THEN right(t.reference_number, 3) END");
    expect(SQL.slice(SQL.indexOf("FUNCTION public.get_card_trust"), SQL.indexOf("FUNCTION public.trust_decide")).match(/reference_number/g)).toHaveLength(2);
  });
  it("insurance: valid through month and year, and gone the day it expires", () => {
    expect(trustTiles({ insurance: { valid_through: "2028-03-15" } }, TODAY)[0].lines).toEqual(["Valid through March 2028"]);
    expect(trustTiles({ insurance: { valid_through: "2027-01-11" } }, TODAY)).toHaveLength(1);
    expect(trustTiles({ insurance: { valid_through: TODAY } }, TODAY)).toEqual([]);
    expect(SQL).toMatch(/t\.kind = 'insurance' AND t\.status = 'checked'\s+AND t\.expires_on > public\.trust_today\(\)/);
    expect(SQL).toMatch(/t\.kind = 'licence' AND t\.status = 'checked'\s+AND \(t\.expires_on IS NULL OR t\.expires_on > public\.trust_today\(\)\)/);
  });
  it("a record reads Expired from its expiry day, whatever was decided before", () => {
    expect(trustStatus(null, TODAY)).toBe("none");
    expect(trustStatus({ status: "checked", expires_on: "2027-01-11" }, TODAY)).toBe("checked");
    expect(trustStatus({ status: "checked", expires_on: TODAY }, TODAY)).toBe("expired");
    expect(trustStatus({ status: "waiting", expires_on: null }, TODAY)).toBe("waiting");
    expect(trustStatus({ status: "needs_changes", expires_on: "2099-01-01" }, TODAY)).toBe("needs_changes");
  });
  it("review score needs 3 or more and jobs booked 5 or more", () => {
    expect(TRUST_MIN_REVIEWS).toBe(3); expect(TRUST_MIN_JOBS).toBe(5);
    expect(trustTiles({ reviews: { count: 2, average: 5 } }, TODAY)).toEqual([]);
    expect(trustTiles({ reviews: { count: 3, average: 4.666 } }, TODAY)[0]).toMatchObject({ value: "4.7", lines: ["3 customer reviews"] });
    expect(trustTiles({ jobs: 4 }, TODAY)).toEqual([]);
    expect(trustTiles({ jobs: 5 }, TODAY)[0]).toMatchObject({ value: "5", title: "jobs booked", lines: ["Through guzzl.pro"] });
    // The database applies the same two numbers before anything leaves it.
    expect(SQL).toContain(`WHEN count(*) >= ${TRUST_MIN_REVIEWS}`);
    expect(SQL).toContain(`WHEN count(*) >= ${TRUST_MIN_JOBS} THEN count(*)`);
  });
  it("only reviews a customer left count, never a testimonial the pro typed; only confirmed bookings a customer made count", () => {
    expect(SQL).toContain("WHERE r.user_id = p_user_id AND r.from_customer AND r.is_public");
    expect(SQL).toContain("WHERE b.user_id = p_user_id AND b.from_customer AND b.status IN ('confirmed', 'completed')");
  });
});

describe("on the Premium card", () => {
  const PALETTE = { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" };
  const themeOf = (tpl: WholeCardTemplate) => resolveThemeFromJson(null, PALETTE, buildTemplateLook(tpl, {}, { keepColours: false }) as any);
  const sections = DEFAULT_SECTIONS.map((s) => ({ ...s, enabled: ["hero", "about", "services"].includes(s.id), content: s.id === "about" ? { text: "Example about text." } : s.id === "services" ? { items: [{ name: "Example service" }] } : (s as any).content }));
  const tiles = trustTiles({ licence: { issuer: "Example Board", region: "Ontario" }, insurance: { valid_through: "2099-03-15" }, reviews: { count: 3, average: 4.7 }, jobs: 5 });
  const draw = (tpl: WholeCardTemplate, extra: Record<string, any> = {}) =>
    render(<CardSkin theme={themeOf(tpl)} name="Dana Test" city="Thunder Bay" sections={sections as any} actions={[]} {...extra} />).container;
  const marks = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-skin-section]")].map((n) => n.dataset.skinSection);
  const onePerSkin = ["luxe", "aurora", "magazine", "bento", "blueprint", "neon"].map((id) => CARD_TEMPLATES_V2.find((t) => t.id === id)!);

  it.each(onePerSkin.map((t) => [SKIN_OF_TEMPLATE[t.id], t] as const))("%s draws the panel right under the facts, before the pro's sections", (_skin, tpl) => {
    const root = draw(tpl, { trust: tiles });
    const order = marks(root);
    const at = order.indexOf("trust");
    expect(at).toBeGreaterThan(-1);
    expect(order.slice(0, at).every((id) => id === "quick" || id === "facts")).toBe(true);
    // Whatever the template's own top does not draw itself comes after the panel.
    for (const id of ["about", "services"]) if (order.includes(id)) expect(order.indexOf(id), id).toBeGreaterThan(at);
    expect(order[at + 1]).not.toBe("footer");
    expect([...root.querySelectorAll("[data-trust]")].map((n) => (n as HTMLElement).dataset.trust)).toEqual(["licence", "insurance", "reviews", "jobs"]);
    expect(root.querySelector('[data-trust="licence"]')!.textContent).toContain("Verified by guzzl.pro");
  });
  it("hides the whole panel when nothing qualifies, and when the plan has none", () => {
    const tpl = onePerSkin[0];
    expect(marks(draw(tpl, { trust: [] }))).not.toContain("trust");
    cleanup();
    expect(marks(draw(tpl, { trust: null }))).not.toContain("trust");
    cleanup();
    expect(marks(draw(tpl))).not.toContain("trust");
  });
  it("a tile that stopped being true is simply not drawn", () => {
    const root = draw(onePerSkin[1], { trust: trustTiles({ licence: { issuer: "Example Board" }, insurance: { valid_through: "2000-01-01" } }) });
    expect(root.querySelector('[data-trust="licence"]')).not.toBeNull();
    expect(root.querySelector('[data-trust="insurance"]')).toBeNull();
  });
  it("in the editor a paid card with nothing checked yet shows where to add it, and a tap opens Trust settings", () => {
    const open = vi.fn();
    const root = draw(onePerSkin[0], { trust: [], editor: true, onTrust: open });
    expect(root.querySelector('[data-skin-section="trust"] [data-editor-hint]')).not.toBeNull();
    (root.querySelector("[data-trust-open]") as HTMLElement).click();
    expect(open).toHaveBeenCalledTimes(1);
    cleanup();
    // A Free account's preview has no panel and no hint.
    expect(marks(draw(onePerSkin[0], { trust: null, editor: true, onTrust: open }))).not.toContain("trust");
  });
  it("free templates have no Premium design, so no panel", () => {
    for (const tpl of CARD_TEMPLATES_V2.filter((t) => t.tier !== "pro")) expect(skinLook(themeOf(tpl)), tpl.name).toBeNull();
  });
});
