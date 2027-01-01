import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { QrCode, Download, Copy, Check, Share2 } from "lucide-react";
import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";
import { useBrandLogoContext } from "./BrandLogoContext";
import { LOGO_PLACE_BG, logoReadsOn } from "@/lib/brandLogoPick";

interface QRShareDialogProps {
  url: string;
  name?: string;
  size?: number;
  /** Open state, when another control (the Share menu) opens this dialog. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Hide the built-in button when another control opens the dialog. */
  hideTrigger?: boolean;
  /** The logo in the middle of the code. Left out, the pro's brand logo is used where the page provides it. */
  logoUrl?: string | null;
}

export default function QRShareDialog({ url, name = "Card", size = 200, open, onOpenChange, hideTrigger, logoUrl: givenLogo }: QRShareDialogProps) {
  const brand = useBrandLogoContext();
  // The copy of the logo that reads on the code's white background; none when no copy would be seen there.
  const logoUrl = givenLogo !== undefined ? givenLogo : logoReadsOn(brand, LOGO_PLACE_BG.qr);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<HTMLDivElement>(null);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  }, [url]);

  const handleDownload = useCallback(() => {
    const svg = svgRef.current?.querySelector("svg");
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    canvas.width = size * 2;
    canvas.height = size * 2;
    const save = () => {
      const link = document.createElement("a");
      link.download = `${name.replace(/\s+/g, "-").toLowerCase()}-qr.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.onload = () => {
      ctx?.drawImage(img, 0, 0, size * 2, size * 2);
      if (!logoUrl || !ctx) return save();
      // A picture inside the code's drawing is not carried into the saved file, so the logo is drawn onto it here.
      const mark = new Image();
      mark.crossOrigin = "anonymous";
      mark.onload = () => {
        const box = size * 2 * 0.22, k = Math.min(box / mark.width, box / mark.height);
        const w = mark.width * k, h = mark.height * k;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(size - box / 2, size - box / 2, box, box);
        ctx.drawImage(mark, size - w / 2, size - h / 2, w, h);
        save();
      };
      mark.onerror = save;
      mark.src = logoUrl;
    };
    img.src = "data:image/svg+xml;base64," + btoa(svgData);
  }, [name, size, logoUrl]);

  const handleNativeShare = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name}'s Card`, url });
      } catch {}
    }
  }, [name, url]);

  return (
    <Dialog modal={false} open={open} onOpenChange={onOpenChange}>
      {!hideTrigger && <DialogTrigger asChild>
        <button className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-3 text-foreground shadow-sm hover:bg-accent transition-colors w-full">
          <QrCode className="h-5 w-5 text-primary" />
          <span className="text-[10px] font-medium text-foreground">QR Code</span>
        </button>
      </DialogTrigger>}
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-center">Share {name}'s Card</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-4">
          <div ref={svgRef} className="p-4 bg-white rounded-2xl shadow-sm">
            <QRCodeSVG
              value={url}
              size={size}
              bgColor="#ffffff"
              fgColor="#000000"
              level={logoUrl ? "H" : "M"}
              includeMargin={false}
              imageSettings={logoUrl ? { src: logoUrl, height: Math.round(size * 0.22), width: Math.round(size * 0.22), excavate: true, crossOrigin: "anonymous" } : undefined}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center break-all max-w-[200px]">{url}</p>
          <div className="flex gap-2 w-full">
            <Button onClick={handleCopy} variant="outline" className="flex-1" size="sm">
              {copied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
              {copied ? "Copied" : "Copy Link"}
            </Button>
            <Button onClick={handleDownload} variant="outline" className="flex-1" size="sm">
              <Download className="h-4 w-4 mr-1" /> Save QR
            </Button>
          </div>
          {typeof navigator.share === "function" && (
            <Button onClick={handleNativeShare} className="w-full shadow-glow" size="sm">
              <Share2 className="h-4 w-4 mr-1" /> Share
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
