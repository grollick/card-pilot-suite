import { createContext, useContext } from "react";

/** Wording for demo (example) accounts. Their cards open by link, but nothing on them can be sent. */
export const EXAMPLE_CARD_BANNER = "Example card. This business isn't real.";
export const EXAMPLE_CARD_FORM_MESSAGE = "This is an example card";
export const EXAMPLE_CARD_CODE = "example_card";

export const ExampleCardContext = createContext(false);

/** True inside a demo account's card: forms must show the example message instead of sending. */
export function useIsExampleCard(): boolean {
  return useContext(ExampleCardContext);
}
