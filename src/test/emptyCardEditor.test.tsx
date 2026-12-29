import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CardBuilderPreview from "@/modules/card/components/CardBuilderPreview";
import { resolveCardTheme } from "@/lib/cardTokens";

// jsdom has no IntersectionObserver; the card's sections use one to fade in.
class QuietObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
vi.stubGlobal("IntersectionObserver", QuietObserver);
vi.stubGlobal("ResizeObserver", QuietObserver);

// A brand-new card: no cover, no logo, no avatar, and sections with nothing in them yet.
const EMPTY_SECTIONS = ["hero", "about", "services", "gallery", "testimonials", "contact", "social"].map((id) => ({
  id, label: id.charAt(0).toUpperCase() + id.slice(1), enabled: true, content: undefined,
}));

function renderEmptyCard(layout: "classic" | "split" | "cover" | "hero") {
  const theme = resolveCardTheme({ header: { layout } }, { primary: "#2563eb", secondary: "#0f172a", accent: "#3b82f6", background: "#f8fafc" });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <CardBuilderPreview
        profile={{ id: "u1", name: "", company: null, handle: "new-pro" }}
        previewTheme={theme}
        currentThemeOverrides={{}}
        sections={EMPTY_SECTIONS as any}
        coverUrl={null} coverOffsetY={50} coverFlipX={false} coverHeight={144}
        avatarUrl={null} avatarBgColor="transparent" avatarRotation={0}
        logoUrl={null} logoFrostedBg logoPosition="top-right" logoSize="medium" logoOpacity={100} logoPadding={4}
        ctaConfig={[]} ctaIconsOnly={false}
        editName={null} editCompany={null} displayJobTitle=""
        onAvatarChange={vi.fn()} setEditingSection={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe("card editor preview with a brand-new, empty card", () => {
  it.each(["classic", "split", "cover", "hero"] as const)("opens cleanly with friendly placeholders (%s layout)", (layout) => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderEmptyCard(layout)).not.toThrow();
    expect(screen.getByText("Your Name")).toBeInTheDocument();
    expect(screen.getByText("Add your services")).toBeInTheDocument();
    expect(screen.getByText("Add gallery images")).toBeInTheDocument();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
