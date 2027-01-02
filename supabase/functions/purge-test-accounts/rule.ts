// Which sign-in records are left-over test accounts and may be deleted.
// Only the made-up addresses testing creates (agent-test+...@example.com). example.com is reserved:
// nobody can receive mail there, so it can never be a real person's confirmed account.
// A record that still has a profile is never deleted: its data is removed first, by hand.

export const TEST_SIGN_IN = /^agent-test\+[a-z0-9-]{1,40}@example\.com$/;

export function isTestSignIn(email: unknown): boolean {
  return typeof email === 'string' && TEST_SIGN_IN.test(email.trim().toLowerCase());
}

export function mayPurge(user: { email?: unknown; hasProfile: boolean }): boolean {
  return isTestSignIn(user.email) && !user.hasProfile;
}
