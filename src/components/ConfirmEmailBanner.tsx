import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { emailConfirmationKey, useEmailConfirmation } from "@/hooks/useEmailConfirmation";
import { CONFIRM_EMAIL_BANNER, RESEND_WAIT_SECONDS, requestConfirmationEmail } from "@/lib/emailConfirmation";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
  /** Extra line under the heading, for example why sending is switched off. */
  note?: string;
}

/** Shown to a pro until they confirm their email. Renders nothing once confirmed. */
export default function ConfirmEmailBanner({ className, note }: Props) {
  const { user } = useAuth();
  const { unconfirmed, email } = useEmailConfirmation();
  const queryClient = useQueryClient();
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!unconfirmed) return null;

  const resend = async () => {
    if (busy || wait > 0) return;
    setBusy(true);
    const result = await requestConfirmationEmail();
    setBusy(false);
    if (result.status === "sent") {
      setWait(RESEND_WAIT_SECONDS);
      toast.success(`Email sent to ${email}.`);
    } else if (result.status === "wait") {
      setWait(Math.min(result.seconds, 3600));
      toast.info(result.seconds > 3600 ? "That's enough emails for today. Check your inbox and spam folder." : "We just sent one. Check your inbox and spam folder.");
    } else if (result.status === "confirmed") {
      queryClient.invalidateQueries({ queryKey: emailConfirmationKey(user?.id) });
      toast.success("Your email is confirmed.");
    } else {
      toast.error("We couldn't send the email. Please try again in a minute.");
    }
  };

  return (
    <div
      role="status"
      data-testid="confirm-email-banner"
      className={cn("mb-3 flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between", className)}
    >
      <div className="flex min-w-0 items-start gap-2">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{CONFIRM_EMAIL_BANNER}</p>
          <p className="text-xs text-muted-foreground break-words">
            {note ? `${note} ` : ""}Tap the link we sent to {email}.
          </p>
        </div>
      </div>
      <Button variant="outline" size="sm" className="min-h-11 shrink-0 sm:min-h-9" onClick={resend} disabled={busy || wait > 0}>
        {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
        {wait > 0 ? `Resend (${wait}s)` : "Resend"}
      </Button>
    </div>
  );
}
