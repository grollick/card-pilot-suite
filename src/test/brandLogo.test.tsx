import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { LOGO_DARK, LOGO_MIN_CONTRAST, LOGO_PLACE_BG, LOGO_WHITE, brandLogoOf, logoContrast, logoReadsOn, mainLogo, pickLogo, pickLogoOnPlate, pickLogoVersion, type BrandLogo } from "@/lib/brandLogoPick";
import { cleanLogoPixels, coverage, hasOwnBacking, hexOf, inkOf, logoBackground, oneColour, removeSolidBackground, trimTransparent, type Pixels, type Rgb } from "@/lib/logoPixels";
import { LOGO_CLEANUP_UPGRADE, planHasLogoCleanup, rowMainLogo } from "@/lib/brandLogo";
import { shareImageUrl, cardShareMeta } from "@/lib/cardShareMeta";
import { MAX_LOGO_BYTES, decodeLogoImage, LOGO_CLEANUP_PROMPT } from "../../supabase/functions/logo-cleanup/rules";

const read = (p: string) => readFileSync(p, "utf8");
const WHITE: Rgb = [255, 255, 255], DARK: Rgb = [11, 18, 32];

/** A picture made by a function of x and y returning [r, g, b, a]. */
function draw(w: number, h: number, at: (x: number, y: number) => [number, number, number, number]): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(at(x, y), (y * w + x) * 4);
  return { data, width: w, height: h };
}
const alphaAt = (p: Pixels, x: number, y: number) => p.data[(y * p.width + x) * 4 + 3];
const inSquare = (x: number, y: number) => x >= 12 && x < 28 && y >= 12 && y < 28;
// Sample 1: a blue square logo in a white box.
const whiteBox = draw(40, 40, (x, y) => (inSquare(x, y) ? [30, 64, 175, 255] : [255, 255, 255, 255]));
// Sample 2: the same logo over a "photo" (every edge pixel a different colour).
const onPhoto = draw(40, 40, (x, y) => (inSquare(x, y) ? [30, 64, 175, 255] : [(x * 37 + y * 11) % 256, (x * 5 + y * 53) % 256, (x * 91 + y * 17) % 256, 255]));
// Sample 3: already transparent.
const transparent = draw(40, 40, (x, y) => (inSquare(x, y) ? [30, 64, 175, 255] : [0, 0, 0, 0]));

