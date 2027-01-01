export const DEFAULT_PREFERENCES = { new_lead: true, new_booking: true, booking_change: true, new_review: true, new_message: true, news: false, quiet_enabled: false, quiet_start: 1260, quiet_end: 420, timezone: 'America/Toronto' };
export const EVENT_LABELS = { new_lead: 'New job request or lead', new_booking: 'New booking', booking_change: 'Booking changed or cancelled', new_review: 'New customer review', new_message: 'New message', news: 'News and tips from guzzl.pro' };
export function quietNow(p: typeof DEFAULT_PREFERENCES, now = new Date()) {
  if (!p.quiet_enabled || p.quiet_start === p.quiet_end) return false;
  let parts: Intl.DateTimeFormatPart[];
  try { parts = new Intl.DateTimeFormat('en-GB', { timeZone: p.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  catch { return false; }
  const minute = Number(parts.find(x => x.type === 'hour')?.value) * 60 + Number(parts.find(x => x.type === 'minute')?.value);
  return p.quiet_start < p.quiet_end ? minute >= p.quiet_start && minute < p.quiet_end : minute >= p.quiet_start || minute < p.quiet_end;
}
export function nextQuietEnd(p: typeof DEFAULT_PREFERENCES, now = new Date()) {
  for (let m = 1; m <= 24 * 60; m++) { const d = new Date(+now + m * 60000); if (!quietNow(p, d)) return d; }
  return new Date(+now + 3600000);
}
export function safeLink(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000 || /[\\\s\u0000-\u001f]/.test(value)) return null;
  try { const u = new URL(value, 'https://guzzl.pro'); if (u.protocol !== 'https:' || !['guzzl.pro', 'www.guzzl.pro'].includes(u.hostname) || u.port || u.username || u.password) return null; return u.pathname + u.search + u.hash; } catch { return null; }
}
export function safePushEndpoint(value: string) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.port && !u.username && !u.password && (
    (u.hostname === 'fcm.googleapis.com' && u.pathname.startsWith('/fcm/')) ||
    (/^jmt\d+\.google\.com$/.test(u.hostname) && u.pathname.startsWith('/fcm/send/')) ||
    (u.hostname === 'updates.push.services.mozilla.com' && u.pathname.startsWith('/wpush/')) ||
    (u.hostname.endsWith('.push.apple.com') && u.pathname.startsWith('/'))); } catch { return false; }
}
export function deadSubscription(status: number) { return status === 404 || status === 410; }
export function eventAllowed(category: string, preferences: Partial<typeof DEFAULT_PREFERENCES>) { const p = { ...DEFAULT_PREFERENCES, ...preferences }; return category === 'test' || category === 'request_update' || category === 'account' || p[category as keyof typeof p] === true; }
export type Audience = { type: 'me' | 'pros' | 'plan' | 'location' | 'trade' | 'seekers' | 'everyone'; plan?: string; city?: string; region?: string; trade?: string };
