import { useRef, useState } from "react";
import { Loader2, Play, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import PhotoSizeHint from "@/components/PhotoSizeHint";
import { videoSizeOf } from "@/lib/photoSizes";
import {
  COVER_VIDEO_LIMITS, MAX_EXTRA_CLIPS, clipLimitProblem, clipTime, isVideoTemplate, type CardVideo, type CardVideoClip, type WholeCardTemplate,
} from "@/lib/cardTemplates";
import { cardAssetPath, coverVideoProblem } from "./TemplateSettingsPanel";

const BUCKET = "card-assets";

/** A chosen file's length in seconds, or NaN when the browser cannot read it. */
export const videoSeconds = (file: File) => new Promise<number>((resolve) => {
  const el = document.createElement("video");
  const url = URL.createObjectURL(file);
  const done = (n: number) => { URL.revokeObjectURL(url); resolve(n); };
  el.preload = "metadata";
  el.onloadedmetadata = () => done(el.duration);
  el.onerror = () => done(NaN);
  el.src = url;
});

/** Why a chosen file is too long, or null. A length the browser could not read is let through; the size limit still holds. */
export const videoLengthProblem = (seconds: number): string | null =>
  Number.isFinite(seconds) && seconds > COVER_VIDEO_LIMITS.maxSeconds + 0.5 ? `Keep the video to ${COVER_VIDEO_LIMITS.maxSeconds} seconds or less.` : null;

/**
 * The card's videos, in the hero's settings: the cover video on any video template, and the extra
 * clips on the templates that show them. On another template it is one line pointing at the Video
 * templates. Files go in the card media folder the pro already owns; only the links and the pro's
 * own clip names are saved on the card (theme_json.video).
 */
export default function CardVideoPanel({ template, video, onChange, onBrowseVideo }: {
  /** The template the card is wearing. */
  template: WholeCardTemplate | null | undefined;
  video: CardVideo;
  onChange: (next: CardVideo) => void;
  /** Opens the Templates picker on its Video filter. */
  onBrowseVideo?: () => void;
}) {
  const { user } = useAuth();
  const coverRef = useRef<HTMLInputElement>(null);
  const clipRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"cover" | "clip" | null>(null);
  const [videoPx, setVideoPx] = useState<{ w: number; h: number } | null>(null);

  if (!isVideoTemplate(template)) {
    return (
      <p data-video-hint className="text-xs leading-snug text-muted-foreground">
        Want a moving hero?{" "}
        {onBrowseVideo
          ? <button type="button" onClick={onBrowseVideo} className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">Try a Video template</button>
          : "Try a Video template"}
      </p>
    );
  }

  const mainLabel = template!.video?.label ?? "Cover video";
  const wantsClips = (template!.video?.clips ?? 0) > 0;
  const namesShow = wantsClips; // Split Screen and Showcase Wall print the clip's name on the card.
  const removeFile = async (url: string) => { const path = cardAssetPath(url); if (path) await supabase.storage.from(BUCKET).remove([path]); };

  /** Checks a file, uploads it to the pro's own folder and returns the saved clip. */
  const store = async (file: File, kind: "cover" | "clip"): Promise<CardVideoClip | null> => {
    if (!user) return null;
    const problem = coverVideoProblem(file);
    if (problem) { toast.error(problem); return null; }
    const seconds = await videoSeconds(file);
    const tooLong = videoLengthProblem(seconds);
    if (tooLong) { toast.error(tooLong); return null; }
    const path = `${user.id}/${kind === "cover" ? "cover-video" : "clip"}-${Date.now()}.${file.type === "video/webm" ? "webm" : "mp4"}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (error) throw error;
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return { url: data.publicUrl, label: "", seconds: Number.isFinite(seconds) ? Math.round(seconds * 10) / 10 : null };
  };

  const uploadCover = async (file: File) => {
    setBusy("cover");
    try {
      const saved = await store(file, "cover");
      if (!saved) return;
      setVideoPx(await videoSizeOf(file));
      const old = video.cover?.url;
      onChange({ ...video, cover: { ...saved, label: video.cover?.label ?? "" } });
      if (old) await removeFile(old);
      toast.success(`${mainLabel} added.`);
    } catch (err: any) {
      toast.error(err?.message || "The video did not upload. Try again.");
    } finally {
      setBusy(null);
      if (coverRef.current) coverRef.current.value = "";
    }
  };
  const uploadClip = async (file: File) => {
    const full = clipLimitProblem(video.clips.length);
    if (full) { toast.error(full); return; }
    setBusy("clip");
    try {
      const saved = await store(file, "clip");
      if (!saved) return;
      onChange({ ...video, clips: [...video.clips, saved] });
      toast.success("Clip added.");
    } catch (err: any) {
      toast.error(err?.message || "The clip did not upload. Try again.");
    } finally {
      setBusy(null);
      if (clipRef.current) clipRef.current.value = "";
    }
  };

  const nameField = (value: string, onValue: (v: string) => void, label: string) => (
    <Input value={value} maxLength={40} aria-label={label} placeholder="Name this clip, for example: Kitchen sink swap" className="h-11 text-sm" onChange={(e) => onValue(e.target.value)} />
  );

  return (
    <div data-video-settings={template!.id} className="space-y-3">
      <div className="space-y-2">
        <p className="text-xs font-medium text-foreground">{mainLabel}</p>
        <p className="text-xs leading-snug text-muted-foreground">
          It plays silently and loops; visitors tap the sound button to hear it. On a slow connection, or with reduced motion on, they see your {template!.id === "video-bubble" ? "profile photo" : "cover photo"} instead.
        </p>
        {video.cover && <video src={video.cover.url} muted playsInline controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />}
        <input ref={coverRef} type="file" accept="video/mp4,video/webm" className="sr-only" aria-label={`${mainLabel} file`} onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadCover(f); }} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1" disabled={!!busy} onClick={() => coverRef.current?.click()}>
            {busy === "cover" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Upload className="mr-2 h-4 w-4" aria-hidden />}
            {busy === "cover" ? "Uploading" : video.cover ? "Replace video" : `Add ${mainLabel === "Cover video" ? "a cover video" : "your intro video"}`}
          </Button>
          {video.cover && (
            <Button type="button" variant="outline" className="h-11" disabled={!!busy} aria-label={`Remove ${mainLabel.toLowerCase()}`}
              onClick={async () => { const old = video.cover!.url; setVideoPx(null); onChange({ ...video, cover: null }); await removeFile(old); toast.success("Video removed. Your photo shows again."); }}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
        {video.cover && namesShow && nameField(video.cover.label, (label) => onChange({ ...video, cover: { ...video.cover!, label } }), `${mainLabel} name`)}
        <PhotoSizeHint spot="coverVideo" templateId={template!.id} size={videoPx} />
      </div>

      {wantsClips && (
        <div data-video-clips className="space-y-2 border-t border-border/60 pt-3">
          <p className="text-xs font-medium text-foreground">Extra clips <span className="font-normal text-muted-foreground">({video.clips.length} of {MAX_EXTRA_CLIPS})</span></p>
          <p className="text-xs leading-snug text-muted-foreground">
            {template!.id === "video-showcase" ? "The first two play beside your cover video." : "Visitors tap one to play it in the player."} A spot with no clip shows a gallery photo.
          </p>
          {video.clips.map((clip, i) => (
            <div key={clip.url} data-video-clip className="flex items-center gap-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" aria-hidden><Play className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">{nameField(clip.label, (label) => onChange({ ...video, clips: video.clips.map((c, j) => (j === i ? { ...c, label } : c)) }), `Clip ${i + 1} name`)}</div>
              {clip.seconds ? <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{clipTime(clip.seconds)}</span> : null}
              <Button type="button" variant="outline" className="h-11 w-11 shrink-0 p-0" disabled={!!busy} aria-label={`Remove clip ${i + 1}`}
                onClick={async () => { onChange({ ...video, clips: video.clips.filter((_, j) => j !== i) }); await removeFile(clip.url); toast.success("Clip removed."); }}>
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          ))}
          <input ref={clipRef} type="file" accept="video/mp4,video/webm" className="sr-only" aria-label="Extra clip file" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadClip(f); }} />
          <Button type="button" variant="outline" className="h-11 w-full" disabled={!!busy || video.clips.length >= MAX_EXTRA_CLIPS} onClick={() => clipRef.current?.click()}>
            {busy === "clip" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Plus className="mr-2 h-4 w-4" aria-hidden />}
            {busy === "clip" ? "Uploading" : video.clips.length >= MAX_EXTRA_CLIPS ? "All three clips added" : "Add a clip"}
          </Button>
          <p data-photo-hint="clip" className="text-[11px] leading-snug text-muted-foreground">
            Each clip: MP4 or WebM, up to {COVER_VIDEO_LIMITS.maxSeconds} seconds and {Math.round(COVER_VIDEO_LIMITS.maxBytes / 1024 / 1024)} MB.
          </p>
        </div>
      )}
    </div>
  );
}
