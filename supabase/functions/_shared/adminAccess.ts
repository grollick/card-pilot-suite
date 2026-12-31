import { isAccountSuspended, type Db } from "./accountStatus.ts";

/**
 * True when this account holds one of the given roles and is not suspended.
 * A suspended admin keeps their sign-in until the session ends, so the role row alone is never enough.
 * `db` must be a service-role client.
 */
export async function isActiveAdmin(
  db: Db,
  userId: string,
  roles: string[] = ["admin"],
): Promise<boolean> {
  const { data } = await db.from("user_roles").select("role").eq("user_id", userId).in("role", roles).limit(1);
  if (!data?.length) return false;
  return !(await isAccountSuspended(db, userId));
}
