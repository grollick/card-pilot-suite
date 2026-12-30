import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

// A pro with a live card who is not listed in the marketplace: the list view has no row for them,
// the by-handle lookup (what the card itself uses) does.
const PRO = { id: "pro-1", name: "Dana Example", company: "Test Plumbing Co", handle: "example-pro", avatar_url: null };
const rpc = vi.fn(async (name: string, args: any) => {
  if (name === "get_public_profiles") return { data: args?.p_handle === "example-pro" ? [PRO] : [], error: null };
  if (name === "is_demo_handle") return { data: false, error: null };
  return { data: [], error: null };
});
const chain = (result: any) => {
  const q: any = {};
  for (const m of ["select", "eq", "order", "limit", "in", "gte"]) q[m] = () => q;
  q.maybeSingle = async () => result; q.single = async () => result;
  q.then = (ok: any) => Promise.resolve(result).then(ok);
  return q;
};
const from = vi.fn((table: string) =>
  table === "cards" ? chain({ data: { company: "Test Plumbing Co", sections_json: [{ id: "booking", enabled: true }], theme_json: {} }, error: null })
    : chain({ data: null, error: null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: any[]) => (rpc as any)(...a), from: (...a: any[]) => (from as any)(...a) } }));

import { usePublicBookingData } from "@/hooks/useBookings";

const wrap = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe("the Book button on a card that is not listed in the marketplace", () => {
  beforeEach(() => { rpc.mockClear(); from.mockClear(); });

  it("opens that pro's booking page instead of 'Booking page not found'", async () => {
    const { result } = renderHook(() => usePublicBookingData("example-pro"), { wrapper: wrap() });
    await waitFor(() => expect(result.current.isSuccess || result.current.isError).toBe(true));
    expect(result.current.error).toBeNull();
    expect(result.current.data?.profile.id).toBe("pro-1");
    expect(result.current.data?.businessName).toBe("Test Plumbing Co");
    expect(result.current.data?.bookingEnabled).toBe(true);
    expect(rpc).toHaveBeenCalledWith("get_public_profiles", { p_handle: "example-pro" });
    expect(from).not.toHaveBeenCalledWith("public_profiles");
  });

  it("still says not found for a link nobody owns", async () => {
    const { result } = renderHook(() => usePublicBookingData("nobody-here"), { wrapper: wrap() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("Booking page not found");
  });
});
