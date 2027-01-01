import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Same shape the server checks: 32 random bytes, base64url. */
export const CONFIRM_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** The token from a booking email link (`?confirm=...`), or null when there is none or it is malformed. */
export function confirmTokenFrom(search: string): string | null {
  const token = new URLSearchParams(search).get("confirm");
  return token && CONFIRM_TOKEN_RE.test(token) ? token : null;
}

/**
 * A customer arrives on a pro's card from the "Yes, this was me" button in their booking email.
 * The server checks the token; the page only says thanks and takes the token out of the address bar.
 */
export function useBookingConfirmLink() {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("confirm")) return;
    done.current = true;
    const token = confirmTokenFrom(window.location.search);
    params.delete("confirm");
    const rest = params.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
    const invalid = () => toast.info("That confirmation link has expired or isn't valid. Your booking request still stands.");
    if (!token) { invalid(); return; }
    supabase.functions.invoke("create-booking", { body: { action: "confirm_customer", token } })
      .then(({ data, error }) => {
        if (!error && data?.confirmed) toast.success("Thanks. You've confirmed your booking request.");
        else invalid();
      })
      .catch(invalid);
  }, []);
}
