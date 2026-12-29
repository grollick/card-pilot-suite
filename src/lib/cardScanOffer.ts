/**
 * "Scan your card" is a quick start for a card that has nothing on it yet.
 * It is offered in the editor only while the name and contact details are still empty;
 * the sign-in email doesn't count, because every account has one.
 */
export function shouldOfferCardScan(profile: { name?: string | null; phone?: string | null } | null | undefined): boolean {
  if (!profile) return false;
  const filled = (v?: string | null) => !!v && v.trim().length > 0;
  return !filled(profile.name) && !filled(profile.phone);
}
