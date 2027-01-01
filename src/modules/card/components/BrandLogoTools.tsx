import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Sparkles, Undo2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brandLogoKey, brandLogoRowKey, useBrandLogoRow } from "@/hooks/useBrandLogo";
import { LOGO_CLEANUP_UPGRADE, LOGO_CLEANUP_UPGRADE_NOTE, LOGO_DARK, LOGO_MIN_CONTRAST, logoContrast, planHasLogoCleanup, rowMainLogo, saveLogoVersions, setLogoVersionUse, type BrandLogoRow } from "@/lib/brandLogo";
import { cleanLogo, type LogoCleanup } from "@/lib/logoCleanup";

/**
 * Automatic logo clean-up in the card editor (paid plans): removes the background, makes a white and a dark
 * copy, shows them beside the upload and lets the pro keep or drop each one. The upload is never changed, and
 * every choice can be undone with one tap. On the Free plan there is only a short upgrade hint.
 */
const CHECKER: React.CSSProperties = {
  backgroundColor: "#ffffff",
  backgroundImage: "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
  backgroundSize: "12px 12px", backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};
const DARK_CHECKER: React.CSSProperties = {
  backgroundColor: "#0b1220",
  backgroundImage: "linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)",
  backgroundSize: "12px 12px", backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};
