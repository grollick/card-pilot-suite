import { Link } from "react-router-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

export const BETA_UPGRADE_MESSAGE = "Upgrade to get more room.";

interface Props extends Omit<ButtonProps, "onClick" | "children" | "asChild"> {
  /** Which limit or feature the user ran into (kept for callers; not shown). */
  limit?: string;
  label?: string;
}

/** Upgrade button: sends the user to the Plans screen. */
export default function AskForMoreRoom({ limit: _limit, label = "See plans", className, ...rest }: Props) {
  return (
    <Button {...rest} asChild className={className}>
      <Link to="/app/plans">{label}</Link>
    </Button>
  );
}
