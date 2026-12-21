import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { authModeFromSearch, signedOutRedirect, SIGNUP_PATH } from "@/lib/authMode";

describe("which form /auth opens", () => {
  it("signup buttons open the signup form", () => {
    expect(authModeFromSearch("?mode=signup")).toBe("signup");
    expect(authModeFromSearch("?mode=signup&profession=plumbers")).toBe("signup");
    expect(authModeFromSearch("?signup=true")).toBe("signup");
    expect(authModeFromSearch("?ref=card&from=bob")).toBe("signup");
  });
  it("log in links open the login form", () => {
    expect(authModeFromSearch("")).toBe("login");
    expect(authModeFromSearch("?mode=login&ref=x")).toBe("login");
  });
});

describe("signed-out visitors", () => {
  it("coming from a Get Started button (/onboarding) land on signup", () => {
    expect(signedOutRedirect("/onboarding")).toBe(SIGNUP_PATH);
    expect(authModeFromSearch(SIGNUP_PATH.split("?")[1])).toBe("signup");
  });
  it("opening the app land on login", () => {
    expect(signedOutRedirect("/app")).toBe("/auth");
    expect(signedOutRedirect("/app/invoices")).toBe("/auth");
  });
  it("no public signup button points at the bare login address", () => {
    const files = [
      "src/modules/landing/pages/NewHeroPage.tsx", "src/modules/public/pages/SeoLandingPage.tsx",
      "src/modules/public/pages/DiscoverPage.tsx", "src/modules/marketplace/pages/MarketplaceHome.tsx",
      "src/modules/public/pages/OnDutyMapPage.tsx",
    ];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/to="\/auth"|navigate\("\/auth"\)/);
    }
  });
});
