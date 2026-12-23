import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import HowItWorksSteps from "@/modules/landing/components/HowItWorksSteps";

const preferences = vi.hoisted(() => ({ reduced: false }));
vi.mock("framer-motion", async importOriginal => ({
  ...await importOriginal<typeof import("framer-motion")>(),
  useReducedMotion: () => preferences.reduced,
  useInView: () => true,
}));
vi.mock("@/modules/landing/components/HeroPhoneAnimation", () => ({
  INVOICE_EXAMPLE: { number: "INV-0087", customer: "Mia S.", amount: "$110", items: [{ name: "Cut & Style", price: 65 }, { name: "Blowout", price: 45 }] },
}));
beforeAll(() => { vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} }); });
afterEach(() => { cleanup(); preferences.reduced = false; });
const mount = () => render(<MemoryRouter><HowItWorksSteps /></MemoryRouter>);

describe("How it works replay controls", () => {
  it("replays only the clicked step", () => {
    mount();
    const card = screen.getByRole("button", { name: "Replay step 1: Make your free card" });
    fireEvent.click(card);
    expect(card).toHaveAttribute("data-replay", "1");
    expect(screen.getByRole("button", { name: "Replay step 2: Customers find you and book" })).toHaveAttribute("data-replay", "0");
  });
  it("replays with Enter and Space without repeating held keys", () => {
    mount();
    const invoice = screen.getByRole("button", { name: "Replay step 3: Send estimates and get paid" });
    expect(invoice).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(invoice, { key: "Enter" });
    fireEvent.keyDown(invoice, { key: " " });
    fireEvent.keyDown(invoice, { key: "Enter", repeat: true });
    expect(invoice).toHaveAttribute("data-replay", "2");
  });
  it("leaves the final state unchanged when reduced motion is requested", () => {
    preferences.reduced = true;
    mount();
    const booking = screen.getByRole("button", { name: "Replay step 2: Customers find you and book" });
    fireEvent.click(booking);
    fireEvent.keyDown(booking, { key: " " });
    expect(booking).toHaveAttribute("data-replay", "0");
    expect(screen.getByLabelText("4 bookings")).toBeInTheDocument();
    expect(screen.getByLabelText("$110")).toBeInTheDocument();
  });
});
