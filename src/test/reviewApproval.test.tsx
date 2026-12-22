import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const db = vi.hoisted(() => ({ insert: vi.fn(async (_row: Record<string, unknown>) => ({ error: null })) }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert: db.insert }) } }));

import { ReviewForm } from "@/modules/marketplace/components/ReviewForm";

describe("marketplace review form", () => {
  it("never asks for the review to be published; the owner approves it", async () => {
    const { container } = render(<ReviewForm businessId="b1" />);
    fireEvent.click(container.querySelectorAll("button[type=button]")[4]);
    fireEvent.change(screen.getByPlaceholderText("Your name *"), { target: { value: "Pat Example" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit Review" }));

    await waitFor(() => expect(db.insert).toHaveBeenCalledTimes(1));
    const row = db.insert.mock.calls[0][0];
    expect(row).toMatchObject({ business_id: "b1", reviewer_name: "Pat Example", rating: 5 });
    expect(row).not.toHaveProperty("is_approved");
    expect(await screen.findByText(/once the business has approved it/)).toBeInTheDocument();
  });
});
