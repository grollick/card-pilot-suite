import { isMultiDayBooking } from "@/lib/longJobBooking";
import PageHelpBanner from "@/components/PageHelpBanner";
import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Textarea } from "@/components/ui/textarea";
import { tierAtLeast } from "@/lib/planTiers";
import { DEFAULT_REMINDER_MESSAGE, REMINDER_LIMITS, REPEAT_MIN_TIER, fillReminderMessage, monthsLabel } from "@/lib/repeatBusiness";

const REMINDER_CHOICES = [1, 2, 3, 6, 12, 18, 24];
import {
  Calendar, Clock, Plus, Settings, Loader2, CheckCircle2,
  XCircle, AlertCircle, MoreHorizontal, User, Phone, Mail
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { motion } from "framer-motion";
import { format, startOfMonth } from "date-fns";
import { toast } from "sonner";
import {
  useBookingServices, useCreateService, useUpdateService,
  useBookings, useUpdateBooking, bookingStatusMessage,
  useAvailability, useUpsertAvailability,
} from "@/hooks/useBookings";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import UpgradePrompt from "@/components/UpgradePrompt";
import { FREE_SERVICE_MESSAGE, freeLimitMessage } from "@/lib/freeLimits";
import { useCard } from "@/hooks/useCard";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatServicePrice, formatServiceDuration } from "@/lib/serviceDisplay";
import DepositSettingsCard from "@/modules/booking/components/DepositSettingsCard";
import { useDepositSettings } from "@/hooks/useDeposits";
import { depositFor, depositState, formatDeposit } from "@/lib/deposits";

