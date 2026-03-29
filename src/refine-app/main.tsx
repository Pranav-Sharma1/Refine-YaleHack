import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./refine.css";
import { App } from "./App";

/** Add `?debug=1` to the URL to show a one-line alert (smoke-test that this bundle loaded). */
if (
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("debug") === "1"
) {
  window.alert(
    `refine. bundle OK — ${new Date().toISOString()}\n(Remove ?debug=1 when done testing.)`,
  );
}

const el = document.getElementById("refine-root");
if (!el) {
  throw new Error("refine root missing");
}

createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
