import { tierOf } from "./planTiers.ts";

const HEYCATCH_PROJECT_KEY = "hck_pk_-SLmWlrelFSoRUdeukJjBddyOSR7WEee";
const HEYCATCH_BATCH_URL = "https://in.heycatch.ai/batch/";

type SubscriptionStartedInput = {
  userId: string;
  planKey: string;
  product: string;
  priceUsd: number;
  email?: string | null;
  name?: string | null;
};

/** Sends a confirmed server-side outcome without delaying or failing the user's request. */
export async function trackSubscriptionStarted(input: SubscriptionStartedInput): Promise<void> {
  const timestamp = new Date().toISOString();
  const plan = tierOf(input.planKey);
  const sharedProperties = {
    heycatch_project_key: HEYCATCH_PROJECT_KEY,
    $groups: { project: HEYCATCH_PROJECT_KEY },
    $lib: "heycatch-python",
  };
  const personProperties = {
    ...(input.email ? { email: input.email } : {}),
    ...(input.name ? { name: input.name } : {}),
    plan,
  };

  try {
    const response = await fetch(HEYCATCH_BATCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: HEYCATCH_PROJECT_KEY,
        batch: [
          {
            event: "$identify",
            distinct_id: input.userId,
            timestamp,
            properties: { ...sharedProperties, $set: personProperties },
          },
          {
            event: "subscription_started",
            distinct_id: input.userId,
            timestamp,
            properties: {
              ...sharedProperties,
              heycatch_custom_user_event: true,
              plan,
              product: input.product,
              price_usd: input.priceUsd,
            },
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.error(`HeyCatch subscription event failed [${response.status}]: ${await response.text()}`);
    }
  } catch (error) {
    console.error("HeyCatch subscription event failed", error);
  }
}
