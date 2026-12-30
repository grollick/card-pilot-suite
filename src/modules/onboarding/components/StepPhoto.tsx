import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import OnboardingStepWrapper from "./OnboardingStepWrapper";
import PhotoSizeHint from "@/components/PhotoSizeHint";
import { imageSizeOf } from "@/lib/photoSizes";

interface Props {
  photoUrl: string | null;
  initial: string;
  uploading: boolean;
  onPick: (file: File) => void;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
}

export default function StepPhoto({ photoUrl, initial, uploading, onPick, onNext, onSkip, onBack }: Props) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onPick(file);
    // Advice only: the picture is used either way.
    setPicked(null);
    imageSizeOf(file).then(setPicked);
  };
  const [picked, setPicked] = useState<{ w: number; h: number } | null>(null);

  return (
    <OnboardingStepWrapper stepKey="photo">
      <div className="text-center space-y-1">
        <h2 className="text-lg font-semibold text-foreground">Add your photo or logo</h2>
        <p className="text-sm text-muted-foreground">Optional. Customers like to see who they're calling.</p>
      </div>

      <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={handleChange} aria-label="Upload a photo or logo" />
      <input ref={cameraRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleChange} aria-label="Take a photo" />

      <button
        type="button"
        onClick={() => uploadRef.current?.click()}
        disabled={uploading}
        className="w-full min-h-[14rem] rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 flex flex-col items-center justify-center gap-3 p-6 transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="h-28 w-28 rounded-full overflow-hidden bg-card border-4 border-card shadow-md flex items-center justify-center text-primary font-bold text-4xl">
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : photoUrl ? (
            <img src={photoUrl} alt="Your photo or logo" className="h-full w-full object-cover" />
          ) : (
            initial || <ImagePlus className="h-9 w-9" />
          )}
        </span>
        <span className="text-sm font-medium text-foreground">
          {uploading ? "Adding your picture…" : photoUrl ? "Tap to change it" : "Tap to add your photo or logo"}
        </span>
      </button>

      <PhotoSizeHint spot="avatar" size={picked} className="text-center" />

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11 gap-1.5" disabled={uploading} onClick={() => cameraRef.current?.click()}>
          <Camera className="h-4 w-4" /> Take a photo
        </Button>
        <Button type="button" variant="outline" className="h-11 gap-1.5" disabled={uploading} onClick={() => uploadRef.current?.click()}>
          <ImagePlus className="h-4 w-4" /> Upload
        </Button>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" onClick={onBack} className="h-11 flex-1" disabled={uploading}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        {photoUrl ? (
          <Button onClick={onNext} className="h-11 flex-1" disabled={uploading}>
            Continue <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        ) : (
          <Button variant="secondary" onClick={onSkip} className="h-11 flex-1" disabled={uploading}>
            Skip for now
          </Button>
        )}
      </div>
    </OnboardingStepWrapper>
  );
}
