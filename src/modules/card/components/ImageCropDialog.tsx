import { useState, useCallback, useEffect } from "react";
import Cropper, { Area } from "react-easy-crop";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Circle, Square, RectangleHorizontal, Loader2, Maximize } from "lucide-react";
import MediaFitChoices from "./MediaFitChoices";
import { wholeMediaRect, type MediaFit } from "@/lib/mediaFit";

type PresetItem = {
  label: string;
  value: string;
  aspect: number | undefined;
  shape: "round" | "rect";
  icon: typeof Circle;
};

const PROFILE_PRESETS: PresetItem[] = [
  { label: "Circle", value: "circle", aspect: 1, shape: "round", icon: Circle },
  { label: "Square", value: "square", aspect: 1, shape: "rect", icon: Square },
  { label: "4:3", value: "4:3", aspect: 4 / 3, shape: "rect", icon: RectangleHorizontal },
  { label: "Free", value: "free", aspect: undefined, shape: "rect", icon: Maximize },
];

const COVER_PRESETS: PresetItem[] = [
  { label: "16:9", value: "16:9", aspect: 16 / 9, shape: "rect", icon: RectangleHorizontal },
  { label: "4:3", value: "4:3", aspect: 4 / 3, shape: "rect", icon: RectangleHorizontal },
  { label: "Square", value: "square", aspect: 1, shape: "rect", icon: Square },
  { label: "Free", value: "free", aspect: undefined, shape: "rect", icon: Maximize },
];

interface ImageCropDialogProps {
  open: boolean;
  imageSrc: string;
  onClose: () => void;
  onCropComplete: (blob: Blob, fit?: MediaFit) => void;
  aspect?: number;
  title?: string;
  /** The shape the card's template shows this picture in, offered first when it is not one of the usual shapes. */
  best?: { aspect: number; label: string } | null;
}

async function getCroppedBlob(imageSrc: string, crop: Area): Promise<Blob> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = reject;
    image.src = imageSrc;
  });

  const canvas = document.createElement("canvas");
  canvas.width = crop.width;
  canvas.height = crop.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas empty"))),
      "image/png",
      1
    );
  });
}

export async function getWholeBlob(imageSrc: string, aspect: number): Promise<Blob> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = reject; image.src = imageSrc; });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(Math.max(image.width, image.height * aspect)));
  canvas.height = Math.max(1, Math.round(canvas.width / aspect));
  const r = wholeMediaRect(image.width, image.height, canvas.width, canvas.height);
  canvas.getContext("2d")!.drawImage(image, r.x, r.y, r.width, r.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the picture")), "image/png"));
}

export default function ImageCropDialog({
  open,
  imageSrc,
  onClose,
  onCropComplete,
  aspect: _initialAspect = 1,
  title = "Crop Photo",
  best = null,
}: ImageCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [processing, setProcessing] = useState(false);
  const [fit, setFit] = useState<MediaFit>("cover");
  const [error, setError] = useState<string | null>(null);
  const isWide = _initialAspect > 1.1;
  const usual = isWide ? COVER_PRESETS : PROFILE_PRESETS;
  const presets: PresetItem[] = best
    ? [{ label: best.label, value: "best", aspect: best.aspect, shape: "rect", icon: RectangleHorizontal }, ...usual]
    : usual;
  const [activePreset, setActivePreset] = useState(presets[0].value);
  // Each time it opens, start from the first shape (the template's own when there is one).
  const firstPreset = presets[0].value;
  useEffect(() => { if (open) { setActivePreset(firstPreset); setFit("cover"); setCrop({ x: 0, y: 0 }); setZoom(1); setCroppedArea(null); setError(null); } }, [open, firstPreset, imageSrc]);
  const [customW, setCustomW] = useState("16");
  const [customH, setCustomH] = useState("9");

  const currentPreset = presets.find((p) => p.value === activePreset) ?? presets[0];
  const wholeAspect = best?.aspect ?? _initialAspect;

  const resolvedAspect = (() => {
    if (activePreset !== "free") return currentPreset.aspect;
    const w = parseFloat(customW);
    const h = parseFloat(customH);
    if (w > 0 && h > 0) return w / h;
    return undefined;
  })();

  const onCropDone = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedArea(croppedAreaPixels);
  }, []);

  const handlePresetChange = (value: string) => {
    setActivePreset(value);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleConfirm = async () => {
    if (fit === "cover" && !croppedArea) return;
    setProcessing(true);
    try {
      const blob = fit === "contain" ? await getWholeBlob(imageSrc, wholeAspect) : await getCroppedBlob(imageSrc, croppedArea!);
      onCropComplete(blob, fit);
    } catch {
      setError("The picture could not be prepared. Try another picture.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog modal={false} open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-4 pb-2">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="px-4 pb-3"><MediaFitChoices value={fit} onChange={setFit} /></div>

        {/* Aspect ratio presets */}
        {fit === "cover" && <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const Icon = preset.icon;
            const isActive = activePreset === preset.value;
            return (
              <button
                key={preset.value}
                onClick={() => handlePresetChange(preset.value)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                  isActive
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:border-primary/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {preset.label}
              </button>
            );
          })}
        </div>}

        {/* Custom ratio inputs when Free is selected */}
        {fit === "cover" && activePreset === "free" && (
          <div className="px-4 pb-2 flex items-center gap-2">
            <Label className="text-xs text-muted-foreground shrink-0">Ratio</Label>
            <Input
              type="number"
              min={1}
              max={99}
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              className="h-7 w-14 text-xs text-center px-1"
              placeholder="W"
            />
            <span className="text-xs text-muted-foreground">:</span>
            <Input
              type="number"
              min={1}
              max={99}
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              className="h-7 w-14 text-xs text-center px-1"
              placeholder="H"
            />
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[10px] text-muted-foreground"
              onClick={() => { setCustomW(""); setCustomH(""); }}
            >
              No lock
            </Button>
          </div>
        )}

        <div className="relative w-full h-72 bg-muted">
          {fit === "contain" ? <div className="absolute inset-4 flex items-center justify-center"><div style={{ aspectRatio: wholeAspect, width: `min(100%, ${256 * wholeAspect}px)`, maxHeight: 256, background: "#0b1020" }}><img src={imageSrc} alt="Whole upload preview" style={{ width: "100%", height: "100%", aspectRatio: wholeAspect, objectFit: "contain" }} /></div></div> : <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={resolvedAspect}
            cropShape={currentPreset.shape}
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropDone}
          />}
        </div>

        {fit === "cover" && <div className="px-4 py-3 space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Zoom</Label>
            <span className="text-xs text-muted-foreground">{zoom.toFixed(1)}×</span>
          </div>
          <Slider
            min={1}
            max={3}
            step={0.05}
            value={[zoom]}
            onValueChange={([v]) => setZoom(v)}
            className="w-full"
          />
        </div>}
        {error && <p role="alert" className="px-4 py-2 text-sm text-destructive">{error}</p>}

        <DialogFooter className="p-4 pt-2 gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={processing}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleConfirm} disabled={processing}>
            {processing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
