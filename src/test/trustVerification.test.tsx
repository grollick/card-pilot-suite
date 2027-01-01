import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminTrustReviewsPage from "@/modules/trust/pages/AdminTrustReviewsPage";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useTrust", () => ({ trustApi: api }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const ITEM = {
  id: "33333333-3333-4333-8333-333333333333",
  kind: "licence",
  reference_number: "EX-123",
  issuer: "Example Board",
  region: "Ontario",
  expires_on: null,
  submitted_at: "2027-01-01T12:00:00Z",
  pro: { name: "Example Pro", company: "Example Co", handle: "example-pro", city: "Thunder Bay" },
};
const HISTORY = {
  id: "log-1",
  action: "approved",
  kind: "licence",
  registry_url: "https://registry.example/lookup/EX-123",
  created_at: "2027-01-01T12:30:00Z",
  pro: ITEM.pro,
  actor: "Example Admin",
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AdminTrustReviewsPage /></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  cleanup();
  api.mockReset();
  api.mockImplementation(async (body: Record<string, unknown>) => {
    if (body.action === "admin_queue") return { rows: [ITEM] };
    if (body.action === "admin_history") return { rows: [HISTORY] };
    return { ok: true };
  });
});

describe("Trust review evidence", () => {
  it("displays a private document inside the reviewer screen and closes it", async () => {
    api.mockImplementation(async (body: Record<string, unknown>) => {
      if (body.action === "admin_queue") return { rows: [{ ...ITEM, document_path: "example/licence.pdf" }] };
      if (body.action === "admin_document") return { url: "https://example.com/private/licence.pdf?token=example" };
      return { rows: [] };
    });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "View document" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Licence document");
    expect(screen.getByTitle("Trust document PDF")).toHaveAttribute("src", "https://example.com/private/licence.pdf?token=example");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
  it("requires a valid registry URL before the reviewer can approve and saves it with the decision", async () => {
    renderPage();
    const input = await screen.findByLabelText(/Registry lookup URL/);
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(approve).toBeDisabled();

    fireEvent.change(input, { target: { value: "javascript:alert(1)" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Use a full http:// or https:// address.");
    expect(approve).toBeDisabled();

    fireEvent.change(input, { target: { value: HISTORY.registry_url } });
    expect(approve).toBeEnabled();
    expect(await screen.findByRole("link", { name: /Registry checked:/ })).toHaveAttribute("href", HISTORY.registry_url);
    fireEvent.click(approve);
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.objectContaining({
      action: "admin_decide", itemId: ITEM.id, approve: true, registryUrl: HISTORY.registry_url,
    })));
  });

  it("does not require a registry URL to send a document back with a reason", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Send back with a reason" }));
    fireEvent.change(screen.getByLabelText(/What needs to change/), { target: { value: "Please upload the full document." } });
    fireEvent.click(screen.getByRole("button", { name: "Send back" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith(expect.objectContaining({ action: "admin_decide", approve: false })));
    const decision = api.mock.calls.find(([body]) => body.action === "admin_decide")?.[0];
    expect(decision.registryUrl).toBeUndefined();
  });
});
