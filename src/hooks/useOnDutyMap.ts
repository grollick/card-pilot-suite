import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";

export interface OnDutyProfessional {
  id: string;
  name: string;
  handle: string;
  avatar_url: string | null;
  company: string | null;
  city: string | null;
  profession_name: string | null;
  service_area: string | null;
  avg_rating: number | null;
  review_count: number;
  avg_response_minutes: number | null;
  status: "available" | "recent" | "offline";
  went_on_duty_at: string | null;
  badges: string[];
  lat: number;
  lng: number;
}

// Approximate geocoding from city/service area — deterministic hash-based offset from a base
function cityToCoords(city: string | null, userId: string, serviceArea?: string | null): { lat: number; lng: number } | null {
  const searchText = [city, serviceArea].filter(Boolean).join(" ").trim();
  if (!searchText) return null;
  // Simple hash for consistent offset per user
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash |= 0;
  }
  // Base coords for common cities (very rough), otherwise use generic US center
  const cityLower = searchText.toLowerCase();
  const cityBases: Record<string, [number, number]> = {
    "new york": [40.7128, -74.006],
    "los angeles": [34.0522, -118.2437],
    "chicago": [41.8781, -87.6298],
    "houston": [29.7604, -95.3698],
    "miami": [25.7617, -80.1918],
    "dallas": [32.7767, -96.797],
    "atlanta": [33.749, -84.388],
    "denver": [39.7392, -104.9903],
    "seattle": [47.6062, -122.3321],
    "san francisco": [37.7749, -122.4194],
    "boston": [42.3601, -71.0589],
    "phoenix": [33.4484, -112.074],
    "vancouver": [49.2827, -123.1207],
    "calgary": [51.0447, -114.0719],
    "edmonton": [53.5461, -113.4938],
    "winnipeg": [49.8951, -97.1384],
    "ottawa": [45.4215, -75.6972],
    "montreal": [45.5017, -73.5673],
    "toronto": [43.6532, -79.3832],
    "thunder bay": [48.3809, -89.2477],
    "london": [51.5074, -0.1278],
  };
  const base = Object.entries(cityBases).find(([k]) => cityLower.includes(k))?.[1] ?? [39.8283, -98.5795];
  // Add small random-looking offset (±0.05 degrees ≈ 3-5 km)
  const latOffset = ((hash % 100) - 50) * 0.001;
  const lngOffset = (((hash >> 8) % 100) - 50) * 0.001;
  return { lat: base[0] + latOffset, lng: base[1] + lngOffset };
}

export function useUserLocation() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported");
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLoading(false);
      },
      () => {
        setError("Location access denied");
        setLoading(false);
      },
      { timeout: 8000 }
    );
  }, []);

  return { location, loading, error };
}

export function useOnDutyProfessionals() {
  const queryClient = useQueryClient();

  // Subscribe to realtime changes on estimate_duty_status
  useEffect(() => {
    const channel = supabase
      .channel("on-duty-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "estimate_duty_status",
        },
        () => {
          // Immediately refetch when any duty status changes
          queryClient.invalidateQueries({ queryKey: ["on-duty-map"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ["on-duty-map"],
    staleTime: 15_000,
    refetchInterval: 60_000, // Reduced to 60s since realtime handles instant updates
    queryFn: async (): Promise<OnDutyProfessional[]> => {
      // Get all marketplace-enabled profiles using the secure RPC function
      const { data: rpcProfiles } = await supabase.rpc("get_public_profiles");
      const profiles = rpcProfiles ?? [];

      const enabled = profiles.filter((p: any) => p.marketplace_enabled);
      if (enabled.length === 0) return [];

      const userIds = enabled.map((p: any) => p.id);
      const professionIds = [...new Set(enabled.map((p: any) => p.profession_id).filter(Boolean))];

      const [dutyRes, ratingsRes, professionsRes, cardsRes] = await Promise.all([
        // Approximate positions only (about 1 km), real on-duty pros with a published card.
        supabase.rpc("get_on_duty_locations"),
        supabase
          .from("reviews")
          .select("user_id, rating")
          .eq("is_public", true)
          // Ratings count only reviews a customer left, never a pro's own entries.
          .eq("from_customer", true)
          .in("user_id", userIds),
        professionIds.length > 0
          ? supabase.from("professions").select("id, name").in("id", professionIds)
          : Promise.resolve({ data: [] }),
        // Only show users with published cards
        supabase
          .from("cards")
          .select("user_id")
          .eq("status", "published")
          .in("user_id", userIds),
      ]);

      const professionMap = new Map<string, string>();
      (professionsRes.data ?? []).forEach((p: any) => professionMap.set(p.id, p.name));

      // Only on-duty users (already filtered by query)
      const onDutySet = new Set<string>();
      (dutyRes.data ?? []).forEach((d: any) => onDutySet.add(d.user_id));

      const dutyMap = new Map<string, any>();
      (dutyRes.data ?? []).forEach((d: any) => dutyMap.set(d.user_id, d));

      // Only users with published cards
      const publishedSet = new Set<string>();
      (cardsRes.data ?? []).forEach((c: any) => publishedSet.add(c.user_id));

      const ratingsMap: Record<string, { avg: number; count: number }> = {};
      const grouped: Record<string, number[]> = {};
      (ratingsRes.data ?? []).forEach((r: any) => {
        if (!grouped[r.user_id]) grouped[r.user_id] = [];
        grouped[r.user_id].push(r.rating);
      });
      for (const [uid, ratings] of Object.entries(grouped)) {
        const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
        ratingsMap[uid] = { avg: Math.round(avg * 10) / 10, count: ratings.length };
      }

      const results = enabled
        // Must be on duty AND have a published card AND have a city/coords
        .filter((p: any) => onDutySet.has(p.id) && publishedSet.has(p.id))
        .map((p: any) => {
          const duty = dutyMap.get(p.id);
          // Prefer the approximate position the server shares; fall back to city-based approximation
          const realCoords =
            duty?.approx_lat != null && duty?.approx_lng != null
              ? { lat: Number(duty.approx_lat), lng: Number(duty.approx_lng) }
              : null;
          const coords = realCoords ?? cityToCoords(p.city, p.id, p.service_area);
          if (!coords) return null;

          const badges: string[] = ["On Duty"];
          const respMin = p.avg_response_minutes;
          if (respMin && respMin < 30) badges.push("Fast Responder");
          const rd = ratingsMap[p.id];
          if (rd && rd.avg >= 4.5 && rd.count >= 3) badges.push("Highly Rated");

          return {
            id: p.id,
            name: p.name,
            handle: p.handle,
            avatar_url: p.avatar_url,
            company: p.company,
            city: p.city,
            profession_name: professionMap.get(p.profession_id) ?? null,
            service_area: p.service_area,
            avg_rating: rd?.avg ?? null,
            review_count: rd?.count ?? 0,
            avg_response_minutes: respMin ?? null,
            status: "available" as const,
            went_on_duty_at: duty?.went_on_duty_at ?? null,
            badges,
            lat: coords.lat,
            lng: coords.lng,
          } satisfies OnDutyProfessional;
        })
        .filter(Boolean) as OnDutyProfessional[];

      console.log(`[OnDutyMap] Data: ${enabled.length} marketplace profiles, ${onDutySet.size} on duty, ${publishedSet.size} published, ${results.length} valid for map`);
      return results;
    },
  });
}
