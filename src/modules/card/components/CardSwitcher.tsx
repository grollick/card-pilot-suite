import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, ChevronDown, Plus, Star, Trash2, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  useMyCards, useCreateCard, useDeleteCard, useSetPrimaryCard,
  useProfessionOptions, useCardAllowance, slugifyCard,
} from "@/hooks/useCards";
import AskForMoreRoom from "@/components/beta/AskForMoreRoom";
import { CARD_PAUSED_LABEL, cardLimitMessage } from "@/lib/cardLimits";
import { tierPrice } from "@/lib/planTiers";

/** Which box is open: the new-card form, the upgrade note, the paused-card note or the delete check. */
type Box = null | "new" | "upgrade" | "paused" | "delete";


interface Props {
  handle?: string | null;
  activeCardId?: string | null;
}

export default function CardSwitcher({ handle, activeCardId }: Props) {
  const [, setSearchParams] = useSearchParams();
  const { data: cards = [] } = useMyCards();
  const { data: professions = [] } = useProfessionOptions();
  const { limit, canAddMore, isPaused, planReady, cardsReady } = useCardAllowance();
  const createCard = useCreateCard();
  const deleteCard = useDeleteCard();
  const setPrimary = useSetPrimaryCard();

  const [box, setBox] = useState<Box>(null);
  // A box opens once the menu has closed and let go of the keyboard focus.
  // Opening it while the menu is still closing made the menu hand focus back to its button, which shut the box at once.
  const boxAfterMenu = useRef<Box>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [company, setCompany] = useState("");
  const [professionId, setProfessionId] = useState<string>("");

  const main = cards.find((c) => c.is_primary) ?? cards[0];
  const picked = cards.find((c) => c.id === activeCardId);
  const active = picked && !isPaused(picked) ? picked : main;
  const activeName = active?.label || active?.company || "Main card";
  const target = cards.find((c) => c.id === targetId) ?? null;
  const nameOf = (c: { label: string | null; company: string | null }) => c.label || c.company || "Main card";

  // A paused card, or one that no longer exists, is never left open in the editor.
  useEffect(() => {
    if (!activeCardId || !cardsReady || !planReady) return;
    if (!picked || isPaused(picked)) setSearchParams({}, { replace: true });
  }, [activeCardId, cardsReady, planReady, picked, isPaused, setSearchParams]);

  const selectCard = (id: string, isPrimary: boolean) => {
    if (isPrimary) setSearchParams({});
    else setSearchParams({ card: id });
  };

  const handleCreate = async () => {
    const finalSlug = slugifyCard(slug || label);
    if (!label.trim() || !finalSlug) {
      toast.error("Give the card a name first");
      return;
    }
    if (cards.some((c) => (c.slug || "").toLowerCase() === finalSlug)) {
      toast.error("You already have a card at that address");
      return;
    }
    try {
      const created = await createCard.mutateAsync({
        label: label.trim(),
        slug: finalSlug,
        company: company.trim() || null,
        profession_id: professionId || null,
      });
      toast.success("New card created");
      setBox(null);
      setLabel(""); setSlug(""); setCompany(""); setProfessionId("");
      setSearchParams({ card: (created as any).id });
    } catch (e: any) {
      // The server has the last word on the plan's card limit.
      if (cardLimitMessage(e)) { setBox("upgrade"); return; }
      toast.error(e?.code === "23505" ? "You already have a card at that address" : (e.message || "Could not create the card"));
    }
  };

  const handleDelete = () => {
    if (!target || target.is_primary) return;
    deleteCard.mutate(target.id, {
      onSuccess: () => {
        toast.success("Card deleted");
        setBox(null);
        if (target.id === activeCardId) setSearchParams({});
      },
      onError: (e: any) => toast.error(e?.message || "Could not delete the card"),
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-[11px] max-w-[190px]">
            <Layers className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{activeName}</span>
            <ChevronDown className="h-3 w-3 opacity-50 shrink-0" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-72 z-50 bg-popover"
          onCloseAutoFocus={(e) => {
            if (!boxAfterMenu.current) return;
            const next = boxAfterMenu.current;
            boxAfterMenu.current = null;
            e.preventDefault();
            setBox(next);
          }}
        >
          <DropdownMenuLabel className="text-[11px] text-muted-foreground">
            Your cards {limit !== -1 && `(${cards.length}/${limit})`}
          </DropdownMenuLabel>
          {cards.map((c) => {
            const paused = isPaused(c);
            return (
              <DropdownMenuItem
                key={c.id}
                data-card-item={c.id}
                data-card-paused={paused ? "true" : undefined}
                className="flex items-center gap-2 text-xs"
                onSelect={() => {
                  if (paused) { setTargetId(c.id); boxAfterMenu.current = "paused"; }
                  else selectCard(c.id, c.is_primary);
                }}
              >
                {c.id === active?.id ? <Check className="h-3.5 w-3.5 text-primary" /> : <span className="w-3.5" />}
                <div className={`min-w-0 flex-1 ${paused ? "opacity-60" : ""}`}>
                  <p className="truncate font-medium">{nameOf(c)}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {paused ? CARD_PAUSED_LABEL : `/${handle}${c.slug && !c.is_primary ? `/${c.slug}` : ""}`}
                  </p>
                </div>
                {c.is_primary && <Badge variant="secondary" className="text-[9px]">Main</Badge>}
                {paused && <Badge variant="outline" className="text-[9px]">Paused</Badge>}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-xs gap-2"
            onSelect={() => { boxAfterMenu.current = canAddMore ? "new" : "upgrade"; }}
          >
            <Plus className="h-3.5 w-3.5" /> New card
          </DropdownMenuItem>
          {active && !active.is_primary && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-xs gap-2"
                onSelect={() => setPrimary.mutate(active.id, {
                  onSuccess: () => { toast.success("This is now your main card"); setSearchParams({}); },
                  onError: (e: any) => toast.error(cardLimitMessage(e) || e?.message || "Could not change the main card"),
                })}
              >
                <Star className="h-3.5 w-3.5" /> Make this my main card
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-xs gap-2 text-destructive focus:text-destructive"
                onSelect={() => { setTargetId(active.id); boxAfterMenu.current = "delete"; }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete this card
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={box === "upgrade" || box === "paused"} onOpenChange={(o) => !o && setBox(null)} modal={false}>
        <DialogContent className="sm:max-w-sm z-50" data-card-upgrade>
          <DialogHeader>
            <DialogTitle>{box === "paused" ? "This card is paused" : "Extra cards are part of Ultra"}</DialogTitle>
            <DialogDescription>
              {box === "paused"
                ? "Your plan covers one card. This card is saved, but customers can't see it until you upgrade to Ultra. Your main card keeps working."
                : `Ultra ($${tierPrice("ultra")} a month) lets you keep a separate card for each trade or business, each with its own web address. Your main card stays as it is.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            {box === "paused" && target && (
              <Button variant="ghost" className="text-destructive hover:text-destructive sm:mr-auto" onClick={() => setBox("delete")}>
                Delete this card
              </Button>
            )}
            <Button variant="ghost" onClick={() => setBox(null)}>Not now</Button>
            <AskForMoreRoom limit="More cards" label="See plans" />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={box === "delete" && !!target} onOpenChange={(o) => !o && setBox(null)} modal={false}>
        <DialogContent className="sm:max-w-sm z-50" data-card-delete>
          <DialogHeader>
            <DialogTitle>Delete this card?</DialogTitle>
            <DialogDescription>
              {target ? `"${nameOf(target)}" and its page at guzzl.pro/${handle}/${target.slug ?? ""} will be removed for good. ` : ""}
              Your other cards are not changed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBox(null)}>Keep it</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteCard.isPending}>Delete card</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={box === "new"} onOpenChange={(o) => !o && setBox(null)} modal={false}>
        <DialogContent className="sm:max-w-md z-50">
          <DialogHeader>
            <DialogTitle>New card</DialogTitle>
            <DialogDescription>
              Give this card its own trade and business name. It gets its own web address.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Card name</Label>
              <Input
                value={label}
                placeholder="e.g. Plumbing"
                onChange={(e) => {
                  setLabel(e.target.value);
                  if (!slug) setSlug(slugifyCard(e.target.value));
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Web address</Label>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="shrink-0">guzzl.pro/{handle}/</span>
                <Input
                  value={slug}
                  placeholder="plumbing"
                  onChange={(e) => setSlug(slugifyCard(e.target.value))}
                  className="h-8"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Business name (optional)</Label>
              <Input value={company} placeholder="e.g. North Star Plumbing" onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Trade (optional)</Label>
              <Select value={professionId} onValueChange={setProfessionId}>
                <SelectTrigger><SelectValue placeholder="Choose a trade" /></SelectTrigger>
                <SelectContent className="z-50 bg-popover max-h-64">
                  {professions.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBox(null)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createCard.isPending}>Create card</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