describe("logo clean-up on pixels", () => {
  it("tells a flat background, a busy one and a see-through one apart", () => {
    expect(logoBackground(whiteBox)).toMatchObject({ kind: "solid" });
    expect(logoBackground(onPhoto)).toEqual({ kind: "busy" });
    expect(logoBackground(transparent)).toEqual({ kind: "transparent" });
  });

  it("removes a white box and keeps the logo, trimmed to its own shape", () => {
    const out = cleanLogoPixels(whiteBox, WHITE, DARK);
    expect(out.background).toBe("solid");
    expect(out.clean).not.toBeNull();
    // 16 px of logo plus a small margin each side, far smaller than the 40 px upload.
    expect(out.clean!.width).toBeLessThan(24);
    expect(out.clean!.width).toBeGreaterThanOrEqual(16);
    expect(alphaAt(out.clean!, 0, 0)).toBe(0);
    const mid = Math.floor(out.clean!.width / 2);
    expect(alphaAt(out.clean!, mid, mid)).toBe(255);
    expect(out.ink).toBe("#1e40af");
  });

  it("also clears the background colour the logo closes in (the middle of a ring, the hole in a letter), so a one-colour copy keeps its shape", () => {
    const ring = draw(40, 40, (x, y) => (x >= 18 && x < 22 && y >= 18 && y < 22 ? [255, 255, 255, 255] : inSquare(x, y) ? [30, 64, 175, 255] : [255, 255, 255, 255]));
    const cut = removeSolidBackground(ring, WHITE);
    expect(alphaAt(cut, 0, 0)).toBe(0);
    expect(alphaAt(cut, 20, 20)).toBe(0);
    expect(alphaAt(cut, 14, 14)).toBe(255);
    const white = cleanLogoPixels(ring, WHITE, DARK).white!;
    const mid = Math.floor(white.width / 2);
    expect(alphaAt(white, mid, mid)).toBe(0);
    expect(alphaAt(white, 2, 2)).toBe(255);
  });

  it("does not thin out a pale part of the logo that sits inside it", () => {
    // A pale yellow dot surrounded by blue: close to white, but it never touches the background.
    const dot = draw(40, 40, (x, y) => (x >= 18 && x < 22 && y >= 18 && y < 22 ? [255, 245, 205, 255] : inSquare(x, y) ? [30, 64, 175, 255] : [255, 255, 255, 255]));
    const cut = removeSolidBackground(dot, WHITE);
    expect(alphaAt(cut, 20, 20)).toBe(255);
    expect([...cut.data.slice((20 * 40 + 20) * 4, (20 * 40 + 20) * 4 + 3)]).toEqual([255, 245, 205]);
  });

  it("softens a blended edge instead of leaving a white fringe", () => {
    const soft = draw(40, 40, (x, y) => (inSquare(x, y) ? [30, 64, 175, 255] : x === 11 && y >= 12 && y < 28 ? [222, 228, 245, 255] : [255, 255, 255, 255]));
    const cut = removeSolidBackground(soft, WHITE);
    const a = alphaAt(cut, 11, 20);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(255);
  });

  it("does not touch a logo that is already see-through, but still makes the white and dark copies", () => {
    const out = cleanLogoPixels(transparent, WHITE, DARK);
    expect(out.background).toBe("transparent");
    expect(out.clean).toBeNull();
    expect(out.white && out.dark).toBeTruthy();
    const mid = Math.floor(out.white!.width / 2), i = (mid * out.white!.width + mid) * 4;
    expect([...out.white!.data.slice(i, i + 4)]).toEqual([255, 255, 255, 255]);
    expect([...out.dark!.data.slice(i, i + 4)]).toEqual([11, 18, 32, 255]);
    expect(alphaAt(out.white!, 0, 0)).toBe(0);
  });

  it("hands a busy background to the server instead of guessing, and accepts the redraw only when it is see-through", () => {
    const first = cleanLogoPixels(onPhoto, WHITE, DARK);
    expect(first).toMatchObject({ background: "busy", clean: null, white: null, dark: null });
    const redrawn = cleanLogoPixels(transparent, WHITE, DARK, { redrawn: true });
    expect(redrawn.clean).not.toBeNull();
    expect(cleanLogoPixels(onPhoto, WHITE, DARK, { redrawn: true }).clean).toBeNull();
  });

  it("cuts the detail out of a filled badge rather than making a blank block", () => {
    // A blue badge filling its box with a white letter bar in it.
    const badge = draw(40, 40, (x, y) => (x >= 16 && x < 24 && y >= 8 && y < 32 ? [255, 255, 255, 255] : [30, 64, 175, 255]));
    expect(coverage(badge)).toBeGreaterThan(0.6);
    const white = oneColour(badge, WHITE);
    expect(alphaAt(white, 2, 2)).toBe(255);
    expect(alphaAt(white, 20, 20)).toBe(0);
  });

  it("measures the logo's own colour and whether it has its own backing", () => {
    expect(hexOf(inkOf(transparent)!)).toBe("#1e40af");
    expect(inkOf(draw(4, 4, () => [0, 0, 0, 0]))).toBeNull();
    expect(hasOwnBacking(whiteBox)).toBe(true);
    expect(hasOwnBacking(transparent)).toBe(false);
    expect(trimTransparent(draw(4, 4, () => [0, 0, 0, 0]))).toBeNull();
  });

  it("gives up cleanly on a blank picture", () => {
    const blank = draw(20, 20, () => [255, 255, 255, 255]);
    expect(cleanLogoPixels(blank, WHITE, DARK)).toMatchObject({ clean: null, white: null, dark: null });
  });
});

