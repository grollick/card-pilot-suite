import { cardInk } from "@/lib/cardInk";
import { useState, useEffect } from "react";
import { Calendar, FileText, MessageSquare, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface SmartEngagementPopupProps {
  handle: string;
  profileName: string;
  palette: { primary: string; secondary: string; background: string };
  fonts: { primary: string; secondary: string };
  delaySeconds?: number;
  canBook?: boolean;
  onAction: (action: "quote" | "book" | "ask") => void;
}

function isVisitorBusy(): boolean {
  const active = document.activeElement;
  if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || (active as HTMLElement).isContentEditable)) return true;
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]), textarea");
  for (const f of Array.from(fields)) if (f.value && f.value.trim()) return true;
  if (document.querySelector("[data-engagement-busy='true'], [role='dialog']")) return true;
  return false;
}

export default function SmartEngagementPopup({
  handle,
  profileName,
  palette,
  fonts,
  delaySeconds = 8,
  canBook = false,
  onAction,
}: SmartEngagementPopupProps) {
  const ink = cardInk({ accent: palette.primary, ...palette });
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const key = `popup-dismissed-${handle}`;
    if (sessionStorage.getItem(key)) {
      setDismissed(true);
      return;
    }
    // Wait until the visitor isn't busy: no focused or filled-in field, no open quote/booking step or dialog.
    let timer: ReturnType<typeof setTimeout>;
    const tryOpen = () => {
      if (isVisitorBusy()) { timer = setTimeout(tryOpen, 2000); return; }
      setVisible(true);
    };
    timer = setTimeout(tryOpen, delaySeconds * 1000);
    return () => clearTimeout(timer);
  }, [handle, delaySeconds]);

  const dismiss = () => {
    setVisible(false);
    setDismissed(true);
    sessionStorage.setItem(`popup-dismissed-${handle}`, "1");
  };

  if (dismissed) return null;

  const actions = [
    { key: "quote" as const, label: "Request Quote", icon: FileText },
    { key: "book" as const, label: "Book Appointment", icon: Calendar },
    { key: "ask" as const, label: "Ask a Question", icon: MessageSquare },
  ].filter(action => action.key !== "book" || canBook);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="card-engagement-popup"
          data-engagement-popup
          role="dialog"
          aria-label="Need help with something?"
          style={{
            position: "fixed",
            bottom: 20,
            left: 16,
            right: 16,
            maxWidth: 360,
            margin: "0 auto",
            background: palette.background,
            borderRadius: 16,
            padding: "20px 16px 16px",
            boxShadow: "0 12px 40px -8px rgba(0,0,0,0.25)",
            border: `1px solid ${palette.primary}20`,
            zIndex: 9999,
            fontFamily: `'${fonts.secondary}', sans-serif`,
          }}
        >
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close"
            style={{
              position: "absolute",
              top: 10,
              right: 10,
              background: "none",
              border: "none",
              cursor: "pointer",
              color: ink.muted,
              padding: 4,
            }}
          >
            <X size={16} />
          </button>

          <p style={{
            fontSize: 15,
            fontWeight: 600,
            color: ink.primary,
            marginBottom: 4,
            fontFamily: `'${fonts.primary}', sans-serif`,
          }}>
            Need help with something?
          </p>
          <p style={{ fontSize: 12, color: ink.muted, marginBottom: 14 }}>
            {profileName} is ready to assist you
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {actions.map(a => (
              <button
                key={a.key}
                onClick={() => {
                  onAction(a.key);
                  dismiss();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: `1px solid ${palette.primary}20`,
                  background: `${palette.primary}08`,
                  color: ink.primary,
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  fontFamily: `'${fonts.secondary}', sans-serif`,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = `${palette.primary}15`;
                  e.currentTarget.style.borderColor = `${palette.primary}40`;
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = `${palette.primary}08`;
                  e.currentTarget.style.borderColor = `${palette.primary}20`;
                }}
              >
                <a.icon size={16} />
                {a.label}
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
