import { createRoot } from "react-dom/client";
import { analytics } from "@heycatch/sdk";
import App from "./App.tsx";
import "./index.css";
import { registerServiceWorker } from "./lib/registerServiceWorker";
import { watchInstallPrompt } from "./hooks/useInstallPrompt";

analytics.init({
  projectKey: "hck_pk_-SLmWlrelFSoRUdeukJjBddyOSR7WEee",
  install: {
    framework: "vite-react",
    frameworkVersion: "5",
    agent: "lovable",
  },
});

// Global unhandled error/rejection handlers for resilience
window.addEventListener("unhandledrejection", (event) => {
  console.error("[Unhandled Promise Rejection]", event.reason);
  // Prevent the browser from showing an error in some cases
  // but don't swallow it — just log
});

window.addEventListener("error", (event) => {
  console.error("[Unhandled Error]", event.error || event.message);
});

// Installable app: catch the browser's install offer early, and start offline support on the live site only.
watchInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(<App />);
