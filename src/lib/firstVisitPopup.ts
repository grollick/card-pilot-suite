/** Session marker: one welcome pop-up has already been shown on this visit. */
export const visitKey = (userId: string) => `guzzl_f5m_visit_${userId}`;

/**
 * A brand-new pro sees one welcome pop-up per visit. Once one has been shown and moved past,
 * the next one waits for a later visit.
 */
export function shouldShowWelcomePopup(s: {
  onDashboard: boolean;
  onboardingCompleted: boolean;
  tourCompleted: boolean;
  dismissed: boolean;
  hasActivity: boolean;
  shownThisVisit: boolean;
}): boolean {
  return s.onDashboard && s.onboardingCompleted && !s.tourCompleted && !s.dismissed && !s.hasActivity && !s.shownThisVisit;
}
