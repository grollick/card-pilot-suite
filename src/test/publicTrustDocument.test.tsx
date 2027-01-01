import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { publicDocument } from "../../supabase/functions/trust/publicDocument";
import { trustTiles } from "@/lib/trust";
import CardSkin from "@/modules/card/skins/CardSkin";
import { resolveThemeFromJson } from "@/lib/cardTokens";
import { buildTemplateLook, CARD_TEMPLATES_V2 } from "@/lib/cardTemplates";

const OWNER = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const COPY = `${OWNER}/licence-approved-33333333-3333-4333-8333-333333333333.pdf`;
function client(path: string | null) {
  const sign = vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.com/approved.pdf" } });
  return { rpc: vi.fn().mockResolvedValue({ data: path }), storage: { from: vi.fn(() => ({ createSignedUrl: sign })) }, sign };
}
describe("public approved Trust documents", () => {
  it("signs only a server-approved copy for the requested card, for one minute", async () => {
    const c = client(COPY);
    expect(await publicDocument(c, CARD, "licence")).toEqual({ url: "https://example.com/approved.pdf", pdf: true });
    expect(c.rpc).toHaveBeenCalledWith("get_public_trust_document", { p_card_id: CARD, p_kind: "licence" });
    expect(c.sign).toHaveBeenCalledWith(COPY, 60);
  });
  it.each([null, `${OWNER}/licence-33333333-3333-4333-8333-333333333333.pdf`, COPY.replace("licence", "insurance")])("never signs a denied or original document: %s", async (path) => {
    const c = client(path);
    expect(await publicDocument(c, CARD, "licence")).toBeNull();
    expect(c.sign).not.toHaveBeenCalled();
  });
  it("keeps copies unavailable when storage cannot open them", async () => {
    const c = client(COPY);
    c.sign.mockResolvedValueOnce({ data: null, error: new Error("Missing") });
    expect(await publicDocument(c, CARD, "licence")).toBeNull();
  });
  it("requires consent, checked status, current expiry, a paid active account and the exact live card in the database", () => {
    const sql = readFileSync("drizzle/migrations/0057_trust_public_approved_documents.sql", "utf8");
    const fn = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION public.get_public_trust_document"), sql.indexOf("CREATE OR REPLACE FUNCTION public.get_card_trust"));
    for (const gate of ["c.id = p_card_id", "c.status = 'published'", "c.is_primary OR public.account_card_limit", "NOT public.account_is_free_tier", "NOT public.is_account_suspended", "NOT COALESCE(p.is_demo", "t.status = 'checked' AND t.share_document", "t.expires_on > public.trust_today()", "t.approved_document_path IS NOT NULL", "FROM PUBLIC,anon,authenticated"]) expect(fn).toContain(gate);
    expect(sql).toContain("share_document boolean NOT NULL DEFAULT false");
    expect(readFileSync("supabase/functions/trust/index.ts", "utf8")).toContain("share_document: false, status: 'waiting'");
  });
  it("offers a public click only when the pro explicitly shared a document, including keyboard activation", () => {
    cleanup();
    const template = CARD_TEMPLATES_V2.find((t) => t.id === "luxe")!;
    const theme = resolveThemeFromJson(null, { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" }, buildTemplateLook(template, {}, { keepColours: false }) as any);
    const onOpen = vi.fn();
    const shared = trustTiles({ licence: { issuer: "Example Board", document_shared: true } });
    const view = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={shared} onTrustDocument={onOpen} />);
    fireEvent.click(view.container.querySelector('[role="button"][data-trust="licence"]')!);
    fireEvent.click(screen.getByRole("button", { name: "View approved document" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith("licence");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.rerender(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={trustTiles({ licence: { issuer: "Example Board" } })} onTrustDocument={onOpen} />);
    fireEvent.click(view.container.querySelector('[role="button"][data-trust="licence"]')!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View approved document" })).not.toBeInTheDocument();
    expect(screen.queryByText("Let customers view your approved document")).not.toBeInTheDocument();
    cleanup();
  });
  it("lets the signed-in owner open an unshared document without making it public", () => {
    cleanup();
    const template = CARD_TEMPLATES_V2.find((t) => t.id === "luxe")!;
    const theme = resolveThemeFromJson(null, { primary: "#4361ee", secondary: "#6b7280", accent: "#7c3aed", background: "#ffffff" }, buildTemplateLook(template, {}, { keepColours: false }) as any);
    const onOpen = vi.fn();
    const view = render(<CardSkin theme={theme} name="Example Pro" sections={[]} actions={[]} trust={trustTiles({ licence: { issuer: "Example Board" } })} trustDocumentOwner onTrustDocument={onOpen} />);
    fireEvent.click(view.container.querySelector('[role="button"][data-trust="licence"]')!);
    expect(screen.getByText("Let customers view your approved document").getAttribute("href")).toBe("/app/settings?tab=trust");
    fireEvent.click(screen.getByRole("button", { name: "View your licence document" }));
    expect(onOpen).toHaveBeenCalledWith("licence");
    cleanup();
  });
});
