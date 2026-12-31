/**
 * Ownership checks for workers that run with full database access.
 * A worker acts for one account and may only read or write that account's records;
 * an id that came from a request, a saved rule or another row is never trusted on its own.
 * No runtime-specific imports, so tests can load it.
 */

export type OwnedTable =
  | "leads" | "bookings" | "jobs" | "estimates" | "email_templates" | "automation_rules" | "followup_steps";

type Client = { from: (table: string) => any };

/** True when `id` names a row of `table` that belongs to `accountId`. A missing id or account is never owned. */
export async function ownedBy(client: Client, table: OwnedTable, id: unknown, accountId: unknown): Promise<boolean> {
  if (typeof id !== "string" || !id || typeof accountId !== "string" || !accountId) return false;
  const { data, error } = await client.from(table).select("id").eq("id", id).eq("user_id", accountId).maybeSingle();
  return !error && Boolean(data);
}

export interface AutomationRunLike {
  user_id?: string | null;
  contact_id?: string | null;
  booking_id?: string | null;
  automation_rules?: { user_id?: string | null } | null;
}

/** Why a saved run must not be carried out, or null when every record it names belongs to its account. */
export async function automationRunProblem(client: Client, run: AutomationRunLike): Promise<string | null> {
  if (!run.user_id) return "run has no account";
  if (!run.automation_rules || run.automation_rules.user_id !== run.user_id) return "rule belongs to another account";
  if (run.contact_id && !(await ownedBy(client, "leads", run.contact_id, run.user_id))) return "contact belongs to another account";
  if (run.booking_id && !(await ownedBy(client, "bookings", run.booking_id, run.user_id))) return "booking belongs to another account";
  return null;
}

/** Keeps only the ids that are in the account's own set; anything else becomes null. */
export function ownIdOrNull(id: unknown, own: Iterable<string>): string | null {
  if (typeof id !== "string" || !id) return null;
  for (const v of own) if (v === id) return id;
  return null;
}
