import { supabase } from "@/integrations/supabase/client";
import { tierOf } from "@/lib/planTiers";
import { uploadCardLogo, uploadLogoVersion } from "@/lib/logoUpload";
import { measureLogo, type LogoCleanup } from "@/lib/logoCleanup";
import { brandLogoOf, type BrandLogo } from "@/lib/brandLogoPick";

/**
 * A pro's one brand logo (table brand_logos). This file is the only place the app saves it. The upload is
 * always kept as it was; the cleaned, white and dark copies are extras on paid plans that the pro can
 * switch on and off one by one. The database keeps the older logo spots (cards without their own logo, the
 * marketplace listing, the brand kit, the pro's workspace) matching, so nothing here writes those.
 */
export { pickLogo, pickLogoVersion, pickLogoOnPlate, logoReadsOn, mainLogo, brandLogoOf, logoContrast, LOGO_PLACE_BG, LOGO_MIN_CONTRAST, LOGO_WHITE, LOGO_DARK } from "@/lib/brandLogoPick";
export type { BrandLogo, LogoVersion } from "@/lib/brandLogoPick";

export const LOGO_CLEANUP_UPGRADE = "Clean up my logo automatically";
export const LOGO_CLEANUP_UPGRADE_NOTE = "Removes the background and makes white and dark versions. Part of Pro, Ultra and Agency.";
/** Automatic clean-up is part of every paid plan (aliases included). */
export const planHasLogoCleanup = (planKey?: string | null): boolean => tierOf(planKey) !== "free";

export interface BrandLogoRow {
  user_id: string; original_url: string;
  clean_url: string | null; white_url: string | null; dark_url: string | null;
  use_clean: boolean; use_white: boolean; use_dark: boolean;
  ink: string | null; has_background: boolean;
}
const table = () => (supabase as any).from("brand_logos");
const COLUMNS = "user_id, original_url, clean_url, white_url, dark_url, use_clean, use_white, use_dark, ink, has_background";

/** The signed-in pro's own brand logo record; null when they have none. */
export async function readBrandLogoRow(userId: string): Promise<BrandLogoRow | null> {
  const { data, error } = await table().select(COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return (data as BrandLogoRow | null) ?? null;
}

/** What anyone may see of a pro's brand logo (plan and the pro's choices already applied by the database). */
export async function readPublicBrandLogo(userId: string): Promise<BrandLogo | null> {
  const { data, error } = await (supabase as any).rpc("get_brand_logo", { p_user_id: userId });
  if (error) return null;
  return brandLogoOf(data);
}

/** The one logo the record stands for where only one picture fits. */
export const rowMainLogo = (row: Pick<BrandLogoRow, "original_url" | "clean_url" | "use_clean"> | null | undefined): string | null =>
  row ? (row.use_clean && row.clean_url ? row.clean_url : row.original_url) : null;

/** A dated file name, so a new upload or a new clean-up never replaces the one before it. */
const stampNow = (kind: string) => `brand/${kind}-${Date.now().toString(36)}`;

/**
 * Saves a newly uploaded logo as the brand logo, exactly as uploaded. Copies made from the logo before it are
 * dropped from the record (their files stay in the pro's folder). `saved` is false when the picture stored but
 * the record did not, so the caller can still put the picture on the card.
 */
export async function saveBrandLogo(file: File, userId: string): Promise<{ url: string; saved: boolean }> {
  const url = await uploadCardLogo(file, userId, stampNow("logo"));
  try {
    const measured = await measureLogo(file);
    const { error } = await table().upsert({
      user_id: userId, original_url: url, clean_url: null, white_url: null, dark_url: null,
      use_clean: true, use_white: true, use_dark: true, ink: measured.ink, has_background: measured.hasBackground,
    }, { onConflict: "user_id" });
    if (error) throw error;
    return { url, saved: true };
  } catch (err) {
    console.warn("Brand logo record not saved", err);
    return { url, saved: false };
  }
}

/** Stores the copies a clean-up made and switches on the ones the pro kept. */
export async function saveLogoVersions(userId: string, cleaned: LogoCleanup, use: { clean: boolean; white: boolean; dark: boolean }): Promise<BrandLogoRow> {
  const stamp = stampNow("copy");
  const put = (blob: Blob | null, kind: string) => (blob ? uploadLogoVersion(blob, userId, `${stamp}-${kind}`) : Promise.resolve(null));
  const [clean_url, white_url, dark_url] = await Promise.all([put(cleaned.clean, "clean"), put(cleaned.white, "white"), put(cleaned.dark, "dark")]);
  const { data, error } = await table().update({
    clean_url, white_url, dark_url, use_clean: use.clean, use_white: use.white, use_dark: use.dark,
    // The drawn colour of the cleaned logo; the upload's own when there was no background to remove.
    ink: cleaned.ink ?? cleaned.original.ink,
    has_background: cleaned.original.hasBackground,
  }).eq("user_id", userId).select(COLUMNS).single();
  if (error) throw new Error(error.message || "The cleaned logo didn't save. Try again.");
  return data as BrandLogoRow;
}

/** Switches a copy on or off. Nothing is deleted, so every choice can be undone. */
export async function setLogoVersionUse(userId: string, use: Partial<{ clean: boolean; white: boolean; dark: boolean }>): Promise<BrandLogoRow> {
  const patch: Record<string, boolean> = {};
  if (use.clean !== undefined) patch.use_clean = use.clean;
  if (use.white !== undefined) patch.use_white = use.white;
  if (use.dark !== undefined) patch.use_dark = use.dark;
  const { data, error } = await table().update(patch).eq("user_id", userId).select(COLUMNS).single();
  if (error) throw new Error(error.message || "That didn't save. Try again.");
  return data as BrandLogoRow;
}

/** Takes the brand logo off everything that follows it. The files stay in the pro's folder. */
export async function removeBrandLogo(userId: string): Promise<void> {
  const { error } = await table().delete().eq("user_id", userId);
  if (error) throw new Error(error.message || "The logo wasn't removed. Try again.");
}
