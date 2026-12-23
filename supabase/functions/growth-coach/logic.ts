type LinkedProfession = { name?: string | null } | null;

type GrowthCoachProfile = {
  plan?: string | null;
  professions?: LinkedProfession | LinkedProfession[];
};

export function resolveGrowthCoachProfile(
  profile: GrowthCoachProfile | null,
  error: { message?: string } | null,
) {
  if (error || !profile) return null;

  const linkedProfession = Array.isArray(profile.professions)
    ? profile.professions[0]
    : profile.professions;

  return {
    planKey: profile.plan || "starter",
    profession: linkedProfession?.name || "Not set",
  };
}
