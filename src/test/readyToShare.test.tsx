import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import StepYoureLive from "@/modules/onboarding/components/StepYoureLive";
import SendToCustomerDialog from "@/components/SendToCustomerDialog";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const state = vi.hoisted(() => ({ unconfirmed: true }));
vi.mock("@/hooks/useEmailConfirmation", () => ({
  emailConfirmationKey: (id?: string) => ["email-confirmation", id],
  useEmailConfirmation: () => ({ unconfirmed: state.unconfirmed, email: "pro@example.com" }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", email: "pro@example.com" } }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
    functions: { invoke: vi.fn() },
  },
}));

const finish = (emailConfirmed: boolean) =>
  render(<StepYoureLive company="Example Plumbing" cardUrl="https://guzzl.pro/example" onNext={() => {}} onDashboard={() => {}} emailConfirmed={emailConfirmed} />);

describe("finish screen", () => {
  it("never says the card is live or discoverable before the email is confirmed", () => {
    finish(false);
    expect(screen.getByRole("heading", { name: "Your card is ready to share" })).toBeInTheDocument();
    expect(screen.getByText("Confirm your email to appear in the marketplace")).toBeInTheDocument();
    expect(screen.queryByText(/is live/i)).toBeNull();
    expect(screen.queryByText("Discoverable")).toBeNull();
    expect(screen.queryByText(/visible to customers/i)).toBeNull();
  });

  it("says the card is live once the email is confirmed", () => {
    finish(true);
    expect(screen.getByRole("heading", { name: /Your card is live/ })).toBeInTheDocument();
    expect(screen.getByText("Discoverable")).toBeInTheDocument();
  });
});

describe("send to customer", () => {
  const dialog = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SendToCustomerDialog open onOpenChange={() => {}} noun="estimate" leadId="lead-1"
          contact={{ name: "Sam Example", email: "sam@example.com", phone: "555-0100" }}
          noEmailText="Add an email" send={async () => ({ url: "", emailQueued: false, customerEmail: null })} />
      </QueryClientProvider>,
    );

  it("shows the confirm banner instead of any way to send while unconfirmed", () => {
    state.unconfirmed = true;
    dialog();
    expect(screen.getByText("Confirm your email to go live in the marketplace")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend" })).toBeInTheDocument();
    expect(screen.queryByText(/Email it to/)).toBeNull();
    expect(screen.queryByText("Copy link")).toBeNull();
    expect(screen.queryByText("I sent it another way")).toBeNull();
  });

  it("offers the usual options once confirmed", () => {
    state.unconfirmed = false;
    dialog();
    expect(screen.getByText("Email it to sam@example.com")).toBeInTheDocument();
    expect(screen.getByText("Copy link")).toBeInTheDocument();
    expect(screen.queryByText("Confirm your email to go live in the marketplace")).toBeNull();
  });
});
