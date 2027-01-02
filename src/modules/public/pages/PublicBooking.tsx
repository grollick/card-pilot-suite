import ReminderConsent from "@/components/ReminderConsent";
import { refFor } from "@/lib/referralLink";
import PushOptIn from "@/modules/notifications/components/PushOptIn";
import type { RequestProof } from "@/lib/push";
import { useState, useMemo, useEffect, useRef } from "react";
import PublicTopBar from "@/modules/public/components/PublicTopBar";
import { useBrandLogo } from "@/hooks/useBrandLogo";
import { pickLogoOnPlate } from "@/lib/brandLogoPick";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { ArrowLeft, Clock, Check, Calendar, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { format, addDays, setHours, setMinutes, isBefore } from "date-fns";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { usePublicBookingData } from "@/hooks/useBookings";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ExampleCardBanner from "@/components/ExampleCardBanner";
import NeedAnotherPro from "@/components/NeedAnotherPro";
import { EXAMPLE_CARD_FORM_MESSAGE } from "@/lib/exampleCard";
import { formatServicePrice, formatServiceDuration } from "@/lib/serviceDisplay";
import { useQuery } from "@tanstack/react-query";
import { depositLine, formatDeposit } from "@/lib/deposits";

/** What the server says a booking's deposit is. The pay links arrive only after the booking is made. */
interface DepositInfo { on: boolean; amounts?: Record<string, number>; text?: string; policy?: string; paypal?: boolean; stripe?: boolean }
interface DepositDue { amount: number; line: string; policy: string; paypal_url: string | null; stripe_url: string | null }
import { isLongJob, longJobSpan, daySlots, dayHasFreeTime, workingDaysNeeded, lastBookableDate, isMultiDayBooking } from "@/lib/longJobBooking";

function generateICS(
  name: string,
  service: string,
  start: Date,
  end: Date,
  description?: string
): string {
  const pad = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `DTSTART:${pad(start)}`,
    `DTEND:${pad(end)}`,
    `SUMMARY:${service} with ${name}`,
    ...(description ? [`DESCRIPTION:${description.replace(/[\\,;]/g, (c) => `\\${c}`)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export default function PublicBooking() {
  const { handle } = useParams();
  const { data, isLoading, isError, refetch } = usePublicBookingData(handle);
  // The pro's brand logo on a small backing it reads on: white, or dark for a pale logo with no dark copy.
  const { data: brandLogo } = useBrandLogo((data as any)?.profile?.id);
  const bookingLogo = pickLogoOnPlate(brandLogo);

  const [notificationRequest, setNotificationRequest] = useState<RequestProof | null>(null);
  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  // A card's booking picker hands over the day and time the visitor tapped (?date=2027-01-07&time=9:00 AM).
  const [searchParams] = useSearchParams();
  const wanted = useRef<{ date: Date | undefined; time: string | null }>({ date: undefined, time: searchParams.get("time") });
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(searchParams.get("date") ?? "");
    if (!m) return undefined;
    const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (Number.isNaN(day.getTime()) || day < today) return undefined;
    wanted.current.date = day;
    return day;
  });
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: "", email: "", phone: "", notes: "" });
  // Starts empty: the customer ticks it themselves or no reminder is ever sent.
  const [remindMe, setRemindMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<{ start: Date; end: Date; longJob?: boolean; days?: number; deposit?: DepositDue | null } | null>(null);
  // Deposit amounts come from the server, worked out from the pro's saved settings.
  const { data: depositInfo } = useQuery({
    queryKey: ["booking-deposit", handle],
    enabled: !!handle && !!data && !data.isDemo && data.bookingEnabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data: info, error } = await supabase.functions.invoke("create-booking", { body: { action: "deposit_info", handle } });
      if (error) return { on: false } as DepositInfo;
      return (info ?? { on: false }) as DepositInfo;
    },
  });

  // The card's AI assistant hands over the service the customer was asking about (?service=<id>).
  const wantedService = useRef(searchParams.get("service"));
  useEffect(() => {
    const id = wantedService.current;
    if (!id || !data) return;
    // Kept until the service list has it, so a list that arrives a moment later still picks it.
    if (data.services.some((s) => s.id === id)) { wantedService.current = null; setSelectedServiceId(id); setStep((n) => (n === 1 ? 2 : n)); }
  }, [data]);

  const selectedService = data?.services.find((s) => s.id === selectedServiceId);
  const longJob = !!data && isLongJob(selectedService?.duration_min, data.availability);
  const longJobWindow = longJob && selectedDate && data ? longJobSpan(selectedDate, data.availability, selectedService?.duration_min) : null;
  const daysNeeded = longJob ? workingDaysNeeded(selectedService?.duration_min) : 1;
  const depositAmount = depositInfo?.on && selectedServiceId ? depositInfo.amounts?.[selectedServiceId] ?? 0 : 0;

  // Times that can be offered on the selected date (shared rule with the calendar)
  const timeSlots = useMemo(() => {
    if (!selectedDate || !data) return [];
    return daySlots(selectedDate, data.availability, data.existingBookings, selectedService?.duration_min);
  }, [selectedDate, data, selectedService]);

  // The tapped time is marked only if that day really offers it; the visitor still confirms it themselves.
  useEffect(() => {
    const w = wanted.current;
    if (!w.time || !w.date || selectedDate !== w.date) return;
    if (timeSlots.includes(w.time)) { setSelectedTime(w.time); w.time = null; }
  }, [timeSlots, selectedDate]);

  const [shownMonth, setShownMonth] = useState<Date>(() => wanted.current.date ?? new Date());

  // Days in the shown month that have at least one free time for this service
  const availableDays = useMemo(() => {
    const days = new Set<string>();
    if (!data) return days;
    const now = new Date();
    const first = new Date(shownMonth.getFullYear(), shownMonth.getMonth(), 1);
    for (let d = first; d.getMonth() === first.getMonth(); d = addDays(d, 1)) {
      if (isBefore(d, addDays(now, -1))) continue;
      if (dayHasFreeTime(d, data.availability, data.existingBookings, selectedService?.duration_min, now)) {
        days.add(format(d, "yyyy-MM-dd"));
      }
    }
    return days;
  }, [data, selectedService, shownMonth]);

  const handleConfirm = async () => {
    if (!selectedService || !selectedDate || !selectedTime || !formData.name || !data) return;
    setSubmitting(true);

    try {
      // Parse time
      const [time, ampm] = selectedTime.split(" ");
      let [h, m] = time.split(":").map(Number);
      if (ampm === "PM" && h < 12) h += 12;
      if (ampm === "AM" && h === 12) h = 0;
      let startDt = setMinutes(setHours(selectedDate, h), m);
      let endDt = new Date(startDt.getTime() + (selectedService.duration_min ?? 30) * 60000);
      if (longJob && longJobWindow) {
        // Long job: opening time on the first working day to closing time on the last one.
        startDt = longJobWindow.open;
        endDt = longJobWindow.close;
      }

      // Create booking via secure edge function (handle resolved server-side)
      const { data: bookingData, error: bookingError } = await supabase.functions.invoke("create-booking", {
        body: {
          handle: handle!,
          service_id: selectedService.id,
          customer_name: formData.name.trim(),
          customer_email: formData.email?.trim() || null,
          customer_phone: formData.phone?.trim() || null,
          notes: formData.notes?.trim() || null,
          start_datetime: startDt.toISOString(),
          end_datetime: endDt.toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
          remind_me: remindMe,
          // The friend's share code, or the reminder email this booking came from; the server checks both.
          ref: refFor(handle),
          reminder: searchParams.get("rm"),
        },
      });

      if (bookingError) {
        let msg: string | undefined;
        try { msg = (await (bookingError as any).context?.json?.())?.error; } catch { /* ignore */ }
        if ((bookingError as any).context?.status === 400 && msg && /60 days ahead/.test(msg)) {
          toast.error(msg);
          setSelectedDate(undefined);
          setSelectedTime(null);
          setStep(2);
          return;
        }
        if ((bookingError as any).context?.status === 409) {
          toast.error(msg || "That time was just taken. Please pick another time.");
          setSelectedTime(null);
          setStep(2);
          refetch();
          return;
        }
        throw bookingError;
      }
      if (!bookingData?.success) throw new Error(bookingData?.error || "Booking failed");

      // Track analytics event (non-sensitive, fire-and-forget)
      const visitorMeta = {
        referrer: document.referrer || null,
        utm_source: new URLSearchParams(window.location.search).get("utm_source"),
        timestamp: new Date().toISOString(),
      };

      supabase.from("analytics_events").insert({
        user_id: data.profile.id,
        handle: handle!,
        event_type: "booking_created" as const,
        meta_json: { service: selectedService.name, ...visitorMeta },
      });

      setBookingResult({ start: startDt, end: endDt, longJob, days: daysNeeded, deposit: (bookingData.deposit as DepositDue | null) ?? null });
      setNotificationRequest(bookingData.notificationRequest || null);
      setStep(4);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadICS = () => {
    if (!bookingResult || !selectedService || !data) return;
    const ics = generateICS(
      data.businessName,
      selectedService.name,
      bookingResult.start,
      bookingResult.end,
      isMultiDayBooking(bookingResult.start, bookingResult.end)
        ? `About ${bookingResult.days ?? 2} working days, through ${format(bookingResult.end, "EEEE, MMMM d")}.`
        : undefined
    );
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "booking.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Booking page not found</p>
      </div>
    );
  }

  if (data.isDemo) {
    return (
      <div className="min-h-screen bg-background">
        <ExampleCardBanner />
        <div className="flex items-start justify-center p-4 py-16">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg space-y-4">
            <Calendar className="h-8 w-8 text-primary mx-auto" />
            <p className="font-semibold text-foreground">{EXAMPLE_CARD_FORM_MESSAGE}</p>
            <p className="text-sm text-muted-foreground">Bookings can't be made here.</p>
            <Link to={`/${handle}`}><Button variant="outline" className="h-11 w-full">Back to Card</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  if (!data.bookingEnabled) {
    return (
      <div className="min-h-screen bg-background">
        <PublicTopBar backTo={handle ? `/${handle}` : "/"} backLabel="Back to Profile" title="Book Appointment" hideFindAPro />
        <div className="flex items-start justify-center p-4 py-16">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg space-y-4">
            <Calendar className="h-8 w-8 text-primary mx-auto" />
            <p className="font-semibold text-foreground">{data.businessName} isn't taking online bookings right now.</p>
            <Button asChild className="w-full">
              <Link to={handle ? `/${handle}` : "/"}>Back to their card</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicTopBar backTo={handle ? `/${handle}` : "/"} backLabel="Back to Profile" title="Book Appointment" hideFindAPro />
      <div className="flex items-start justify-center p-4 py-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="rounded-3xl border border-border bg-card overflow-hidden shadow-lg">
          <div className="p-6 border-b border-border flex items-center gap-3">
            {step > 1 && step < 4 && (
              <button onClick={() => setStep((s) => s - 1)} className="text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {bookingLogo && <img src={bookingLogo.url} alt={`${data.businessName} logo`} data-brand-logo data-logo-plate={bookingLogo.plate} style={{ backgroundColor: bookingLogo.plate }} className="h-10 w-auto max-w-[110px] flex-none rounded-md object-contain p-1" />}
            <div className="flex-1">
              <h1 className="font-bold">Book an Appointment</h1>
              <p className="text-xs text-muted-foreground">with {data.businessName}</p>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((s) => (
                <div key={s} className={`h-1.5 w-6 rounded-full ${s <= step ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
          </div>

          <div className="p-6">
            <AnimatePresence mode="wait">
              {/* Step 1: Select Service */}
              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3">
                  <h2 className="font-semibold mb-3">Select a Service</h2>
                  {data.services.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">No services available.</p>
                  ) : (
                    data.services.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => { setSelectedServiceId(s.id); setStep(2); }}
                        className={`w-full text-left p-4 rounded-xl border transition-all ${
                          selectedServiceId === s.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                        }`}
                      >
                        <p className="font-medium text-sm">{s.name}</p>
                        {s.description && <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>}
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatServiceDuration(s.duration_min)}</span>
                          {formatServicePrice(s.price) && <span className="font-medium text-foreground">{formatServicePrice(s.price)}</span>}
                          {depositInfo?.on && (depositInfo.amounts?.[s.id] ?? 0) > 0 && <span data-service-deposit>{formatDeposit(depositInfo.amounts![s.id])} deposit</span>}
                        </div>
                      </button>
                    ))
                  )}
                </motion.div>
              )}

              {/* Step 2: Pick Date & Time */}
              {step === 2 && (
                <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
                  <h2 className="font-semibold">Pick a Date & Time</h2>
                  {data.availability.length === 0 ? (
                    <div className="rounded-xl border border-border bg-muted/30 p-6 text-center space-y-3">
                      <Clock className="h-8 w-8 text-muted-foreground mx-auto" />
                      <p className="text-sm font-medium text-foreground">No availability set</p>
                      <p className="text-xs text-muted-foreground">
                        This person hasn't configured their available hours yet. Please check back later or visit their card page for contact options.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                    <CalendarPicker
                      mode="single"
                      month={shownMonth}
                      onMonthChange={setShownMonth}
                      selected={selectedDate}
                      onSelect={(d) => { setSelectedDate(d); setSelectedTime(null); }}
                      toDate={lastBookableDate()}
                      disabled={(date) => {
                        const key = format(date, "yyyy-MM-dd");
                        return !availableDays.has(key) || isBefore(date, addDays(new Date(), -1));
                      }}
                      className={cn("p-3 pointer-events-auto rounded-xl border border-border")}
                    />
                    <p className="text-xs text-muted-foreground">Greyed out days are full or closed. You can book up to 60 days ahead.</p>
                    {longJob && daysNeeded > 1 && (
                      <p className="text-sm text-foreground">This job needs about {daysNeeded} working days.</p>
                    )}
                    {availableDays.size === 0 && (
                      <p className="text-sm font-medium text-foreground">No free days this month. Try next month.</p>
                    )}
                    </div>
                  )}


                  {selectedDate && longJob && (
                    <div className="space-y-3">
                      {longJobWindow ? (
                        <>
                          <p className="text-sm text-foreground">
                            This job takes about {formatServiceDuration(selectedService?.duration_min)}. Pick the day you'd like it to start. {data.businessName} will confirm.
                          </p>
                          <Button
                            className="w-full"
                            onClick={() => { setSelectedTime(format(longJobWindow.open, "h:mm a")); setStep(3); }}
                          >
                            Start at {format(longJobWindow.open, "h:mm a")}
                          </Button>
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground">No available times. Try another day.</p>
                      )}
                    </div>
                  )}

                  {selectedDate && !longJob && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {format(selectedDate, "EEEE, MMMM d")} — {timeSlots.length} slots
                      </p>
                      {timeSlots.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No available times. Try another day.</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {timeSlots.map((t) => (
                            <button
                              key={t}
                              onClick={() => { setSelectedTime(t); setStep(3); }}
                              className={`p-2 rounded-lg border text-xs font-medium transition-all ${
                                selectedTime === t
                                  ? "border-primary bg-primary/5 text-primary"
                                  : "border-border hover:border-primary/30"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Step 3: Contact Info */}
              {step === 3 && (
                <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-3">
                  <h2 className="font-semibold">Your Information</h2>
                  <div className="p-3 rounded-xl bg-muted/30 border border-border/50 text-xs space-y-1">
                    <p><span className="text-muted-foreground">Service:</span> {selectedService?.name}</p>
                    <p><span className="text-muted-foreground">Date:</span> {selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
                    <p><span className="text-muted-foreground">Time:</span> {selectedTime}</p>
                  </div>
                  <Input
                    placeholder="Full name *"
                    value={formData.name}
                    onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
                  />
                  <Input
                    type="email"
                    placeholder="Email"
                    value={formData.email}
                    onChange={(e) => setFormData((f) => ({ ...f, email: e.target.value }))}
                  />
                  <Input
                    placeholder="Phone number"
                    value={formData.phone}
                    onChange={(e) => setFormData((f) => ({ ...f, phone: e.target.value }))}
                  />
                  <Textarea
                    placeholder="Notes (optional)"
                    className="min-h-[60px]"
                    value={formData.notes}
                    onChange={(e) => setFormData((f) => ({ ...f, notes: e.target.value }))}
                  />
                  <ReminderConsent id="reminder-consent-booking" business={data.businessName} checked={remindMe} onChange={setRemindMe} className="text-muted-foreground" />
                  {depositAmount > 0 && (
                    <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-1.5" data-testid="deposit-notice">
                      <p className="text-sm font-semibold text-foreground">{depositLine(depositAmount, { text: depositInfo?.text ?? "" })}</p>
                      <p className="text-xs text-muted-foreground">
                        You pay {data.businessName} directly on the next screen{depositInfo?.paypal && depositInfo?.stripe ? " by PayPal or card" : depositInfo?.paypal ? " by PayPal" : " by card"}. {data.businessName} confirms your booking once the deposit arrives.
                      </p>
                      {depositInfo?.policy && (
                        <p className="text-xs text-foreground whitespace-pre-wrap" data-testid="deposit-policy"><span className="font-medium">{data.businessName}'s cancellation and refund policy:</span> {depositInfo.policy}</p>
                      )}
                    </div>
                  )}
                  <Button
                    onClick={handleConfirm}
                    disabled={submitting || !formData.name}
                    className="w-full shadow-glow"
                  >
                    {submitting ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-2" />Sending your request…</>
                    ) : depositAmount > 0 ? "Request booking and pay deposit" : "Confirm Booking"}
                  </Button>
                </motion.div>
              )}

              {/* Step 4: Confirmation */}
              {step === 4 && bookingResult && (
                <motion.div key="s4" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-6 space-y-4">
                  <div className="h-16 w-16 rounded-full bg-[hsl(var(--primary))]/10 flex items-center justify-center mx-auto">
                    <Check className="h-8 w-8 text-[hsl(var(--primary))]" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">{bookingResult.deposit ? "One more step: pay your deposit" : "Booking Requested!"}</h2>
                    {notificationRequest && <div className="mt-4"><PushOptIn proof={notificationRequest} /></div>}
                    <p className="text-sm text-muted-foreground mt-1">
                      {bookingResult.deposit
                        ? `Your time is held. ${data.businessName} will confirm your booking once your deposit arrives.`
                        : `${data.businessName} will confirm your booking.`}
                    </p>
                  </div>
                  {bookingResult.deposit && (
                    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-left space-y-3" data-testid="deposit-due">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-semibold">Deposit pending</p>
                        <p className="text-2xl font-bold tabular-nums" data-testid="deposit-amount">{formatDeposit(bookingResult.deposit.amount)}</p>
                      </div>
                      <p className="text-sm text-foreground">{bookingResult.deposit.line}</p>
                      {bookingResult.deposit.policy && (
                        <p className="text-xs text-foreground whitespace-pre-wrap"><span className="font-medium">{data.businessName}'s cancellation and refund policy:</span> {bookingResult.deposit.policy}</p>
                      )}
                      <div className="flex flex-col gap-2">
                        {bookingResult.deposit.paypal_url && (
                          <Button asChild className="w-full min-h-[44px]">
                            <a href={bookingResult.deposit.paypal_url} target="_blank" rel="noopener noreferrer" data-pay="paypal">Pay {formatDeposit(bookingResult.deposit.amount)} deposit with PayPal</a>
                          </Button>
                        )}
                        {bookingResult.deposit.stripe_url && (
                          <Button asChild variant={bookingResult.deposit.paypal_url ? "outline" : "default"} className="w-full min-h-[44px]">
                            <a href={bookingResult.deposit.stripe_url} target="_blank" rel="noopener noreferrer" data-pay="stripe">Pay {formatDeposit(bookingResult.deposit.amount)} deposit by card</a>
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        The payment page opens in a new tab and belongs to {data.businessName}. You pay them directly, not guzzl.pro.
                        {bookingResult.deposit.stripe_url ? ` If the card page asks for an amount, enter ${formatDeposit(bookingResult.deposit.amount)}.` : ""}
                        {" "}Any refund is between you and {data.businessName}.
                      </p>
                    </div>
                  )}
                  <div className="p-4 rounded-xl border border-border bg-muted/20 text-sm text-left space-y-1">
                    <p><span className="text-muted-foreground">Service:</span> {selectedService?.name}</p>
                    {isMultiDayBooking(bookingResult.start, bookingResult.end) ? (
                      <>
                        <p>Starts {format(bookingResult.start, "EEEE, MMMM d")} at {format(bookingResult.start, "h:mm a")}</p>
                        <p>About {bookingResult.days} working days, through {format(bookingResult.end, "EEEE, MMMM d")}</p>
                      </>
                    ) : bookingResult.longJob ? (
                      <p>Starts {format(bookingResult.start, "EEEE, MMMM d")} at {format(bookingResult.start, "h:mm a")}. About {formatServiceDuration(selectedService?.duration_min)}.</p>
                    ) : (
                      <>
                        <p><span className="text-muted-foreground">Date:</span> {format(bookingResult.start, "EEEE, MMMM d, yyyy")}</p>
                        <p><span className="text-muted-foreground">Time:</span> {format(bookingResult.start, "h:mm a")} – {format(bookingResult.end, "h:mm a")}</p>
                      </>
                    )}
                  </div>
                  <Button variant="outline" className="w-full" onClick={handleDownloadICS}>
                    <Download className="h-4 w-4 mr-2" /> Add to Calendar (.ics)
                  </Button>

                  {/* Viral Growth: Post-booking CTA */}
                  <div className="mt-4 p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
                    <p className="text-sm font-semibold text-foreground">Want your own smart business card?</p>
                    <p className="text-xs text-muted-foreground">
                      Get a card like this one — capture leads, take bookings, and grow your business. Free to start.
                    </p>
                    <Link to={`/auth?ref=booking&from=${handle}`}>
                      <Button size="sm" className="w-full gap-1.5 mt-1">
                        Create Your Free Card →
                      </Button>
                    </Link>
                  </div>

                  <Link to={`/${handle}`}>
                    <Button variant="ghost" className="w-full mt-1">Back to Card</Button>
                  </Link>

                  <NeedAnotherPro />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
      </div>
    </div>
  );
}
