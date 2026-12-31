import { KEY_FOR_TIER, tierOf } from "./planTiers";

/**
 * How many cards an account may keep, by saved plan key. -1 = unlimited.
 * The one place the app reads this from: the card switcher, the plan lists and the Plans page.
 * The database checks the same numbers itself in `card_limit_for_plan` (parity test), so a
 * second card cannot be added on Free or Pro by going around the app.
 * Reminder: the saved key `growth` is the plan shown as Pro, and `pro` is the plan shown as Ultra.
 */
export const CARD_LIMIT_BY_PLAN: Record<string, number> = {
  free: 1,
  starter: 1,
  growth: 1,
  pro: -1,
  agency: -1,
};

/** The card limit for any saved plan key, aliases and unknown keys included. */
export function cardLimitFor(planKey?: string | null): number {
  return CARD_LIMIT_BY_PLAN[KEY_FOR_TIER[tierOf(planKey)]];
}

export const planAllowsExtraCards = (planKey?: string | null): boolean => cardLimitFor(planKey) !== 1;

/** The line shown on plans that include extra cards. */
export const MULTI_CARD_LABEL = "Multiple cards (one per trade or business)";

/** What the database answers when a plan's card limit is reached. */
export const CARD_LIMIT_MESSAGE = "Extra cards are part of Ultra. Upgrade to add one.";

/** Shown beside an extra card the current plan no longer covers. */
export const CARD_PAUSED_LABEL = "Paused, upgrade to use";

/** Picks the plain limit message out of a server error, or null when the error is something else. */
export function cardLimitMessage(error: unknown): string | null {
  const text = typeof error === "string" ? error : (error as { message?: string } | null)?.message || "";
  return text.includes(CARD_LIMIT_MESSAGE) ? CARD_LIMIT_MESSAGE : null;
}

/** An extra card is paused when the plan covers only the main card. Nothing is deleted. */
export function isCardPaused(card: { is_primary: boolean }, planKey?: string | null): boolean {
  return !card.is_primary && !planAllowsExtraCards(planKey);
}

/** Whether another card can be added now. */
export function canAddCard(planKey: string | null | undefined, cardCount: number): boolean {
  const limit = cardLimitFor(planKey);
  return limit === -1 || cardCount < limit;
}

/** A card's public path: the main card lives at the handle, an extra card at handle/address. */
export function cardPath(handle?: string | null, card?: { is_primary?: boolean | null; slug?: string | null } | null): string | null {
  if (!handle) return null;
  return card && !card.is_primary && card.slug ? `${handle}/${card.slug}` : handle;
}
