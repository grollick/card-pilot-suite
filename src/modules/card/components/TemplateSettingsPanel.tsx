import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import PhotoSizeHint from "@/components/PhotoSizeHint";
import { videoSizeOf } from "@/lib/photoSizes";
import {
  BRAND_FONT_PAIRS, BRAND_SHAPES, COVER_VIDEO_LIMITS, STORY_MAX_SLIDES, brandShapeOf, storySlidesOf, type WholeCardTemplate,
} from "@/lib/cardTemplates";

/** Which templates have settings of their own, beyond their wording. */
export const hasTemplateSettings = (id: string | undefined) => id === "cinematic" || id === "brand_studio" || id === "story";

const BUCKET = "card-assets";
/** The storage path of a file in the card media bucket, from its public link. */
export const cardAssetPath = (url: string): string | null => {
  const m = /\/card-assets\/([^?]+)/.exec(url);
  return m ? decodeURIComponent(m[1]) : null;
};

/** Why a chosen file cannot be the cover video, or null when it can. Length is checked separately, once the browser has read it. */
export function coverVideoProblem(file: { type: string; size: number }): string | null {
  if (!(COVER_VIDEO_LIMITS.types as readonly string[]).includes(file.type)) return "Choose an MP4 or WebM video.";
  if (file.size > COVER_VIDEO_LIMITS.maxBytes) return "That video is over 25 MB. Trim it or export it smaller, then try again.";
  return null;
}

const videoSeconds = (file: File) => new Promise<number>((resolve) => {
  const el = document.createElement("video");
  const url = URL.createObjectURL(file);
  const done = (n: number) => { URL.revokeObjectURL(url); resolve(n); };
  el.preload = "metadata";
  el.onloadedmetadata = () => done(el.duration);
  el.onerror = () => done(NaN);
  el.src = url;
});

/**
 * Settings that belong to the template the card is wearing: Cinematic's cover video,
 * Brand Studio's fonts and pattern shape, Story's slides. Saved inside the card's
 * theme_json (template_settings[id], and fonts for the font pair).
 */
