import React from "react";

/**
 * Lets the public card show its sections in the order the pro set in the editor.
 *
 * Each section on the card page is wrapped in a <CardSlot id>. With an `order`, the slots
 * swap places among themselves to follow it; anything that is not a slot stays where it
 * is. Without an `order` nothing moves, so cards that never chose a template look the same
 * as before.
 */
export function CardSlot({ id, children }: { id: string; children?: React.ReactNode }) {
  // An empty section draws nothing at all. "contents" keeps the wrapper out of the layout.
  if (!children) return null;
  return <div data-card-slot={id} style={{ display: "contents" }}>{children}</div>;
}

export function CardSlots({ order, hide, children }: { order?: string[] | null; hide?: string[]; children: React.ReactNode }) {
  // Sections a template draws itself, at the top of the card, are left out here.
  const kids = React.Children.toArray(children).filter((k) => !(hide?.length && React.isValidElement(k) && k.type === CardSlot && hide.includes((k.props as { id: string }).id)));
  if (!order?.length) return <>{kids}</>;
  const isSlot = (k: React.ReactNode): k is React.ReactElement<{ id: string }> => React.isValidElement(k) && k.type === CardSlot;
  const rank = (k: React.ReactElement<{ id: string }>) => { const i = order.indexOf(k.props.id); return i === -1 ? order.length : i; };
  const sorted = kids.filter(isSlot).map((k, i) => ({ k, i })).sort((a, b) => rank(a.k) - rank(b.k) || a.i - b.i).map((x) => x.k);
  let next = 0;
  return <>{kids.map((k) => (isSlot(k) ? sorted[next++] : k))}</>;
}