describe("which logo copy is drawn where", () => {
  const U = "https://x.supabase.co/storage/v1/object/public/card-assets/u1/brand";
  const navy: BrandLogo = { original: `${U}/logo.png`, clean: `${U}/c.png`, white: `${U}/w.png`, dark: `${U}/d.png`, ink: "#1e3a8a", has_background: false };
  const pale: BrandLogo = { ...navy, ink: "#f1f5f9" };

  it("keeps the pro's own logo wherever it reads (3:1 or better)", () => {
    expect(logoContrast(navy.ink!, "#ffffff")).toBeGreaterThanOrEqual(LOGO_MIN_CONTRAST);
    expect(pickLogoVersion(navy, LOGO_PLACE_BG.invoice)?.version).toBe("clean");
    expect(pickLogoVersion(pale, LOGO_PLACE_BG.darkTop)?.version).toBe("clean");
  });
  it("switches to white on dark and to dark on white only when the logo is hard to see there, by measured contrast", () => {
    expect(logoContrast(navy.ink!, LOGO_PLACE_BG.darkTop)).toBeLessThan(LOGO_MIN_CONTRAST);
    expect(pickLogo(navy, LOGO_PLACE_BG.darkTop)).toBe(navy.white);
    expect(pickLogo(pale, LOGO_PLACE_BG.email)).toBe(pale.dark);
    expect(pickLogo(pale, LOGO_PLACE_BG.invoice)).toBe(pale.dark);
    // A mid-grey logo on mid-grey: whichever one-colour copy contrasts more.
    const grey: BrandLogo = { ...navy, ink: "#808080" };
    const on = "#7a7a7a";
    expect(pickLogoVersion(grey, on)?.version).toBe(logoContrast(LOGO_WHITE, on) > logoContrast(LOGO_DARK, on) ? "white" : "dark");
  });
  it("uses the upload as it is when there are no copies (Free), when a copy is switched off, or when the logo has its own backing", () => {
    const free: BrandLogo = { original: navy.original, ink: "#1e3a8a", has_background: false };
    expect(pickLogo(free, LOGO_PLACE_BG.darkTop)).toBe(navy.original);
    // With the white copy switched off, the dark copy is no better on a dark top, so the pro's own logo stays.
    expect(pickLogo({ ...navy, white: null }, LOGO_PLACE_BG.darkTop)).toBe(navy.clean);
    expect(pickLogo({ ...navy, white: null, dark: null }, LOGO_PLACE_BG.darkTop)).toBe(navy.clean);
    expect(pickLogo({ ...navy, clean: null, has_background: true }, LOGO_PLACE_BG.darkTop)).toBe(navy.original);
    expect(pickLogo({ ...navy, ink: null }, LOGO_PLACE_BG.darkTop)).toBe(navy.clean);
    expect(pickLogo(null, "#ffffff")).toBeNull();
    expect(mainLogo({ original: navy.original })).toBe(navy.original);
  });
  it("reads only https addresses from the database answer", () => {
    expect(brandLogoOf({ original: "javascript:alert(1)" })).toBeNull();
    expect(brandLogoOf({ original: navy.original, white: "http://x/w.png", ink: "red" })).toEqual({ original: navy.original, clean: null, white: null, dark: null, ink: null, has_background: false });
    expect(brandLogoOf(null)).toBeNull();
  });
  it("is the same code in the app and on the server", () => {
    expect(read("supabase/functions/_shared/brandLogoPick.ts")).toBe(read("src/lib/brandLogoPick.ts"));
  });
});

