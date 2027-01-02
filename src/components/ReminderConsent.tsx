import type { CSSProperties } from "react";
import { consentLabel } from "@/lib/repeatBusiness";

interface Props {
  business: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * The reminders box on a customer form. It always starts empty: the customer ticks it themselves
 * or no reminder is ever sent (Canada's anti-spam law). The text colour follows the form it sits in.
 */
export default function ReminderConsent({ business, checked, onChange, id = "reminder-consent", disabled, className, style }: Props) {
  return (
    <label htmlFor={id} data-testid="reminder-consent" className={className}
      style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, lineHeight: 1.4, cursor: disabled ? "default" : "pointer", textAlign: "left", ...style }}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
        style={{ width: 18, height: 18, marginTop: 1, flexShrink: 0, accentColor: "hsl(230 76% 55%)" }} />
      <span>{consentLabel(business)}</span>
    </label>
  );
}
