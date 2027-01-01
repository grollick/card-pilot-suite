import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LOGO_ACCEPT, LOGO_TYPES_TEXT, uploadCardLogo } from "@/lib/logoUpload";
import { logoPositionsFor } from "@/lib/cardLogo";
import PhotoSizeHint from "@/components/PhotoSizeHint";
import { imageSizeOf } from "@/lib/photoSizes";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import BrandLogoTools from "./BrandLogoTools";
import { removeBrandLogo, saveBrandLogo } from "@/lib/brandLogo";

export type LogoPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "beside-name" | "beside-name-right";
export type LogoSize = "small" | "medium" | "large" | "xl" | "xxl";
export type LogoVerticalAlign = "top" | "center" | "bottom";

interface LogoUploaderProps {
  logoUrl: string | null;
  onLogoChange: (url: string | null) => void;
  logoFrostedBg?: boolean;
  onLogoFrostedBgChange?: (val: boolean) => void;
  logoGlow?: boolean;
  onLogoGlowChange?: (val: boolean) => void;
  logoPosition?: LogoPosition;
  onLogoPositionChange?: (pos: LogoPosition) => void;
  logoSize?: LogoSize;
  onLogoSizeChange?: (size: LogoSize) => void;
  logoOpacity?: number;
  onLogoOpacityChange?: (val: number) => void;
  logoPadding?: number;
  onLogoPaddingChange?: (val: number) => void;
  logoNameGap?: number;
  onLogoNameGapChange?: (val: number) => void;
  logoVerticalAlign?: LogoVerticalAlign;
  onLogoVerticalAlignChange?: (val: LogoVerticalAlign) => void;
  /** The new template the card wears, if any: only the settings that template uses are offered. */
  templateId?: string | null;
  /** Changes when the pro asked for the logo settings (a tap on the logo on the card): scrolls here. */
  focusKey?: number;
  /** Inside "Your Details": no divider line above. */
  bare?: boolean;
  /**
   * Card editor: the upload becomes the pro's one brand logo (used on every card without its own logo, their
   * listing, invoices, estimates, emails and QR codes), with automatic clean-up on paid plans. Without this the
   * logo is saved on the card only, as before.
   */
  brand?: {
    planKey?: string | null;
    /** Plans with more than one card: this card may carry a logo of its own instead. */
    canOwn?: boolean;
    own?: boolean;
    onOwnChange?: (own: boolean) => void;
    cardId?: string | null;
    /** The brand logo to go back to when "a different logo on this card" is switched off. */
    brandUrl?: string | null;
  };
}

const TEMPLATE_POSITION_LABEL: Partial<Record<LogoPosition, string>> = { "top-left": "Top left", "top-right": "Top right", "beside-name": "By the name" };

const POSITIONS: { value: LogoPosition; label: string }[] = [
  { value: "top-left", label: "↖" },
  { value: "top-right", label: "↗" },
  { value: "bottom-left", label: "↙" },
  { value: "bottom-right", label: "↘" },
  { value: "beside-name", label: "≡←" },
  { value: "beside-name-right", label: "→≡" },
];

const SIZES: { value: LogoSize; label: string }[] = [
  { value: "small", label: "S" },
  { value: "medium", label: "M" },
  { value: "large", label: "L" },
  { value: "xl", label: "XL" },
  { value: "xxl", label: "XXL" },
];