describe("one brand logo, everywhere", () => {
  const sql = read("drizzle/migrations/0063_brand_logos.sql");
  it("keeps the original, gates the copies to paid plans and only takes pictures from the pro's own folder", () => {
    expect(sql).toContain("original_url text NOT NULL");
    expect(sql).toContain("public.account_is_free_tier(NEW.user_id)");
    expect(sql).toContain("card-assets/' || p_user_id::text || '/");
    expect(sql).toContain("auth.uid() = user_id");
    // What others may read goes through one function that applies the plan and the pro's choices.
    expect(sql).toContain("'white', CASE WHEN paid.yes AND b.use_white THEN b.white_url END");
    expect(sql).not.toMatch(/GRANT SELECT[^;]*brand_logos[^;]*anon/);
  });
  it("keeps the older logo spots in step without touching a card's own logo or a client's workspace logo", () => {
    expect(sql).toContain("COALESCE(c.theme_json->>'logo_own', 'false') <> 'true'");
    expect(sql).toContain("UPDATE public.businesses SET logo_url = v_new");
    expect(sql).toContain("UPDATE public.brand_kits SET logo_url = v_new");
    expect(sql).toContain("(logo_url IS NULL OR logo_url IS NOT DISTINCT FROM v_old)");
    // Carried over from whichever existed: main card, then brand kit, then listing.
    expect(sql).toMatch(/INSERT INTO public\.brand_logos[\s\S]*ON CONFLICT \(user_id\) DO NOTHING/);
  });
  it("is limited to paid plans in the app too, with a plain upgrade hint on Free", () => {
    expect(planHasLogoCleanup("starter")).toBe(false);
    expect(planHasLogoCleanup("free")).toBe(false);
    expect(planHasLogoCleanup(null)).toBe(false);
    for (const key of ["growth", "pro", "pro_plus", "business", "agency"]) expect(planHasLogoCleanup(key)).toBe(true);
    expect(LOGO_CLEANUP_UPGRADE).toBe("Clean up my logo automatically");
    expect(read("src/modules/card/components/BrandLogoTools.tsx")).toContain('data-logo-cleanup="locked"');
  });
  it("falls back to the upload when the cleaned copy is switched off", () => {
    expect(rowMainLogo({ original_url: "o", clean_url: "c", use_clean: true })).toBe("c");
    expect(rowMainLogo({ original_url: "o", clean_url: "c", use_clean: false })).toBe("o");
    expect(rowMainLogo({ original_url: "o", clean_url: null, use_clean: true })).toBe("o");
    expect(rowMainLogo(null)).toBeNull();
  });
  it("draws the measured copy in every logo spot on a card and in the QR code", () => {
    for (const f of ["CardTemplateV2.tsx", "CardLogoMark.tsx", "CardHeader.tsx", "CardTemplateHero.tsx"]) expect(read(`src/modules/card/components/${f}`), f).toContain("<LogoImg saved=");
    expect(read("src/modules/card/skins/CardSkin.tsx")).toContain("sk-foot-logo");
    expect(read("src/modules/card/components/QRShareDialog.tsx")).toContain("logoReadsOn(brand, LOGO_PLACE_BG.qr)");
    expect(read("src/modules/public/pages/PublicCard.tsx")).toContain("<BrandLogoProvider brand={cardBrand}>");
    expect(read("src/modules/card/components/CardBuilderPreview.tsx")).toContain("<BrandLogoProvider brand={brandLogo}>");
  });
  it("puts the logo on invoices, estimates, the booking page, emails and the home-screen icon from the server's own lookup", () => {
    expect(read("supabase/functions/invoice-share/index.ts")).toContain("proLogoOnPlate(client, inv.user_id");
    expect(read("supabase/functions/estimate-share/index.ts")).toContain("proLogoOnPlate(client, est.user_id");
    expect(read("supabase/functions/card-manifest/index.ts")).toContain("proLogoFor(db, profile.id as string");
    expect(read("src/modules/public/pages/PublicBooking.tsx")).toContain("pickLogoOnPlate(brandLogo)");
    const managed = read("supabase/functions/_shared/transactional-email-templates/send-managed.ts");
    // A caller can never supply the picture's address, and system notices never carry a pro's logo.
    expect(managed).toContain("const { proLogoUrl: _ignored, proLogoPlate: _ignoredPlate, ...safeData }");
    expect(managed).toContain("!SYSTEM_REPLY_TEMPLATES.has(templateName)");
    for (const t of ["estimate-sent", "invoice-sent", "booking-confirmation", "booking-confirmed", "booking-cancelled", "review-request", "pro-message"]) {
      expect(read(`supabase/functions/_shared/transactional-email-templates/${t}.tsx`), t).toContain("<ProLogo url={proLogoUrl}");
    }
    expect(read("supabase/functions/_shared/brandLogoServer.ts")).toContain("/storage/v1/object/public/card-assets/${userId}/");
  });
  it("uses the logo as the link preview picture only when there is no cover or profile photo, shown whole", () => {
    const logo = "https://x.supabase.co/storage/v1/object/public/card-assets/u1/brand/logo-1.png";
    expect(shareImageUrl(logo, "contain")).toContain("resize=contain");
    expect(shareImageUrl(logo.replace(".png", ".svg"), "contain")).toBeNull();
    const row = { handle: "example-pro", name: "Example Pro", logo_url: logo };
    expect(cardShareMeta(row as any)?.image).toContain("resize=contain");
    expect(cardShareMeta({ ...row, photo_url: "https://x.supabase.co/storage/v1/object/public/card-assets/u1/me.jpg" } as any)?.image).toContain("me.jpg");
    expect(read("drizzle/migrations/0064_brand_logo_share_list_and_policies.sql")).toContain("updated_at timestamptz, logo_url text)");
  });
});

