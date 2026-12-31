import { useState, type CSSProperties } from "react";
import { SquarePlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import InstallSteps from "@/components/pwa/InstallSteps";

/**
 * On a public card: keeps this pro's card on the visitor's home screen. One tap where the browser
 * offers it, otherwise the short steps. Hidden once installed and in the editor preview.
 */
export default function SaveCardToHomeScreen({ name, className, style }: { name: string; className?: string; style?: CSSProperties }) {
  const { allowed, ios, oneTap, install } = useInstallPrompt("card");
  const [open, setOpen] = useState(false);
  if (!allowed) return null;

  const save = async () => {
    if (oneTap) { await install(); return; }
    setOpen(true);
  };

  return (
    <>
      <button type="button" onClick={() => void save()} className={className} style={style}>
        <SquarePlus className="h-4 w-4" aria-hidden="true" />
        <span>Save to home screen</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen} modal={false}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Save {name}'s card to your home screen</DialogTitle>
            <DialogDescription>One tap next time you need them. It opens straight to this card.</DialogDescription>
          </DialogHeader>
          <InstallSteps ios={ios} what="This card" />
        </DialogContent>
      </Dialog>
    </>
  );
}
