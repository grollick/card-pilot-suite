import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { TRUST_CHECKED_NOTE, TRUST_JOBS_NOTE, TRUST_SETTINGS_PATH, TRUST_SHARE_NUDGE, type TrustTile } from "@/lib/trust";

/**
 * The sheet a Trust tile opens on a card. It only repeats what the server said is true today.
 * Escape, the close button and a tap outside close it, and focus goes back to the tile that opened it.
 */
export interface TrustDetailsSheetProps {
  tile: TrustTile;
  tone: "light" | "dark";
  onClose: () => void;
  /** The approved copy may be opened (the pro shared it). */
  canViewShared?: boolean;
  /** The signed-in owner looking at their own card. */
  owner?: boolean;
  onViewDocument?: () => void;
  /** Opens Settings > Trust inside the app; without it the link is followed as a normal link. */
  onNudge?: () => void;
}

const HEADING: Record<TrustTile["id"], string> = { licence: "Licence checked", insurance: "Insurance checked", reviews: "Customer reviews", jobs: "Jobs booked" };

export default function TrustDetailsSheet({ tile, tone, onClose, canViewShared, owner, onViewDocument, onNudge }: TrustDetailsSheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab" || !sheet.current) return;
      // Keep Tab inside the sheet while it is open.
      const stops = Array.from(sheet.current.querySelectorAll<HTMLElement>("button, a[href]"));
      if (!stops.length) return;
      const first = stops[0], last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("keydown", key, true); opener?.focus?.(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const d = tile.details ?? {};
  const doc = tile.id === "licence" || tile.id === "insurance";
  const rows: Array<[string, string]> = doc ? ([
    [tile.id === "licence" ? "Issued by" : "Insurer", d.issuer ?? ""],
    ["Policy type", tile.id === "insurance" ? d.policyType ?? "" : ""],
    ["Region", d.region ?? ""],
    [tile.id === "licence" ? "Licence number" : "Policy number", d.last3 ? `Ending in ${d.last3}` : ""],
    ["Valid until", d.validUntil ?? ""],
    ["Checked by guzzl.pro", d.checkedOn ?? "Yes"],
  ] as Array<[string, string]>).filter(([, v]) => v) : [];
  const name = tile.id === "licence" ? "licence" : "insurance";

  // Drawn on the page itself, outside the card, so no template style can reach into it.
  return createPortal(
    <div className="sk-sheet-back" data-trust-sheet={tile.id} onClick={onClose}>
      <div ref={sheet} className="sk-sheet" data-tone={tone} role="dialog" aria-modal="true" aria-labelledby="sk-trust-sheet-title" onClick={(e) => e.stopPropagation()}>
        <div className="sk-sheet-grab" aria-hidden />
        <div className="sk-sheet-top">
          <h2 id="sk-trust-sheet-title" className="sk-sheet-h">{HEADING[tile.id]}</h2>
          <button ref={close} type="button" className="sk-sheet-x" aria-label="Close" onClick={onClose}><X size={20} aria-hidden /></button>
        </div>
        {doc ? (
          <>
            <dl className="sk-sheet-rows">
              {rows.map(([k, v]) => <div key={k} className="sk-sheet-row"><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="sk-sheet-note">{TRUST_CHECKED_NOTE}</p>
            {canViewShared && onViewDocument && <button type="button" className="sk-sheet-btn" onClick={onViewDocument}>View approved document</button>}
            {owner && !canViewShared && onViewDocument && <button type="button" className="sk-sheet-btn" onClick={onViewDocument}>View your {name} document</button>}
            {owner && !canViewShared && <a className="sk-sheet-link" href={TRUST_SETTINGS_PATH} data-trust-nudge onClick={onNudge ? (e) => { e.preventDefault(); onNudge(); } : undefined}>{TRUST_SHARE_NUDGE}</a>}
          </>
        ) : (
          <p className="sk-sheet-note">{tile.id === "jobs" ? TRUST_JOBS_NOTE : `${tile.lines[0] ?? "Reviews"} left by customers through guzzl.pro.`}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
