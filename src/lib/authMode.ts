/** The address every "create an account" button uses. Opens the signup form on every screen size. */
export const SIGNUP_PATH = "/auth?mode=signup";
export const LOGIN_PATH = "/auth";

/** Which form /auth opens with. Login only when nothing in the address asks for signup. */
export function authModeFromSearch(search: string | URLSearchParams): "login" | "signup" {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  if (params.get("mode") === "login") return "login";
  if (params.get("mode") === "signup" || params.get("signup") === "true" || params.get("ref")) return "signup";
  return "login";
}

/** Where a signed-out visitor goes when a page needs an account. Setup is for new people, so it opens signup. */
export function signedOutRedirect(pathname: string): string {
  return pathname === "/onboarding" || pathname.startsWith("/onboarding/") ? SIGNUP_PATH : LOGIN_PATH;
}
