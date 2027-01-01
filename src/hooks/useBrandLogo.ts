import { useQuery } from "@tanstack/react-query";
import { readBrandLogoRow, readPublicBrandLogo } from "@/lib/brandLogo";

export const brandLogoKey = (userId?: string | null) => ["brand-logo", userId ?? null] as const;
export const brandLogoRowKey = (userId?: string | null) => ["brand-logo-row", userId ?? null] as const;

/** A pro's brand logo as anyone may see it: the copies their plan and choices allow. */
export function useBrandLogo(userId?: string | null) {
  return useQuery({ queryKey: brandLogoKey(userId), enabled: !!userId, staleTime: 5 * 60 * 1000, queryFn: () => readPublicBrandLogo(userId!) });
}

/** The signed-in pro's own brand logo record, with every copy and choice. */
export function useBrandLogoRow(userId?: string | null) {
  return useQuery({ queryKey: brandLogoRowKey(userId), enabled: !!userId, queryFn: () => readBrandLogoRow(userId!) });
}
