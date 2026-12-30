import { contrastRatio, readableOn } from "@/lib/cardTokens";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
/** Quiet tones first, then the strongest ones, so the line stays small but always reads at AA. */
const TONES = ["#475569", "#CBD5E1", "#0B1220", "#FFFFFF"];

/** The text colour for the line: the quietest tone that reads at AA on every colour behind it. */
export function poweredByColor(backgrounds: (string | null | undefined)[]): string | undefined {
  const bgs = backgrounds.filter((b): b is string => !!b && HEX.test(b));
  if (!bgs.length) return undefined;
  return TONES.find((c) => bgs.every((b) => contrastRatio(c, b) >= 4.5)) ?? readableOn(bgs[0]);
}

interface Props {
  /** Every colour the line can sit on (both ends of a gradient). Leave out to use the app's own muted text colour. */
  backgrounds?: (string | null | undefined)[];
  /** Where the line links. Leave out in the editor preview, where it is drawn but does not navigate. */
  href?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * "Powered by guzzl.pro". Shown on every public card, on every plan and every template,
 * and in the editor preview. There is no plan check and no setting that hides it.
 */
export default function PoweredByFooter({ backgrounds, href, onClick, className }: Props) {
  const color = backgrounds ? poweredByColor(backgrounds) : undefined;
  const style: React.CSSProperties = {
    display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 8px",
    fontSize: 12, lineHeight: 1, textDecoration: "none", whiteSpace: "nowrap", color,
  };
  const words = (
    <>
      Powered by&nbsp;<span style={{ fontWeight: 700 }}>guzzl</span><span>.pro</span>
    </>
  );
  return (
    <div data-card-powered className={className} style={{ textAlign: "center" }}>
      {href
        ? <a href={href} onClick={onClick} style={style} className={color ? undefined : "text-muted-foreground"}>{words}</a>
        : <span style={style} className={color ? undefined : "text-muted-foreground"}>{words}</span>}
    </div>
  );
}