/** The squares behind a logo preview: dark ones for a pale logo, so it can be seen. */
const checkerFor = (ink?: string | null): React.CSSProperties => (ink && logoContrast(ink, "#ffffff") < LOGO_MIN_CONTRAST ? DARK_CHECKER : CHECKER);
const Tile = ({ label, src, style, note }: { label: string; src: string | null; style?: React.CSSProperties; note?: string }) => (
  <figure className="m-0 space-y-1" data-logo-copy={label}>
    <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border border-border p-2" style={style ?? CHECKER}>
      {src ? <img src={src} alt={`${label} logo`} className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-muted-foreground">{note ?? "None"}</span>}
    </div>
    <figcaption className="text-[11px] leading-tight text-muted-foreground">{label}</figcaption>
  </figure>
);

export interface BrandLogoToolsProps {
  userId: string;
  planKey?: string | null;
  /** A logo file picked just now: on a paid plan it is cleaned and offered straight away. */
  fresh?: File | null;
  onFreshDone?: () => void;
  /** The one logo the card should carry after a choice (cleaned or as uploaded). */
  onMainChange: (url: string | null) => void;
}

export default function BrandLogoTools({ userId, planKey, fresh, onFreshDone, onMainChange }: BrandLogoToolsProps) {
  const qc = useQueryClient();
  const paid = planHasLogoCleanup(planKey);
  const { data: row } = useBrandLogoRow(userId);
  const [working, setWorking] = useState(false);
  const [offer, setOffer] = useState<{ cleaned: LogoCleanup; urls: { original: string; clean: string | null; white: string | null; dark: string | null } } | null>(null);
  const [keep, setKeep] = useState({ clean: true, white: true, dark: true });
  const [saving, setSaving] = useState(false);

  const refresh = (next: BrandLogoRow | null) => {
    qc.setQueryData(brandLogoRowKey(userId), next);
    qc.invalidateQueries({ queryKey: brandLogoKey(userId) });
    qc.invalidateQueries({ queryKey: ["public-card"] });
    onMainChange(rowMainLogo(next));
  };

  const run = async (file: Blob, originalUrl: string) => {
    setWorking(true);
    try {
      const cleaned = await cleanLogo(file);
      if (cleaned.problem || !cleaned.white || !cleaned.dark) {
        toast.message(cleaned.problem ?? "This logo is already clean, so it's used as you uploaded it.");
        return;
      }
      const url = (b: Blob | null) => (b ? URL.createObjectURL(b) : null);
      setKeep({ clean: true, white: true, dark: true });
      setOffer({ cleaned, urls: { original: originalUrl, clean: url(cleaned.clean), white: url(cleaned.white), dark: url(cleaned.dark) } });
    } finally {
      setWorking(false);
    }
  };

  // A logo uploaded a moment ago is cleaned without being asked (paid plans).
  useEffect(() => {
    if (!fresh) return;
    // A new upload replaced the record: what was known about the logo before it (its copies and choices) no longer holds.
    qc.invalidateQueries({ queryKey: brandLogoRowKey(userId) });
    qc.invalidateQueries({ queryKey: brandLogoKey(userId) });
    if (!paid) { onFreshDone?.(); return; }
    const url = URL.createObjectURL(fresh);
    run(fresh, url).finally(() => onFreshDone?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh, paid]);

  const closeOffer = () => {
    if (offer) Object.values(offer.urls).forEach((u) => u?.startsWith("blob:") && URL.revokeObjectURL(u));
    setOffer(null);
  };

  const undo = async () => {
    try { refresh(await setLogoVersionUse(userId, { clean: false, white: false, dark: false })); toast.success("Back to your original logo everywhere"); }
    catch (err: any) { toast.error(err?.message || "That didn't save. Try again."); }
  };

  const apply = async () => {
    if (!offer) return;
    setSaving(true);
    try {
      refresh(await saveLogoVersions(userId, offer.cleaned, keep));
      closeOffer();
      toast.success("Cleaned logo is now in use", { action: { label: "Undo", onClick: undo } });
    } catch (err: any) {
      toast.error(err?.message || "The cleaned logo didn't save. Your original is still in use.");
    } finally {
      setSaving(false);
    }
  };

  const cleanSaved = async () => {
    if (!row) return;
    setWorking(true);
    try {
      const file = await (await fetch(row.original_url)).blob();
      await run(file, row.original_url);
    } catch {
      toast.error("We couldn't open your logo to clean it. Try uploading it again.");
      setWorking(false);
    }
  };

  const toggle = async (key: "clean" | "white" | "dark", on: boolean) => {
    try { refresh(await setLogoVersionUse(userId, { [key]: on })); }
    catch (err: any) { toast.error(err?.message || "That didn't save. Try again."); }
  };

  if (!paid) {
    return (
      <p className="text-[11px] leading-snug text-muted-foreground" data-logo-cleanup="locked">
        <Sparkles className="mr-1 inline h-3 w-3 text-primary" aria-hidden />
        <Link to="/app/plans" className="font-medium text-primary underline underline-offset-2">{LOGO_CLEANUP_UPGRADE}</Link>{" "}
        {LOGO_CLEANUP_UPGRADE_NOTE} Your logo is used exactly as you uploaded it.
      </p>
    );
  }

  const hasCopies = !!row && (!!row.clean_url || !!row.white_url || !!row.dark_url);
  const anyOn = !!row && ((row.use_clean && !!row.clean_url) || (row.use_white && !!row.white_url) || (row.use_dark && !!row.dark_url));
  const copies: Array<{ key: "clean" | "white" | "dark"; label: string; hint: string; url: string | null; on: boolean; style?: React.CSSProperties }> = row ? [
    { key: "clean", label: "Cleaned", hint: "Background removed", url: row.clean_url, on: row.use_clean, style: checkerFor(row.ink) },
    { key: "white", label: "White", hint: "Used on dark backgrounds when your logo is hard to see there", url: row.white_url, on: row.use_white, style: { background: LOGO_DARK } },
    { key: "dark", label: "Dark", hint: "Used on white backgrounds when your logo is hard to see there", url: row.dark_url, on: row.use_dark, style: { background: "#ffffff" } },
  ] : [];

  return (
    <div className="space-y-2" data-logo-cleanup="on">
      {working && <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground" role="status"><Loader2 className="h-3 w-3 animate-spin" aria-hidden /> Cleaning up your logo…</p>}
      {row && !hasCopies && !working && (
        <Button type="button" variant="outline" size="sm" className="min-h-[44px] w-full" onClick={cleanSaved}>
          <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Clean up my logo
        </Button>
      )}
      {row && hasCopies && (
        <div className="space-y-2 rounded-md border border-border p-2">
          <p className="text-[11px] font-medium text-foreground">Logo versions</p>
          <p className="text-[11px] leading-snug text-muted-foreground">Your original is always kept. Each place uses the version that is easiest to see there.</p>
          {copies.filter((c) => c.url).map((c) => (
            <div key={c.key} className="flex items-center gap-2">
              <div className="flex h-10 w-14 flex-none items-center justify-center overflow-hidden rounded border border-border p-1" style={c.style ?? CHECKER}>
                <img src={c.url!} alt={`${c.label} logo`} className="max-h-full max-w-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-foreground">{c.label}</p>
                <p className="text-[10px] leading-tight text-muted-foreground">{c.hint}</p>
              </div>
              <Switch aria-label={`Use the ${c.label.toLowerCase()} version`} checked={c.on} onCheckedChange={(v) => toggle(c.key, v)} />
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5">
            {anyOn && (
              <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" onClick={undo}>
                <Undo2 className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Use my original everywhere
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" onClick={cleanSaved} disabled={working}>Clean again</Button>
          </div>
        </div>
      )}

      <Dialog open={!!offer} onOpenChange={(o) => !o && !saving && closeOffer()} modal={false}>
        <DialogContent className="max-h-[90vh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto" data-logo-offer>
          <DialogHeader>
            <DialogTitle>Your logo, cleaned up</DialogTitle>
            <DialogDescription>
              {offer?.cleaned.redrawn
                ? "Your logo had a busy background, so it was redrawn without it. Check the cleaned version matches your logo before using it."
                : offer?.cleaned.clean ? "We removed the background and made a white and a dark version." : "Your logo already had no background. We made a white and a dark version."}
              {" "}Your original is kept either way.
            </DialogDescription>
          </DialogHeader>
          {offer && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {offer.urls.clean ? (
                  <>
                    <Tile label="Before" src={offer.urls.original} style={checkerFor(offer.cleaned.original.hasBackground ? null : offer.cleaned.ink)} />
                    <Tile label="After" src={offer.urls.clean} style={checkerFor(offer.cleaned.ink)} />
                  </>
                ) : (
                  <div className="col-span-2"><Tile label="Your logo (it already has no background)" src={offer.urls.original} style={checkerFor(offer.cleaned.ink)} /></div>
                )}
                <Tile label="White version" src={offer.urls.white} style={{ background: LOGO_DARK }} />
                <Tile label="Dark version" src={offer.urls.dark} style={{ background: "#ffffff" }} />
              </div>
              <div className="space-y-2">
                {offer.urls.clean && (
                  <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">Use the cleaned logo
                    <Switch aria-label="Use the cleaned logo" checked={keep.clean} onCheckedChange={(v) => setKeep((k) => ({ ...k, clean: v }))} /></label>
                )}
                <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">Use the white version on dark backgrounds
                  <Switch aria-label="Use the white version" checked={keep.white} onCheckedChange={(v) => setKeep((k) => ({ ...k, white: v }))} /></label>
                <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm">Use the dark version on white backgrounds
                  <Switch aria-label="Use the dark version" checked={keep.dark} onCheckedChange={(v) => setKeep((k) => ({ ...k, dark: v }))} /></label>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" className="min-h-[44px]" onClick={closeOffer} disabled={saving}>Keep original</Button>
            <Button type="button" className="min-h-[44px]" onClick={apply} disabled={saving || (!keep.clean && !keep.white && !keep.dark)}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : null} Use cleaned logo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