const statusColors: Record<string, string> = {
  requested: "bg-[hsl(var(--warning))]/10 text-[hsl(var(--warning))]",
  pending: "bg-[hsl(var(--warning))]/10 text-[hsl(var(--warning))]",
  confirmed: "bg-[hsl(var(--success))]/10 text-[hsl(var(--success))]",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
  no_show: "bg-destructive/10 text-destructive",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function BookingManager() {
  const navigate = useNavigate();
  const { data: services = [], isLoading: sLoading } = useBookingServices();
  const { data: bookings = [], isLoading: bLoading } = useBookings();
  const { data: availability = [], isLoading: aLoading } = useAvailability();
  const createService = useCreateService();
  const updateService = useUpdateService();
  const updateBooking = useUpdateBooking();
  const upsertAvailability = useUpsertAvailability();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: depositSetup } = useDepositSettings();
  const { planKey, checkLimit } = usePlanLimits();
  const canRemind = tierAtLeast(planKey, REPEAT_MIN_TIER);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeFeature, setUpgradeFeature] = useState("");
  const queryClient = useQueryClient();
  const { data: primaryCard } = useCard();
  const [savingOnline, setSavingOnline] = useState(false);
  const cardSections: any[] = Array.isArray(primaryCard?.sections_json) ? (primaryCard!.sections_json as any[]) : [];
  const onlineBookingOn = cardSections.some((sec) => sec.id === "booking" && sec.enabled);

  // Turns the card's booking section on or off.
  const setOnlineBooking = async (on: boolean) => {
    if (!primaryCard) return;
    setSavingOnline(true);
    const next = cardSections.some((sec) => sec.id === "booking")
      ? cardSections.map((sec) => (sec.id === "booking" ? { ...sec, enabled: on } : sec))
      : [...cardSections, { id: "booking", label: "Booking", enabled: on, content: { bookingHeading: "Book an Appointment" } }];
    const { error } = await supabase.from("cards").update({ sections_json: next }).eq("id", primaryCard.id);
    setSavingOnline(false);
    if (error) { toast.error("Couldn't save. Please try again."); return; }
    await queryClient.invalidateQueries({ queryKey: ["cards"] });
    toast.success(on ? "Online booking is on" : "Online booking is off");
  };

  // New service dialog
  const [newOpen, setNewOpen] = useState(false);
  const [sName, setSName] = useState("");
  const [sDuration, setSDuration] = useState("30");
  const [sPrice, setSPrice] = useState("");
  const [sDesc, setSDesc] = useState("");

  // Availability editing
  const [editingAvail, setEditingAvail] = useState(false);
  const [activeTab, setActiveTab] = useState("bookings");
  const [availDays, setAvailDays] = useState<Record<number, { enabled: boolean; start: string; end: string }>>({});

  // Init availability state from DB
  useMemo(() => {
    if (availability.length > 0 && !editingAvail) {
      const map: Record<number, { enabled: boolean; start: string; end: string }> = {};
      for (let d = 0; d < 7; d++) {
        const rule = availability.find((r) => r.day_of_week === d);
        map[d] = rule
          ? { enabled: true, start: rule.start_time.slice(0, 5), end: rule.end_time.slice(0, 5) }
          : { enabled: false, start: "09:00", end: "17:00" };
      }
      setAvailDays(map);
    } else if (availability.length === 0 && Object.keys(availDays).length === 0) {
      const map: Record<number, { enabled: boolean; start: string; end: string }> = {};
      for (let d = 0; d < 7; d++) {
        map[d] = { enabled: d < 5, start: "09:00", end: "17:00" };
      }
      setAvailDays(map);
    }
  }, [availability]);

  const handleCreateService = async () => {
    if (!sName.trim()) return;
    if (checkLimit("booking_services", services.length)) {
      setNewOpen(false);
      setUpgradeFeature("services");
      setUpgradeOpen(true);
      return;
    }
    try {
      await createService.mutateAsync({
        name: sName,
        duration_min: parseInt(sDuration) || 30,
        price: sPrice ? parseFloat(sPrice) : null,
        description: sDesc || null,
      });
    } catch (err) {
      // The server refuses a fourth service on Free, even if this screen missed it.
      if (freeLimitMessage(err)) { setNewOpen(false); setUpgradeFeature("services"); setUpgradeOpen(true); }
      else toast.error("Couldn't save the service. Please try again.");
      return;
    }
    toast.success("Service created");
    setSName(""); setSDuration("30"); setSPrice(""); setSDesc("");
    setNewOpen(false);
  };

  const handleSaveAvailability = async () => {
    const rules = Object.entries(availDays)
      .filter(([_, v]) => v.enabled)
      .map(([d, v]) => ({
        day_of_week: parseInt(d),
        start_time: v.start,
        end_time: v.end,
      }));
    await upsertAvailability.mutateAsync(rules);
    toast.success("Availability saved");
    setEditingAvail(false);
  };

  const STATUS_LABELS: Record<string, string> = {
    confirmed: "Booking confirmed", cancelled: "Booking cancelled", completed: "Booking completed",
    no_show: "Marked as no-show", pending: "Booking pending", requested: "Booking requested",
  };
  const handleStatusChange = async (bookingId: string, status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show" | "requested") => {
    setBusyId(bookingId);
    try {
      const result = await updateBooking.mutateAsync({ id: bookingId, status });
      const msg = bookingStatusMessage(STATUS_LABELS[status], result);
      if (result?.emailAttempted && result.hasEmail && !result.emailQueued) toast.warning(msg);
      else toast.success(msg);
    } catch {
      toast.error("Couldn't update the booking. Please try again.");
    } finally {
      setBusyId(null);
    }
  };
  // "Mark deposit received": the pro's own word that the money reached them. It also confirms the booking.
  const handleDepositReceived = async (b: any) => {
    setBusyId(b.id);
    try {
      const result = await updateBooking.mutateAsync({ id: b.id, status: b.status === "completed" ? "completed" : "confirmed", depositReceived: true });
      toast.success(bookingStatusMessage(`Deposit of ${formatDeposit(Number(b.deposit_amount))} marked received`, result));
    } catch {
      toast.error("Couldn't update the booking. Please try again.");
    } finally {
      setBusyId(null);
    }
  };
  const handleCancelBooking = (bookingId: string) => {
    if (window.confirm("Cancel this booking? The time opens up again.")) handleStatusChange(bookingId, "cancelled");
  };
  const depositBadge = (b: any) => {
    const state = b.status === "cancelled" ? "none" : depositState(b);
    if (state === "none") return null;
    return (
      <span data-deposit={state} className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${state === "pending" ? "bg-[hsl(var(--warning))]/10 text-[hsl(var(--warning))]" : "bg-primary/10 text-primary"}`}>
        {state === "pending" ? "Deposit pending" : "Deposit received"} · {formatDeposit(Number(b.deposit_amount))}
      </span>
    );
  };
  const depositWaiting = (b: any) => b.status !== "cancelled" && depositState(b) === "pending";
  const handleDecline = (bookingId: string) => {
    if (window.confirm("Decline this booking?")) handleStatusChange(bookingId, "cancelled");
  };
  const isWaiting = (status: string) => status === "requested" || status === "pending";

  const renderMenu = (b: any) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="More actions">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {b.status !== "confirmed" && (
          <DropdownMenuItem onClick={() => handleStatusChange(b.id, "confirmed")}>
            <CheckCircle2 className="h-4 w-4 mr-2 text-[hsl(var(--success))]" /> Confirm
          </DropdownMenuItem>
        )}
        {b.status !== "completed" && (
          <DropdownMenuItem onClick={() => handleStatusChange(b.id, "completed")}>
            <CheckCircle2 className="h-4 w-4 mr-2" /> Complete
          </DropdownMenuItem>
        )}
        {b.status !== "cancelled" && (
          <DropdownMenuItem onClick={() => handleStatusChange(b.id, "cancelled")}>
            <XCircle className="h-4 w-4 mr-2 text-destructive" /> Cancel
          </DropdownMenuItem>
        )}
        {b.status !== "no_show" && (
          <DropdownMenuItem onClick={() => handleStatusChange(b.id, "no_show")}>
            <AlertCircle className="h-4 w-4 mr-2" /> No Show
          </DropdownMenuItem>
        )}
        {b.lead_id && (
          <DropdownMenuItem onClick={() => navigate(`/app/contacts/${b.lead_id}`)}>
            <User className="h-4 w-4 mr-2" /> View Contact
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const isLoading = sLoading || bLoading || aLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Bookings</h1>
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHelpBanner
        storageKey="bookings"
        tooltip="Customers who book appointments appear here. Set your availability and add services to start accepting bookings."
        videoTitle="How customers schedule appointments"
        videoDuration="2 min"
      />
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bookings</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {bookings.length} total bookings · {services.filter((s) => s.active).length} active services
          </p>
        </div>
        <Dialog open={newOpen} onOpenChange={setNewOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-glow"><Plus className="h-4 w-4 mr-2" /> Add Service</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Service</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Service name *" value={sName} onChange={(e) => setSName(e.target.value)} />
              <Input placeholder="Description" value={sDesc} onChange={(e) => setSDesc(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Duration (min)</label>
                  <Select value={sDuration} onValueChange={setSDuration}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[15, 30, 45, 60, 90, 120].map((m) => (
                        <SelectItem key={m} value={String(m)}>{m} min</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Price (optional)</label>
                  <Input type="number" placeholder="0" value={sPrice} onChange={(e) => setSPrice(e.target.value)} />
                </div>
              </div>
              <Button onClick={handleCreateService} disabled={createService.isPending} className="w-full">Create Service</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {primaryCard && (
        <div className="rounded-xl border border-border bg-card p-4">
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Let customers book me online</span>
            <Switch checked={onlineBookingOn} disabled={savingOnline} onCheckedChange={setOnlineBooking} />
          </label>
          <p className="text-xs text-muted-foreground mt-1">Customers can book during the hours on the Availability tab.</p>
        </div>
      )}

      <DepositSettingsCard />

      {services.length > 0 && availability.length === 0 && (
        <div className="flex items-center justify-between gap-3 flex-wrap border-l-2 border-primary pl-4">
          <p className="text-sm font-medium">Set your hours so customers can book you</p>
          <Button variant="outline" onClick={() => { setActiveTab("availability"); setEditingAvail(true); }}>
            <Clock className="h-4 w-4 mr-2" /> Set your hours
          </Button>
        </div>
      )}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="bookings">Bookings ({bookings.length})</TabsTrigger>
          <TabsTrigger value="services">Services ({services.length})</TabsTrigger>
          <TabsTrigger value="availability">Availability</TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="mt-4">
          {bookings.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No bookings yet. Share your card to start receiving bookings.
            </div>
          ) : (
            <>
            <div className="space-y-3 sm:hidden">
              {bookings.map((b: any) => (
                <div key={b.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{b.customer_name}</p>
                      <p className="text-sm text-muted-foreground">{b.booking_services?.name ?? "—"}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[b.status] ?? "bg-muted text-muted-foreground"}`}>{b.status}</span>
                      {renderMenu(b)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    {isMultiDayBooking(b.start_datetime, b.end_datetime)
                      ? `${format(new Date(b.start_datetime), "EEE, MMM d · h:mm a")} – ${format(new Date(b.end_datetime), "EEE, MMM d · h:mm a")}`
                      : format(new Date(b.start_datetime), "EEE, MMM d · h:mm a")}
                  </div>
                  {(b.customer_phone || b.customer_email) && (
                    <div className="flex flex-col gap-1 text-sm">
                      {b.customer_phone && (
                        <a href={`tel:${b.customer_phone}`} className="inline-flex items-center gap-1.5 text-primary min-h-[32px]">
                          <Phone className="h-3.5 w-3.5" /> {b.customer_phone}
                        </a>
                      )}
                      {b.customer_email && (
                        <a href={`mailto:${b.customer_email}`} className="inline-flex items-center gap-1.5 text-primary min-h-[32px] break-all">
                          <Mail className="h-3.5 w-3.5" /> {b.customer_email}
                        </a>
                      )}
                    </div>
                  )}
                  {depositBadge(b)}
                  {depositWaiting(b) && (
                    <div className="flex flex-col gap-2">
                      <Button className="w-full min-h-[44px]" disabled={busyId === b.id} onClick={() => handleDepositReceived(b)}>
                        {busyId === b.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Mark deposit received
                      </Button>
                      <Button variant="outline" className="w-full min-h-[44px]" disabled={busyId === b.id} onClick={() => handleCancelBooking(b.id)}>
                        Cancel booking
                      </Button>
                    </div>
                  )}
                  {isWaiting(b.status) && !depositWaiting(b) && (
                    <div className="flex flex-col gap-2">
                      <Button className="w-full min-h-[44px]" disabled={busyId === b.id} onClick={() => handleStatusChange(b.id, "confirmed")}>
                        {busyId === b.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Confirm
                      </Button>
                      <Button variant="outline" className="w-full min-h-[44px]" disabled={busyId === b.id} onClick={() => handleDecline(b.id)}>
                        Decline
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hidden sm:block rounded-xl border border-border bg-card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs">Customer</th>
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs ">Service</th>
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs">Date & Time</th>
                    <th className="text-left p-3 font-medium text-muted-foreground text-xs">Status</th>
                    <th className="w-32" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b: any) => (
                    <tr key={b.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="p-3">
                        <p className="font-medium">{b.customer_name}</p>
                        {b.customer_email && <p className="text-xs text-muted-foreground">{b.customer_email}</p>}
                      </td>
                      <td className="p-3 text-muted-foreground ">
                        {b.booking_services?.name ?? "—"}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 text-sm">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                          {isMultiDayBooking(b.start_datetime, b.end_datetime)
                            ? `${format(new Date(b.start_datetime), "MMM d · h:mm a")} – ${format(new Date(b.end_datetime), "MMM d, yyyy · h:mm a")}`
                            : format(new Date(b.start_datetime), "MMM d, yyyy · h:mm a")}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[b.status] ?? "bg-muted text-muted-foreground"}`}>
                            {b.status}
                          </span>
                          {depositBadge(b)}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          {depositWaiting(b) && (
                            <>
                              <Button size="sm" disabled={busyId === b.id} onClick={() => handleDepositReceived(b)}>
                                {busyId === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}Mark deposit received
                              </Button>
                              <Button size="sm" variant="outline" disabled={busyId === b.id} onClick={() => handleCancelBooking(b.id)}>Cancel booking</Button>
                            </>
                          )}
                          {isWaiting(b.status) && !depositWaiting(b) && (
                            <Button size="sm" disabled={busyId === b.id} onClick={() => handleStatusChange(b.id, "confirmed")}>
                              {busyId === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}Confirm
                            </Button>
                          )}
                          {renderMenu(b)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
            </>
          )}
        </TabsContent>

        <TabsContent value="services" className="mt-4">
          {services.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No services yet. Add your first service to enable booking.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((s: any) => (
                <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className={`rounded-xl border border-border bg-card p-5 hover:shadow-card transition-shadow ${!s.active ? "opacity-50" : ""}`}>
                  <div className="flex items-start justify-between">
                    <h3 className="font-semibold">{s.name}</h3>
                    <Switch
                      checked={s.active}
                      onCheckedChange={(val) => updateService.mutate({ id: s.id, active: val }, {
                        // The server refuses switching a fourth service on for Free accounts.
                        onError: (err) => { if (freeLimitMessage(err)) { setUpgradeFeature("services"); setUpgradeOpen(true); } },
                      })}
                    />
                  </div>
                  {s.description && <p className="text-sm text-muted-foreground mt-1">{s.description}</p>}
                  <div className="flex items-center gap-3 mt-3 text-sm text-muted-foreground">
                    {formatServiceDuration(s.duration_min) && (
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatServiceDuration(s.duration_min)}</span>
                    )}
                    {formatServicePrice(s.price) && (
                      <span className="font-medium text-foreground">{formatServicePrice(s.price)}</span>
                    )}
                  </div>
                  {depositSetup?.settings.enabled && depositSetup.hasLink && (
                    <div className="mt-3 pt-3 border-t border-border/60 space-y-2" data-service-deposit={s.id}>
                      <div className="flex items-center gap-2">
                        <Select value={s.deposit_mode ?? "default"}
                          onValueChange={(mode) => updateService.mutate({ id: s.id, deposit_mode: mode === "default" ? null : (mode as "none" | "fixed" | "percent"), deposit_value: mode === "fixed" || mode === "percent" ? Number(s.deposit_value) || 0 : null })}>
                          <SelectTrigger className="h-9 text-xs" aria-label={`Deposit for ${s.name}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="default">Deposit: my usual</SelectItem>
                            <SelectItem value="none">No deposit</SelectItem>
                            <SelectItem value="fixed">Fixed amount ($)</SelectItem>
                            <SelectItem value="percent">Percent of price (%)</SelectItem>
                          </SelectContent>
                        </Select>
                        {(s.deposit_mode === "fixed" || s.deposit_mode === "percent") && (
                          <Input type="number" min={0} className="h-9 w-24 text-xs" aria-label={`Deposit value for ${s.name}`} defaultValue={s.deposit_value ?? ""} key={`${s.id}-${s.deposit_mode}-${s.deposit_value}`}
                            onBlur={(e) => { const n = Number(e.target.value) || 0; if (n !== Number(s.deposit_value)) updateService.mutate({ id: s.id, deposit_value: n }); }} />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {depositFor(depositSetup.settings, s) > 0 ? `Customers are asked for ${formatDeposit(depositFor(depositSetup.settings, s))} when they book this.` : "No deposit is asked for this service."}
                      </p>
                    </div>
                  )}
                  <div className="mt-3 pt-3 border-t border-border/60 space-y-2" data-service-reminder={s.id}>
                    {canRemind ? (
                      <>
                        <Select value={String((s as any).reminder_months ?? 0)}
                          onValueChange={(v) => updateService.mutate({ id: s.id, reminder_months: Number(v) || null })}>
                          <SelectTrigger className="h-9 text-xs" aria-label={`Reminder for ${s.name}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">Remind customers: off</SelectItem>
                            {REMINDER_CHOICES.map((m) => <SelectItem key={m} value={String(m)}>Remind customers {monthsLabel(m)} after</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {(s as any).reminder_months ? (
                          <>
                            <Textarea rows={2} maxLength={REMINDER_LIMITS.messageChars} aria-label={`Reminder message for ${s.name}`}
                              defaultValue={(s as any).reminder_message || DEFAULT_REMINDER_MESSAGE} key={`${s.id}-${(s as any).reminder_message ?? ""}`}
                              onBlur={(e) => { const v = e.target.value.trim(); const next = !v || v === DEFAULT_REMINDER_MESSAGE ? null : v; if (next !== ((s as any).reminder_message ?? null)) updateService.mutate({ id: s.id, reminder_message: next }); }} />
                            <p className="text-[11px] text-muted-foreground">
                              <span className="font-semibold">Example:</span> {fillReminderMessage((s as any).reminder_message || DEFAULT_REMINDER_MESSAGE, { firstName: "Sam", business: "your business", service: s.name, months: (s as any).reminder_months })} Then a Book button for this service.
                              Sent once per finished booking, by email, only to customers who ticked the reminders box themselves.
                            </p>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-[11px] text-muted-foreground" data-testid="service-reminder-locked">
                        Remind customers when their next {s.name} is due. Comes with Pro and above. <Link to="/app/plans" className="underline underline-offset-4">See plans</Link>
                      </p>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="availability" className="mt-4">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="rounded-xl border border-border bg-card p-5 max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-primary" />
                <h2 className="font-semibold">Weekly Availability</h2>
              </div>
              {!editingAvail ? (
                <Button variant="outline" size="sm" onClick={() => setEditingAvail(true)}>Edit</Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setEditingAvail(false)}>Cancel</Button>
                  <Button size="sm" onClick={handleSaveAvailability} disabled={upsertAvailability.isPending}>Save</Button>
                </div>
              )}
            </div>
            <div className="space-y-3">
              {DAYS.map((day, i) => {
                const rule = availDays[i];
                if (!rule) return null;
                return (
                  <div key={day} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm font-medium w-10">{day}</span>
                    {editingAvail ? (
                      <>
                        <Switch
                          checked={rule.enabled}
                          onCheckedChange={(val) => setAvailDays((p) => ({ ...p, [i]: { ...p[i], enabled: val } }))}
                        />
                        {rule.enabled && (
                          <div className="flex items-center gap-1.5 text-sm">
                            <Input
                              type="time"
                              value={rule.start}
                              onChange={(e) => setAvailDays((p) => ({ ...p, [i]: { ...p[i], start: e.target.value } }))}
                              className="h-8 w-24 text-xs"
                            />
                            <span className="text-muted-foreground">–</span>
                            <Input
                              type="time"
                              value={rule.end}
                              onChange={(e) => setAvailDays((p) => ({ ...p, [i]: { ...p[i], end: e.target.value } }))}
                              className="h-8 w-24 text-xs"
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        {rule.enabled ? `${rule.start} – ${rule.end}` : "Unavailable"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>
      <UpgradePrompt open={upgradeOpen} onOpenChange={setUpgradeOpen} feature={upgradeFeature} currentPlan={planKey} message={planKey === "starter" && upgradeFeature === "services" ? FREE_SERVICE_MESSAGE : undefined} />
    </div>
  );
}
