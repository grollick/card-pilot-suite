import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confirmEmailWithToken } from "@/lib/emailConfirmation";

/** Landing page for the link in guzzl.pro's "confirm your email" message. */
export default function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const queryClient = useQueryClient();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!/^[0-9a-f]{64}$/.test(token)) { setState("failed"); return; }
    confirmEmailWithToken(token).then((ok) => {
      if (ok) queryClient.invalidateQueries({ queryKey: ["email-confirmation"] });
      setState(ok ? "done" : "failed");
    });
  }, [token, queryClient]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4">
      <Helmet>
        <title>Confirm your email | guzzl.pro</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="w-full max-w-sm text-center space-y-4">
        {state === "working" && (
          <>
            <Loader2 className="h-8 w-8 mx-auto animate-spin text-primary" />
            <h1 className="text-xl font-bold">Confirming your email</h1>
          </>
        )}
        {state === "done" && (
          <>
            <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold">Email confirmed</h1>
            <p className="text-sm text-muted-foreground">
              Your card can now show up in the guzzl.pro marketplace, and you can send estimates and invoices to customers.
            </p>
            <Button asChild size="lg" className="w-full h-12"><Link to="/app">Go to my dashboard</Link></Button>
          </>
        )}
        {state === "failed" && (
          <>
            <div className="h-16 w-16 mx-auto rounded-full bg-muted flex items-center justify-center">
              <MailWarning className="h-8 w-8 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold">This link didn't work</h1>
            <p className="text-sm text-muted-foreground">
              It has expired or was already used. Open your dashboard and tap Resend for a new one.
            </p>
            <Button asChild size="lg" className="w-full h-12"><Link to="/app">Go to my dashboard</Link></Button>
          </>
        )}
      </div>
    </main>
  );
}
