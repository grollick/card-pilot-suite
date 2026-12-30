import { WALLET_PASS_SUPPORT } from "@/lib/cardTemplates";
import { useState } from "react";
import { Check, Eye, Link2, Nfc, QrCode, Share2, Wallet, Wifi } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import QRShareDialog from "./QRShareDialog";
import NFCShareDialog from "./NFCShareDialog";
import WalletPassDialog from "./WalletPassDialog";
import NetworkingModeDialog from "./NetworkingModeDialog";

type ShareDialog = "qr" | "nfc" | "wallet" | "networking" | null;

interface Props {
  handle?: string | null;
  name?: string | null;
  published: boolean;
  onPublishToggle: (val: boolean) => void;
  /** The phone sheet's open state lives with the page, so the bottom bar can open it too. */
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
}

const LIVE_ON = "Anyone with your link or QR code can open your card.";
const LIVE_OFF = "Your card is hidden. Your link and QR code say it isn't available.";

/** One Share button for the card editor: a dropdown on desktop, a bottom sheet on phones. */
/** Whether "Add to wallet" belongs in the Share menu: only once a wallet pass can really be made. */
export const walletShareReady = (support: { apple: boolean; google: boolean } = WALLET_PASS_SUPPORT): boolean => support.apple || support.google;

export default function CardShareMenu({ handle, name, published, onPublishToggle, sheetOpen, onSheetOpenChange }: Props) {
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<ShareDialog>(null);
  const [confirmOffline, setConfirmOffline] = useState(false);
  const [copied, setCopied] = useState(false);

  const url = handle ? `${window.location.origin}/${handle}` : "";
  const cardName = name || "Card";

  const closeMenus = () => { setMenuOpen(false); onSheetOpenChange(false); };
  const openDialog = (d: ShareDialog) => { closeMenus(); setDialog(d); };

  const copyLink = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleLive = () => {
    if (published) { closeMenus(); setConfirmOffline(true); }
    else onPublishToggle(true);
  };

  const actions = handle ? [
    { key: "copy", icon: copied ? Check : Link2, label: copied ? "Copied" : "Copy link", run: copyLink, keepOpen: true },
    { key: "qr", icon: QrCode, label: "Show QR code", run: () => openDialog("qr") },
    { key: "nfc", icon: Nfc, label: "Tap to share (NFC)", run: () => openDialog("nfc") },
    // Wallet passes are not switched on yet, so the item stays out of the menu until they are.
    ...(walletShareReady() ? [{ key: "wallet", icon: Wallet, label: "Add to wallet", run: () => openDialog("wallet") }] : []),
    { key: "networking", icon: Wifi, label: "Networking mode", run: () => openDialog("networking") },
  ] : [];

  const trigger = (
    <Button
      size="sm"
      className="h-11 lg:h-8 shrink-0 gap-1.5 rounded-lg px-3.5 text-xs font-semibold shadow-sm transition-transform duration-100 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      {...(isMobile ? { onClick: () => onSheetOpenChange(true) } : {})}
    >
      <Share2 className="h-4 w-4" /> Share
    </Button>
  );

  const sheetRow =
    "flex min-h-[52px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors";

  return (
    <>
      {isMobile ? trigger : (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-50 w-72 bg-popover p-1.5">
            {actions.map((a) => (
              <DropdownMenuItem
                key={a.key}
                className="gap-3 py-2.5 text-sm"
                onSelect={(e) => { if (a.keepOpen) e.preventDefault(); a.run(); }}
              >
                <a.icon className="h-4 w-4 text-primary" /> {a.label}
              </DropdownMenuItem>
            ))}
            {handle && (
              <DropdownMenuItem asChild className="gap-3 py-2.5 text-sm">
                <a href={`/${handle}`} target="_blank" rel="noreferrer">
                  <Eye className="h-4 w-4 text-primary" /> Preview as visitor
                </a>
              </DropdownMenuItem>
            )}
            {handle && <DropdownMenuSeparator />}
            <DropdownMenuItem
              role="menuitemcheckbox"
              aria-checked={published}
              className="items-start gap-3 py-2.5"
              onSelect={(e) => { e.preventDefault(); toggleLive(); }}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Card is live</p>
                <p className="text-xs text-muted-foreground">{published ? LIVE_ON : LIVE_OFF}</p>
              </div>
              <Switch checked={published} tabIndex={-1} aria-hidden className="pointer-events-none mt-0.5 shrink-0" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <Drawer open={sheetOpen} onOpenChange={onSheetOpenChange} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[90dvh]">
          <DrawerHeader className="pb-1 text-left">
            <DrawerTitle className="text-base">Share your card</DrawerTitle>
            <DrawerDescription className="sr-only">Ways to share your card, and whether it is live.</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-2 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            {actions.map((a) => (
              <button key={a.key} type="button" className={sheetRow} onClick={a.run}>
                <a.icon className="h-5 w-5 shrink-0 text-primary" /> {a.label}
              </button>
            ))}
            {handle && (
              <a href={`/${handle}`} target="_blank" rel="noreferrer" className={sheetRow} onClick={() => onSheetOpenChange(false)}>
                <Eye className="h-5 w-5 shrink-0 text-primary" /> Preview as visitor
              </a>
            )}
            <div className="my-1 h-px bg-border" />
            <label htmlFor="card-live-switch" className="flex min-h-[60px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">Card is live</span>
                <span className="block text-xs text-muted-foreground">{published ? LIVE_ON : LIVE_OFF}</span>
              </span>
              <Switch id="card-live-switch" checked={published} onCheckedChange={toggleLive} className="shrink-0" />
            </label>
          </div>
        </DrawerContent>
      </Drawer>

      {handle && (
        <>
          <QRShareDialog url={url} name={cardName} hideTrigger open={dialog === "qr"} onOpenChange={(o) => !o && setDialog(null)} />
          <NFCShareDialog url={url} name={cardName} hideTrigger open={dialog === "nfc"} onOpenChange={(o) => !o && setDialog(null)} />
          <WalletPassDialog handle={handle} name={cardName} hideTrigger open={dialog === "wallet"} onOpenChange={(o) => !o && setDialog(null)} />
        </>
      )}
      <NetworkingModeDialog open={dialog === "networking"} onOpenChange={(o) => !o && setDialog(null)} />

      <AlertDialog open={confirmOffline} onOpenChange={setConfirmOffline}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Take your card offline?</AlertDialogTitle>
            <AlertDialogDescription>
              Anyone who opens your link or scans your QR code will see that it isn't available.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it live</AlertDialogCancel>
            <AlertDialogAction onClick={() => onPublishToggle(false)}>Take offline</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
