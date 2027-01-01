import React, { createContext, useContext } from "react";
import { pickLogo, type BrandLogo } from "@/lib/brandLogoPick";

/**
 * The pro's brand logo for the card being drawn. The public card and the editor preview provide it (and
 * provide nothing when the card carries a logo of its own); each place that draws a logo asks for the copy
 * that reads on what is behind it. With no provider, a logo is drawn exactly as saved.
 */
const Ctx = createContext<BrandLogo | null>(null);
export const BrandLogoProvider = ({ brand, children }: { brand: BrandLogo | null | undefined; children: React.ReactNode }) => <Ctx.Provider value={brand ?? null}>{children}</Ctx.Provider>;

/** The logo address to draw on this background: the measured pick from the brand logo, else the saved one. */
export function useLogoSrc(saved: string | null | undefined, background: string): string | null {
  const brand = useContext(Ctx);
  if (!saved) return null;
  return (brand && pickLogo(brand, background)) || saved;
}
/** An <img> of the logo copy that reads on this background. */
export function LogoImg({ saved, background, ...img }: { saved: string | null | undefined; background: string } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const src = useLogoSrc(saved, background);
  return src ? <img src={src} {...img} /> : null;
}
export const useBrandLogoContext = () => useContext(Ctx);