export default function LogoUploader({
  logoUrl,
  onLogoChange,
  logoFrostedBg = true,
  onLogoFrostedBgChange,
  logoGlow = false,
  onLogoGlowChange,
  logoPosition = "top-right",
  onLogoPositionChange,
  logoSize = "medium",
  onLogoSizeChange,
  logoOpacity = 100,
  onLogoOpacityChange,
  logoPadding = 4,
  onLogoPaddingChange,
  logoNameGap = 8,
  onLogoNameGapChange,
  logoVerticalAlign = "center",
  onLogoVerticalAlignChange,
  templateId = null,
  focusKey,
  bare = false,
  brand,
}: LogoUploaderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusKey) return;
    const el = rootRef.current;
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    el?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [focusKey]);
  // On a new template the template decides where a logo can go.
  const templatePositions = templateId ? logoPositionsFor(templateId) : null;
  const shownPosition: LogoPosition = templatePositions && !templatePositions.includes(logoPosition)
    ? (logoPosition === "beside-name-right" ? "beside-name" : logoPosition === "top-left" || logoPosition === "bottom-left" ? templatePositions[0] : templatePositions.includes("top-right") ? "top-right" : templatePositions[0])
    : logoPosition;
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  // The size of the logo uploaded in this visit, for the gentle "a bit small" note (an SVG is sharp at any size).
  const [logoPx, setLogoPx] = useState<{ w: number; h: number } | null>(null);
  const [logoVector, setLogoVector] = useState(false);
  // The file picked a moment ago, handed to the automatic clean-up once it is saved.
  const [fresh, setFresh] = useState<File | null>(null);
  const asBrand = !!brand && !brand.own;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      // Checks the type and size, and turns phone formats (HEIC, AVIF) into one every browser shows.
      // The brand logo keeps every upload under its own dated name; a card's own logo has one slot per card.
      const ownName = brand?.own && brand.cardId ? `logo-card-${String(brand.cardId).toLowerCase().replace(/[^a-z0-9-]/g, "")}` : "logo";
      const url = asBrand ? (await saveBrandLogo(file, user.id)).url : await uploadCardLogo(file, user.id, ownName);
      if (asBrand) setFresh(file);
      setLogoVector(/\.svg$/i.test(file.name) || file.type === "image/svg+xml");
      setLogoPx(await imageSizeOf(file));
      onLogoChange(url);
      toast.success("Logo added to your card");
    } catch (err: any) {
      toast.error(err?.message || "The logo didn't upload. Try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div ref={rootRef} data-logo-settings className={bare ? "space-y-2" : "space-y-2 pt-2 border-t border-border/50"}>
      <Label className="text-xs text-muted-foreground">Logo</Label>
      <input ref={fileInputRef} type="file" accept={LOGO_ACCEPT} aria-label="Logo file" className="hidden" onChange={handleUpload} />

      {logoUrl ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg border border-border bg-muted/30 overflow-hidden flex items-center justify-center">
              <img src={logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="flex gap-1.5">
              <Button variant="outline" size="sm" className="min-h-[44px]" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Change"}
              </Button>
              <Button variant="ghost" size="sm" className="min-h-[44px]" aria-label="Remove logo" title="Remove logo" onClick={() => { if (asBrand && user) removeBrandLogo(user.id).catch(() => {}); onLogoChange(null); }}>
                <X className="h-3.5 w-3.5 mr-1" /> Remove
              </Button>
            </div>
          </div>
          <PhotoSizeHint spot="logo" size={logoPx} vector={logoVector} />
          {asBrand && user && (
            <BrandLogoTools userId={user.id} planKey={brand!.planKey} fresh={fresh} onFreshDone={() => setFresh(null)} onMainChange={(url) => { if (url && url !== logoUrl) onLogoChange(url); }} />
          )}
          {brand?.canOwn && brand.onOwnChange && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">A different logo on this card</span>
              <Switch aria-label="A different logo on this card" checked={!!brand.own}
                onCheckedChange={(v) => { brand.onOwnChange!(v); if (!v && brand.brandUrl) onLogoChange(brand.brandUrl); }} />
            </div>
          )}
          {asBrand && <p className="text-[11px] leading-snug text-muted-foreground">This is your brand logo: it also shows on your listing, invoices, estimates, emails and QR code.</p>}

          {/* Position selector */}
          {templatePositions && templatePositions.length === 0 && (
            <p className="text-[11px] leading-snug text-muted-foreground">This template has its own spot for your logo.</p>
          )}
          {onLogoPositionChange && templatePositions && templatePositions.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Position</span>
              <div className="flex gap-0.5 rounded-md border border-border bg-muted/50 p-0.5">
                {templatePositions.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={shownPosition === value}
                    onClick={() => onLogoPositionChange(value)}
                    className={`h-9 rounded px-2 text-[11px] font-medium transition-colors ${
                      shownPosition === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {TEMPLATE_POSITION_LABEL[value]}
                  </button>
                ))}
              </div>
            </div>
          )}
          {onLogoPositionChange && !templatePositions && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Position</span>
              <div className="flex gap-0.5 rounded-md border border-border bg-muted/50 p-0.5">
                {POSITIONS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => onLogoPositionChange(p.value)}
                    className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
                      logoPosition === p.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title={p.value}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size selector */}
          {onLogoSizeChange && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Size</span>
              <div className="flex gap-0.5 rounded-md border border-border bg-muted/50 p-0.5">
                {SIZES.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => onLogoSizeChange(s.value)}
                    className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
                      logoSize === s.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title={s.value}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Opacity slider */}
          {onLogoOpacityChange && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Opacity</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">{logoOpacity}%</span>
              </div>
              <Slider
                value={[logoOpacity]}
                onValueChange={([v]) => onLogoOpacityChange(v)}
                min={10}
                max={100}
                step={5}
              />
            </div>
          )}
          {/* Name gap slider — only for beside-name positions */}
          {onLogoNameGapChange && !templateId && (logoPosition === "beside-name" || logoPosition === "beside-name-right") && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Name spacing</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">{logoNameGap ?? 8}px</span>
              </div>
              <Slider
                value={[logoNameGap ?? 8]}
                onValueChange={([v]) => onLogoNameGapChange(v)}
                min={0}
                max={32}
                step={2}
              />
            </div>
          )}
          {/* Vertical alignment — only for beside-name positions */}
          {onLogoVerticalAlignChange && !templateId && (logoPosition === "beside-name" || logoPosition === "beside-name-right") && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Vertical align</span>
              <div className="flex gap-0.5 rounded-md border border-border bg-muted/50 p-0.5">
                {([
                  { value: "top" as const, label: "↑" },
                  { value: "center" as const, label: "—" },
                  { value: "bottom" as const, label: "↓" },
                ] as const).map((a) => (
                  <button
                    key={a.value}
                    onClick={() => onLogoVerticalAlignChange(a.value)}
                    className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
                      logoVerticalAlign === a.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    title={a.value}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {onLogoFrostedBgChange && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{templateId ? "White backing" : "Frosted background"}</span>
              <Switch aria-label="Frosted background" checked={logoFrostedBg} onCheckedChange={onLogoFrostedBgChange} />
            </div>
          )}
          {logoFrostedBg && onLogoPaddingChange && !templateId && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Background size</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">{logoPadding > 0 ? '+' : ''}{logoPadding}px</span>
              </div>
              <Slider
                value={[logoPadding]}
                onValueChange={([v]) => onLogoPaddingChange(v)}
                min={-16}
                max={32}
                step={1}
              />
            </div>
          )}
          {onLogoGlowChange && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Glow effect</span>
              <Switch aria-label="Glow effect" checked={logoGlow} onCheckedChange={onLogoGlowChange} />
            </div>
          )}
        </div>
      ) : (
        <>
          <Button variant="outline" size="sm" className="w-full min-h-[44px]" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImagePlus className="h-4 w-4 mr-2" />}
            {uploading ? "Uploading…" : "Upload logo"}
          </Button>
          <PhotoSizeHint spot="logo" />
          <p className="text-[11px] leading-snug text-muted-foreground">Also takes {LOGO_TYPES_TEXT}, up to 25 MB.</p>
        </>
      )}
    </div>
  );
}
