import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), storage: { from: vi.fn() } } }));

import BetaFeedbackWidget from "@/components/BetaFeedbackWidget";

function show(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <BetaFeedbackWidget />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("feedback box", () => {
  it("shows for a signed-in pro with no beta access", () => {
    auth.user = { id: "u1" };
    show("/app/home");
    expect(screen.getByRole("button", { name: "Feedback" })).toBeInTheDocument();
  });

  it("is hidden when signed out", () => {
    auth.user = null;
    show("/app/home");
    expect(screen.queryByRole("button", { name: "Feedback" })).toBeNull();
  });
});