export default function TemplateSettingsPanel({ template, settings, fonts, hasLogo, onSettings, onFonts }: {
  template: WholeCardTemplate;
  settings: Record<string, any>;
  fonts: { primary?: string; secondary?: string };
  hasLogo: boolean;
  onSettings: (patch: Record<string, any>) => void;
  onFonts: (pair: { primary: string; secondary: string }) => void;
}) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [videoPx, setVideoPx] = useState<{ w: number; h: number } | null>(null);

  if (template.id === "cinematic") {
    const video = typeof settings.video_url === "string" ? settings.video_url : "";
    const removeFile = async (url: string) => { const path = cardAssetPath(url); if (path) await supabase.storage.from(BUCKET).remove([path]); };
    const upload = async (file: File) => {
      if (!user) return;
      const problem = coverVideoProblem(file);
      if (problem) { toast.error(problem); return; }
      setBusy(true);
      try {
        const seconds = await videoSeconds(file);
        if (Number.isFinite(seconds) && seconds > COVER_VIDEO_LIMITS.maxSeconds + 0.5) { toast.error("Keep the video to 30 seconds or less."); return; }
        const path = `${user.id}/cover-video-${Date.now()}.${file.type === "video/webm" ? "webm" : "mp4"}`;
        const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) throw error;
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
        setVideoPx(await videoSizeOf(file));
        onSettings({ video_url: data.publicUrl });
        if (video) await removeFile(video);
        toast.success("Video added to your cover.");
      } catch (err: any) {
        toast.error(err?.message || "The video did not upload. Try again.");
      } finally {
        setBusy(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    return (
      <div data-template-settings="cinematic" className="space-y-2">
        <p className="text-xs leading-snug text-muted-foreground">
          Optional cover video. It plays silently behind your name. Visitors on a slow connection, or with reduced motion on, see your cover photo instead.
        </p>
        {video && <video src={video} muted playsInline controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />}
        <input ref={fileRef} type="file" accept="video/mp4,video/webm" className="sr-only" aria-label="Cover video file" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1" disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Upload className="mr-2 h-4 w-4" aria-hidden />}
            {busy ? "Uploading" : video ? "Replace video" : "Add a cover video"}
          </Button>
          {video && (
            <Button type="button" variant="outline" className="h-11" disabled={busy} aria-label="Remove cover video"
              onClick={async () => { setVideoPx(null); onSettings({ video_url: null }); await removeFile(video); toast.success("Video removed. Your cover photo shows again."); }}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
        <PhotoSizeHint spot="coverVideo" templateId="cinematic" size={videoPx} />
      </div>
    );
  }

  if (template.id === "brand_studio") {
    const shape = brandShapeOf(settings);
    const choice = "min-h-[44px] rounded-lg border px-2 py-1.5 text-left text-[12px] font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
    const onCls = "border-primary bg-primary/10 text-foreground";
    const offCls = "border-border bg-card text-muted-foreground hover:text-foreground";
    return (
      <div data-template-settings="brand_studio" className="space-y-3">
        <div>
          <p className="text-xs font-medium text-foreground">Fonts</p>
          <div role="group" aria-label="Font pairing" className="mt-1.5 grid grid-cols-2 gap-1.5">
            {BRAND_FONT_PAIRS.map((pair) => {
              const on = fonts.primary === pair.primary && fonts.secondary === pair.secondary;
              return (
                <button key={pair.id} type="button" data-font-pair={pair.id} aria-pressed={on} onClick={() => onFonts({ primary: pair.primary, secondary: pair.secondary })}
                  className={`${choice} ${on ? onCls : offCls}`}>{pair.label}</button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-foreground">Pattern</p>
          {hasLogo
            ? (
              <div className="mt-1 space-y-1">
                <p className="text-xs leading-snug text-muted-foreground">The pattern is made from your logo. Remove the logo to pick a shape instead.</p>
                <PhotoSizeHint spot="logo" />
              </div>
            )
            : (
              <div role="group" aria-label="Pattern shape" className="mt-1.5 grid grid-cols-4 gap-1.5">
                {BRAND_SHAPES.map((x) => (
                  <button key={x.id} type="button" data-brand-shape={x.id} aria-pressed={shape === x.id} onClick={() => onSettings({ shape: x.id })}
                    className={`${choice} text-center ${shape === x.id ? onCls : offCls}`}>{x.label}</button>
                ))}
              </div>
            )}
          {!hasLogo && (
            <div className="mt-1.5 space-y-1">
              <p className="text-[11px] leading-snug text-muted-foreground">Or add a logo, and the pattern is made from it.</p>
              <PhotoSizeHint spot="logo" />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (template.id === "story") {
    const slides = storySlidesOf(settings);
    const save = (next: typeof slides) => onSettings({ slides: next.map((x) => ({ id: x.id, hidden: x.hidden })) });
    const move = (i: number, d: number) => {
      const j = i + d;
      if (j < 0 || j >= slides.length) return;
      const next = [...slides];
      [next[i], next[j]] = [next[j], next[i]];
      save(next);
    };
    const shown = slides.filter((x) => !x.hidden).length;
    return (
      <div data-template-settings="story" className="space-y-2">
        <p className="text-xs leading-snug text-muted-foreground">
          Your slides, in order, up to {STORY_MAX_SLIDES}. Each one is built from your card: change its words under Template wording, and its photos and services in their own sections.
        </p>
        <div data-story-photo-hint className="space-y-1">
          <p className="text-[11px] leading-snug text-muted-foreground">Slides fill the whole card, so tall pictures fit best. Cover photo and the first two gallery photos:</p>
          <PhotoSizeHint spot="cover" templateId="story" />
        </div>
        <ul className="space-y-1.5">
          {slides.map((x, i) => (
            <li key={x.id} data-story-slide={x.id} className="flex min-h-[48px] items-center gap-1 rounded-lg border border-border bg-card px-2">
              <span className={`min-w-0 flex-1 truncate text-[13px] font-medium ${x.hidden ? "text-muted-foreground" : "text-foreground"}`}>{x.label}</span>
              <button type="button" aria-label={`Move ${x.label} up`} disabled={i === 0} onClick={() => move(i, -1)}
                className="flex h-11 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowUp className="h-4 w-4" aria-hidden /></button>
              <button type="button" aria-label={`Move ${x.label} down`} disabled={i === slides.length - 1} onClick={() => move(i, 1)}
                className="flex h-11 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowDown className="h-4 w-4" aria-hidden /></button>
              <Switch checked={!x.hidden} disabled={!x.hidden && shown === 1} aria-label={`Show the ${x.label} slide`}
                onCheckedChange={(v) => save(slides.map((y) => (y.id === x.id ? { ...y, hidden: !v } : y)))} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return null;
}
