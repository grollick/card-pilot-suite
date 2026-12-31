import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useSearchParams } from "react-router-dom";
import CardSwitcher from "@/modules/card/components/CardSwitcher";

const db = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: db }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "example-owner" } }) }));
vi.mock("@/hooks/usePlanLimits", () => ({ usePlanLimits: () => ({ planKey: "pro" }) }));
vi.mock("@/hooks/useBetaAccess", () => ({ useEffectivePlan: () => ({ isFetched: true }) }));
vi.mock("@/hooks/useCard", () => ({ DEFAULT_SECTIONS: [] }));
vi.mock("@/components/beta/AskForMoreRoom", () => ({ default: () => null }));

const main = { id: "main", is_primary: true, label: "Main card", slug: null, company: null, profession_id: null, status: "published", updated_at: "2026-12-31" };
const created = { ...main, id: "new", is_primary: false, label: "Snow Removal", slug: "snow-removal", status: "draft" };

function Editor() {
  const [params] = useSearchParams();
  return <><CardSwitcher handle="example-pro" activeCardId={params.get("card")} /><output data-testid="selected-card">{params.get("card") || "main"}</output></>;
}

describe("creating an extra card", () => {
  it("keeps the new card selected while the card list refetch is still pending", async () => {
    let finishRefetch!: (value: any) => void;
    const pendingRefetch = new Promise((resolve) => { finishRefetch = resolve; });
    db.from.mockImplementation((table: string) => {
      if (table === "professions") return { select: () => ({ order: async () => ({ data: [] }) }) };
      const query: any = {
        insert: () => query, select: () => query, eq: () => query,
        order: (_field: string) => _field === "created_at" ? pendingRefetch : query,
        single: async () => ({ data: created, error: null }),
      };
      return query;
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(["my-cards"], [main]);
    render(<QueryClientProvider client={client}><MemoryRouter><Editor /></MemoryRouter></QueryClientProvider>);
    fireEvent.keyDown(screen.getByRole("button", { name: "Main card" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "New card" }));
    fireEvent.change(await screen.findByPlaceholderText("e.g. Plumbing"), { target: { value: "Snow Removal" } });
    fireEvent.click(screen.getByRole("button", { name: "Create card" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("selected-card")).toHaveTextContent("new");
    expect(screen.getByRole("button", { name: "Snow Removal" })).toBeVisible();
    expect(client.getQueryData(["my-cards"])).toEqual([main, created]);
    finishRefetch({ data: [main, created], error: null });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByTestId("selected-card")).toHaveTextContent("new");
    client.clear();
  });
});