import { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { analytics } from "@heycatch/sdk";
import { supabase } from "@/integrations/supabase/client";
import { tierOf } from "@/lib/planTiers";
import { useNavigate } from "react-router-dom";
import { requestConfirmationEmail } from "@/lib/emailConfirmation";
import {
  assessSignupRisk,
  recordSignupAttempt,
} from "@/utils/antiAbuse";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, name?: string, referralCode?: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithMagicLink: (email: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PENDING_SIGNUP_KEY = "guzzl.heycatch.pending-signup";
const completedSignupKey = (userId: string) => `guzzl.heycatch.signup-completed.${userId}`;

function storageGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function storageSet(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* Analytics must never block auth. */ }
}

function storageRemove(key: string): void {
  try { window.localStorage.removeItem(key); } catch { /* Analytics must never block auth. */ }
}

function identifyUser(user: User): void {
  const name = typeof user.user_metadata?.name === "string" ? user.user_metadata.name : undefined;
  analytics.setIdentity(
    user.id,
    { email: user.email ?? undefined, name: name || undefined },
    { signup_date: user.created_at },
  );
}

function completeSignup(user: User): void {
  if (storageGet(completedSignupKey(user.id))) return;
  identifyUser(user);
  analytics.trackEvent("signup_completed");
  storageSet(completedSignupKey(user.id), "true");
  storageRemove(PENDING_SIGNUP_KEY);
}

function completeConfirmedSignup(event: string, user: User): void {
  const pendingConfirmation = storageGet(PENDING_SIGNUP_KEY) === user.id;
  const createdAt = Date.parse(user.created_at);
  const firstSignInAt = Date.parse(user.last_sign_in_at ?? "");
  const firstSession = event === "SIGNED_IN"
    && Number.isFinite(createdAt)
    && Number.isFinite(firstSignInAt)
    && Math.abs(firstSignInAt - createdAt) <= 10_000;

  // A session, not a sign-up response alone, proves the account is usable.
  if (pendingConfirmation || firstSession) completeSignup(user);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") analytics.resetIdentity();
      if (session?.user) completeConfirmedSignup(event, session.user);
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) completeConfirmedSignup("INITIAL_SESSION", session.user);
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    identifyUser(user);
    let active = true;

    void supabase.from("profiles").select("plan").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (active && data?.plan) analytics.setPersonProperties({ plan: tierOf(data.plan) });
      });

    return () => { active = false; };
  }, [user]);

  const signUp = useCallback(async (email: string, password: string, name?: string, referralCode?: string) => {
    // Anti-abuse checks
    const risk = assessSignupRisk(email);

    // Record attempt for rate limiting
    recordSignupAttempt();

    // Abuse records are server-only. Keep local rate limiting without making
    // an anonymous write that is guaranteed to fail its security policy.

    // Block high-risk signups
    if (risk.blocked) {
      return { error: new Error("Signup temporarily unavailable. Please try again later.") };
    }

    // Warn on disposable emails
    if (risk.flags.includes("disposable_email")) {
      return { error: new Error("Please use a permanent email address. Temporary emails are not accepted.") };
    }

    // Capture source attribution from URL params
    const urlParams = new URLSearchParams(window.location.search);
    const signupSource = urlParams.get("src") || urlParams.get("utm_source") || (referralCode ? "referral" : "direct");
    const utmCampaign = urlParams.get("utm_campaign") || "";
    const utmMedium = urlParams.get("utm_medium") || "";

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { name: name || "", referred_by: referralCode || "", signup_source: signupSource, signup_utm_campaign: utmCampaign, signup_utm_medium: utmMedium },
      },
    });

    if (!error && data.user) {
      if (data.session) {
        completeSignup(data.user);
        // The card comes first; the confirmation email goes to the sign-up address in the background.
        void requestConfirmationEmail().catch(() => undefined);
      }
      else storageSet(PENDING_SIGNUP_KEY, data.user.id);
    }

    return { error: error as Error | null };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  }, []);

  const signInWithMagicLink = useCallback(async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    return { error: error as Error | null };
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { removeCurrentPush } = await import("@/lib/push");
      await removeCurrentPush();
    } catch { /* signing out must still work if offline */ }
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(() => ({
    session, user, loading, signUp, signIn, signInWithMagicLink, signOut,
  }), [session, user, loading, signUp, signIn, signInWithMagicLink, signOut]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