describe("logo clean-up on the server", () => {
  const fn = read("supabase/functions/logo-cleanup/index.ts");
  it("is for signed-in pros on a paid plan, counts against the AI allowance and never takes an address to fetch", () => {
    expect(fn).toContain("getUserId(req)");
    expect(fn).toContain("checkAiAccess(userId, { minTier: 'pro' })");
    expect(fn).toContain("isAccountSuspended(db, userId)");
    expect(fn).not.toMatch(/fetch\(/);
    expect(fn).toContain("background: 'transparent'");
    expect(LOGO_CLEANUP_PROMPT).toContain("Keep the logo exactly as it is");
  });
  it("answers ok:false instead of failing, so the upload carries on with the original", () => {
    expect(fn).toContain("return json({ ok: false, message: `The automatic clean-up isn't available right now. ${KEPT}` })");
    expect(read("src/lib/logoCleanup.ts")).toContain("used exactly as you uploaded it");
  });
  it("only accepts a real PNG, JPG or WebP within the size limit", () => {
    const png = "data:image/png;base64," + btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4));
    expect(decodeLogoImage(png)?.type).toBe("image/png");
    expect(decodeLogoImage("data:image/png;base64," + btoa("not a picture"))).toBeNull();
    expect(decodeLogoImage("https://example.com/logo.png")).toBeNull();
    expect(decodeLogoImage("data:image/svg+xml;base64,PHN2Zy8+")).toBeNull();
    expect(MAX_LOGO_BYTES).toBe(4 * 1024 * 1024);
  });
});

