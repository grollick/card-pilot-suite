import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { DEMO_ACTION_MESSAGE, DEMO_SIGNUP_PATH } from "./data";

/** Every create, save, send or delete in the demo ends here: a friendly notice, nothing saved. */
export function useDemoAction() {
  const navigate = useNavigate();
  return useCallback(() => {
    toast(DEMO_ACTION_MESSAGE, {
      id: "demo-action",
      duration: 6000,
      action: { label: "Get your free card", onClick: () => navigate(DEMO_SIGNUP_PATH) },
    });
  }, [navigate]);
}