describe("what the live check found", () => {
  it("reads the redrawn logo without fetching it, because the page is not allowed to fetch inline data", () => {
    const src = read("src/lib/logoCleanup.ts");
    expect(src).toContain("blobOfDataUrl(data.image)");
    expect(src).not.toMatch(/fetch\(data/);
    expect(read("index.html")).not.toMatch(/connect-src[^;]*data:/);
  });
  it("forgets the copies of the logo before it as soon as a new logo is uploaded", () => {
    const src = read("src/modules/card/components/BrandLogoTools.tsx");
    expect(src).toContain("qc.invalidateQueries({ queryKey: brandLogoRowKey(userId) })");
    expect(src).toContain("qc.invalidateQueries({ queryKey: brandLogoKey(userId) })");
  });
  it("shows a pale logo on dark squares in the preview, so it can be seen", () => {
    expect(read("src/modules/card/components/BrandLogoTools.tsx")).toContain("logoContrast(ink, \"#ffffff\") < LOGO_MIN_CONTRAST ? DARK_CHECKER : CHECKER");
  });
});

describe("a logo on its own small backing (booking page, invoice, estimate, email)", () => {
  const U = "https://x.supabase.co/storage/v1/object/public/card-assets/u1/brand";
  // The owner's real case: a pale logo made for dark cards, as uploaded, with no copies yet.
  const pale: BrandLogo = { original: `${U}/logo.png`, ink: "#f0f7ff", has_background: false };
  it("puts a pale logo with no dark copy on a dark backing, where it can be seen", () => {
    expect(logoContrast(pale.ink!, "#ffffff")).toBeLessThan(LOGO_MIN_CONTRAST);
    expect(pickLogoOnPlate(pale)).toEqual({ url: pale.original, plate: LOGO_DARK, version: "original" });
  });
  it("uses the dark copy on white once the pro has one", () => {
    expect(pickLogoOnPlate({ ...pale, dark: `${U}/d.png` })).toEqual({ url: `${U}/d.png`, plate: LOGO_WHITE, version: "dark" });
  });
  it("keeps white for a logo that reads on white, one with its own backing, and one never measured", () => {
    expect(pickLogoOnPlate({ ...pale, ink: "#1e3a8a" })?.plate).toBe(LOGO_WHITE);
    expect(pickLogoOnPlate({ ...pale, has_background: true })?.plate).toBe(LOGO_WHITE);
    expect(pickLogoOnPlate({ ...pale, ink: null })?.plate).toBe(LOGO_WHITE);
    expect(pickLogoOnPlate(null)).toBeNull();
  });
  it("leaves the logo out of a QR code or home-screen icon when no copy would be seen on it", () => {
    expect(logoReadsOn(pale, LOGO_PLACE_BG.qr)).toBeNull();
    expect(logoReadsOn({ ...pale, dark: `${U}/d.png` }, LOGO_PLACE_BG.qr)).toBe(`${U}/d.png`);
    expect(logoReadsOn({ ...pale, ink: "#1e3a8a" }, LOGO_PLACE_BG.qr)).toBe(pale.original);
    expect(logoReadsOn(pale, LOGO_PLACE_BG.darkTop)).toBe(pale.original);
    expect(read("supabase/functions/card-manifest/index.ts")).toContain("mustRead: true");
  });
  it("sends the backing with the logo from the server and draws it on the pages and in emails", () => {
    expect(read("supabase/functions/_shared/invoice-share/logic.ts")).toContain("logo_plate: business.logo_url ? business.logo_plate ?? null : null");
    expect(read("supabase/functions/estimate-share/logic.ts")).toContain("logo_plate: business.logo_url ? business.logo_plate ?? null : null");
    expect(read("supabase/functions/_shared/transactional-email-templates/send-managed.ts")).toContain("proLogoPlate: proLogo.plate");
    expect(read("supabase/functions/_shared/transactional-email-templates/pro-logo.tsx")).toContain("backgroundColor: plate as string");
    for (const page of ["PublicBooking", "PublicInvoicePage", "PublicEstimatePage"]) expect(read(`src/modules/public/pages/${page}.tsx`), page).toContain("backgroundColor:");
  });
  it("does not let an example listing take its owner's logo", () => {
    const sql = read("drizzle/migrations/0066_brand_logo_sync_skips_demo_listings.sql");
    expect(sql).toContain("AND NOT COALESCE(is_demo, false)");
    expect(sql).toContain("(SELECT count(*) FROM public.organizations o WHERE o.created_by = v_user) = 1");
  });
});
